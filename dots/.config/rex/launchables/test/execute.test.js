import assert from "node:assert/strict";
import test from "node:test";
import { mkdtemp, rm, symlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execute, isIdleShell, tabLayout } from "../execute.js";
import { prepare, run, statusOf } from "../bridge.js";
import { fileURLToPath } from "node:url";

test("layouts give three panes equal width and preserve mixed split directions", () => {
  const panes = ["a", "b", "c"].map((name) => ({ name, cwd: "/tmp", direction: "right" }));
  const uniform = tabLayout(panes).split;
  assert.equal(uniform.ratio, 1 / 3);
  assert.equal(uniform.after.split.ratio, 0.5);
  assert.equal(uniform.before.block.label, "a");
  const mixed = tabLayout([panes[0], panes[1], { ...panes[2], direction: "down" }]).split;
  assert.equal(mixed.direction, "horizontal");
  assert.equal(mixed.after.split.direction, "vertical");
});

test("workspace reuse does not create windows or run commands", async () => {
  const api = { spaces: async () => [{ id: "existing", name: "Project", named: true, machine: null }] };
  assert.deepEqual(await execute(api, { type: "ensure-space", matchName: "Project", tabs: [] }, {}), {
    select: { session_id: "existing" }, existed: true,
  });
});

test("invalid working directories fail before creating any part of a workspace", async () => {
  let called = false;
  const api = { spaces: async () => [], call: async () => { called = true; } };
  await assert.rejects(execute(api, {
    type: "ensure-space", tabs: [{ panes: [{ cwd: tmpdir() }, { cwd: "/this-launchable-does-not-exist" }] }],
  }, {}), /ENOENT/);
  assert.equal(called, false);
});

test("workspace builds all tabs before commands start and selects the first tab", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "rex-launchables-unit-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const calls = [];
  const api = {
    spaces: async () => [],
    call: async (method, args) => {
      calls.push({ method, args });
      if (method === "session.create") return { session_id: "new", initial_windows: [
        { window_id: "one", block_ids: ["a", "b"] }, { window_id: "two", block_ids: ["c"] },
      ] };
    },
    block: async (session, block, method, args) => { calls.push({ session, block, method, args }); },
  };
  const result = await execute(api, {
    type: "ensure-space", name: "Demo", tabs: [
      { panes: [{ cwd: dir, command: "first", commandMode: "keep-shell" }, { cwd: dir, command: "second" }] },
      { panes: [{ cwd: dir, command: "third", commandMode: "exit-always" }] },
    ],
  }, {});
  assert.equal(calls[0].method, "session.create");
  assert.equal(calls[0].args.initial_windows.length, 2);
  assert.equal(calls[1].method, "session.focus_window");
  assert.deepEqual(calls.slice(2).map((c) => [c.block, c.args.data]), [["a", "first\r"], ["b", "second && exit\r"], ["c", "third; exit\r"]]);
  assert.deepEqual(result.select, { session_id: "new", window_id: "one" });
});

test("idle-panes rechecks the foreground process and leaves busy panes alone", async () => {
  const writes = [];
  const api = {
    spaces: async () => [{ id: "s", tabs: [{ panes: [{ id: "shell" }, { id: "editor" }, { id: "gone" }] }] }],
    block: async (_s, id, method) => {
      if (method === "write") { writes.push(id); return {}; }
      if (id === "gone") throw new Error("closed");
      return { last_exit: null, foreground: { name: id === "shell" ? "bash" : "nvim" } };
    },
  };
  await execute(api, { type: "run-in-idle-panes", command: "clear" }, {});
  assert.deepEqual(writes, ["shell"]);
  assert.equal(Boolean(isIdleShell({ last_exit: 0, foreground: { name: "bash" } })), false);
  assert.equal(Boolean(isIdleShell({ last_exit: null, foreground: { name: "bash", script: "/tmp/job.sh" } })), false);
});

test("remote context fails before reading local configs or executing anything", async () => {
  await assert.rejects(prepare({}, { server: "devbox" }), /Remote launchables/);
  await assert.rejects(execute({}, { type: "new-space", machine: "devbox" }, {}), /Remote launchables/);
});

test("status prefers blocked and done over working or unknown states", () => {
  assert.equal(statusOf([{ state: "working" }, { state: "done" }]), "done");
  assert.equal(statusOf([{ state: "done" }, { state: "blocked" }]), "blocked");
  assert.equal(statusOf([{ state: "unknown" }]), "idle");
});

test("the bridge executes when launched through a mise-style symlink", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "rex-launchables-link-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const link = join(dir, "bridge.js");
  await symlink(fileURLToPath(new URL("../bridge.js", import.meta.url)), link);
  const result = await run(process.execPath, [link], {
    input: JSON.stringify({ operation: "prepare", context: { server: "remote" } }),
  });
  assert.equal(result.code, 1);
  assert.match(result.stderr, /Remote launchables/);
});
