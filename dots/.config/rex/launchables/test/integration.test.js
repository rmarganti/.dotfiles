import assert from "node:assert/strict";
import test from "node:test";
import { mkdtemp, readFile, realpath, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { makeApi } from "../bridge.js";
import { execute } from "../execute.js";

const enabled = process.env.LAUNCHABLES_INTEGRATION === "1";
async function eventually(check, label) {
  const deadline = Date.now() + 10000;
  while (Date.now() < deadline) {
    if (await check()) return;
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error(`Timed out: ${label}`);
}

test("real Rex layouts, cwd, reuse, command modes, and detached output", { skip: !enabled, timeout: 60000 }, async (t) => {
  const api = makeApi();
  const dir = await realpath(await mkdtemp(join(tmpdir(), "rex-launchables-it-")));
  let session;
  t.after(async () => {
    if (session) await api.call("session.destroy", { session_id: session });
    await rm(dir, { recursive: true, force: true });
  });
  const mark = (name) => `printf '%s' "$PWD" > '${join(dir, name)}'`;
  const action = {
    type: "ensure-space", name: `launchables-test-${Date.now()}`, cwd: dir,
    tabs: [
      { label: "Layout", panes: [
        { cwd: dir, name: "first", command: mark("first"), commandMode: "keep-shell" },
        { cwd: dir, name: "second", command: mark("second"), commandMode: "keep-shell", direction: "right" },
        { cwd: dir, name: "third", command: mark("third"), commandMode: "keep-shell", direction: "down" },
      ] },
      { label: "Other", panes: [{ cwd: dir }] },
    ],
  };
  action.matchName = action.name;
  const made = await execute(api, action, {});
  session = made.session_id;
  const ctx = { space: session, cwd: dir, home: dir, pane: made.initial_windows[0].block_ids[0] };
  await eventually(async () => (await readFile(join(dir, "third"), "utf8").catch(() => "")) === dir, "layout commands");
  for (const name of ["first", "second", "third"]) assert.equal(await readFile(join(dir, name), "utf8"), dir);
  const view = await api.call("session.view", { session_id: session });
  assert.equal(view.active_window_id, made.initial_windows[0].window_id);
  assert.equal(view.windows.length, 2);
  assert.deepEqual(view.windows[0].layers[0].blocks.map((b) => b.label), ["first", "second", "third"]);
  assert.equal(view.windows[0].layers[0].layout.split.after.split.direction, "vertical");
  const reused = await execute(api, action, ctx);
  assert.equal(reused.existed, true);
  assert.equal(reused.select.session_id, session);

  // A failed default command must leave an interactive shell, not a dead terminal.
  const failed = await execute(api, { type: "split-pane", fromPane: ctx.pane, pane: { cwd: dir, command: "false" } }, ctx);
  const failedBlock = failed.block_ids[0];
  await api.block(session, failedBlock, "write", { data: `${mark("after-failure")}\r` });
  await eventually(async () => (await readFile(join(dir, "after-failure"), "utf8").catch(() => "")) === dir, "shell after failure");

  for (const [mode, command] of [["exit-on-success", "true"], ["exit-always", "false"]]) {
    const exiting = await execute(api, { type: "split-pane", fromPane: ctx.pane, pane: { cwd: dir, command, commandMode: mode } }, ctx);
    await eventually(async () => {
      const process = await api.block(session, exiting.block_ids[0], "process").catch(() => null);
      return !process || process.last_exit != null;
    }, mode);
  }

  const loop = await execute(api, { type: "split-pane", fromPane: ctx.pane, pane: {
    cwd: dir, command: `printf x >> '${join(dir, "loop")}'`, commandMode: "loop",
  } }, ctx);
  await eventually(async () => (await readFile(join(dir, "loop"), "utf8").catch(() => "")).length >= 2, "loop restart");
  await api.call("block.close", { session_id: session, block_id: loop.block_ids[0] });

  const background = await execute(api, { type: "run-background", cwd: dir, logName: "check", command: "printf background-ok" }, ctx);
  await eventually(async () => (await api.block(session, background.block_id, "process")).last_exit != null, "background exit");
  const captured = await api.block(session, background.block_id, "format", { format: "text" });
  assert.match(JSON.stringify(captured), /background-ok/);
});
