import { spawn } from "node:child_process";
import { realpathSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { fileURLToPath } from "node:url";
import { discoverConfig, discoverZoxide } from "../../../.local/share/launchables/discover.js";
import { buildRows, zoxideAction } from "../../../.local/share/launchables/plan.js";
import { execute, holdFocus, TERMINAL } from "./execute.js";

export function run(command, args, { cwd, input, timeout = 8000 } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { cwd, stdio: ["pipe", "pipe", "pipe"], timeout });
    let stdout = "", stderr = "";
    child.stdout.setEncoding("utf8").on("data", (text) => { stdout += text; });
    child.stderr.setEncoding("utf8").on("data", (text) => { stderr += text; });
    child.on("error", reject);
    child.stdin.on("error", () => {});
    child.on("close", (code, signal) => resolve({ code: code ?? 1, stdout, stderr: stderr || (signal ? `Command stopped: ${signal}` : "") }));
    child.stdin.end(input);
  });
}

const priority = { blocked: 0, error: 1, done: 2, working: 3, idle: 4 };
export function statusOf(records) {
  return records.reduce((best, record) => (priority[record.state] ?? 4) < (priority[best] ?? 4) ? record.state : best, "idle");
}

export function makeApi() {
  const api = {
    async call(method, args = {}) {
      const r = await run("rex", ["api", "call", method, "-"], { input: JSON.stringify(args) });
      if (r.code !== 0) throw new Error(r.stderr || r.stdout);
      return JSON.parse(r.stdout);
    },
    /** Watches focus in a detached process, so the picker isn't kept waiting. */
    async holdFocus(target) {
      spawn(process.execPath, [fileURLToPath(import.meta.url), "hold-focus", JSON.stringify(target)], {
        detached: true, stdio: "ignore",
      }).unref();
    },
    block(session, block, method, args = {}) {
      return api.call("block.method", { session_id: session, block_id: block, method, args });
    },
    async spaces() {
      const { sessions } = await api.call("session.list");
      return (await Promise.all((sessions || []).map(async (session) => {
        const view = await api.call("session.view", { session_id: session.session_id }).catch(() => null);
        if (!view) return null; // A session can close while the picker opens.
        const tabs = await Promise.all((view.windows || []).map(async (window) => {
          const blocks = (window.layers || []).flatMap((layer) => layer.blocks || []).filter((b) => b.flavor === TERMINAL);
          const panes = await Promise.all(blocks.map(async (b) => {
            const [process, status] = await Promise.all([
              api.block(session.session_id, b.block_id, "process").catch(() => ({})),
              api.block(session.session_id, b.block_id, "program_status").catch(() => ({ records: [] })),
            ]);
            return { id: b.block_id, cwd: process.foreground?.cwd || process.child?.cwd, home: process.home, process, records: status.records || [] };
          }));
          return { id: window.window_id, name: window.label || "Terminal", panes, status: statusOf(panes.flatMap((p) => p.records)) };
        }));
        return {
          id: session.session_id, name: session.label, named: true, machine: null,
          location: tabs[0]?.panes[0]?.cwd, tabs, activeWindow: view.active_window_id,
          status: statusOf(tabs.map((t) => ({ state: t.status }))),
        };
      }))).filter(Boolean);
    },
  };
  return api;
}

export async function prepare(api, context) {
  if (context.server) throw new Error("Remote launchables are not supported yet. Use Go to Anything (Shift-Cmd-P) for remote sessions.");
  const spaces = await api.spaces();
  const space = spaces.find((s) => s.id === context.session_id);
  if (!space) throw new Error("The focused Rex session no longer exists");
  const tab = space.tabs.find((t) => t.panes.some((p) => p.id === context.block_id));
  const pane = tab?.panes.find((p) => p.id === context.block_id);
  if (!pane?.cwd) throw new Error("Launchables needs a focused terminal with a known working directory");
  const ctx = { space: space.id, tab: tab.id, pane: pane.id, cwd: pane.cwd, home: pane.home || homedir(), machine: null };
  const io = {
    readTextFile: async (path) => readFile(path, "utf8").catch((e) => {
      if (e.code === "ENOENT" || e.code === "ENOTDIR") return null;
      throw e;
    }),
    exec: (cmd, args, options = {}) => run(cmd, args, options),
  };
  const [config, zoxide] = await Promise.all([discoverConfig(io, ctx), discoverZoxide(io, ctx)]);
  const agents = spaces.flatMap((s) => s.tabs.flatMap((t) => t.panes.flatMap((p) =>
    p.records.filter((r) => r.effective_app || r.app).map((r) => ({ tab: t.id, program: { name: r.effective_app || r.app } })))));
  const rows = buildRows({ ctx, configEntries: config.entries, spaces, agents, zoxide, home: ctx.home });
  const icons = { workspace: "server", "open-space": "server", folder: "folder", background: "gear", new: "plus" };
  const choices = rows.slice(0, 2000).map((row) => ({
    item: { id: row.id, title: row.title, subtitle: row.command || row.detail || "", icon: icons[row.kind] || "terminal", detail: row.status || row.kind },
    action: row.action || zoxideAction(row.folder, null),
  }));
  const errors = [...config.errors];
  if (rows.length > choices.length) errors.push(`Showing the first ${choices.length} of ${rows.length} launchables (Rex picker limit).`);
  return { ctx, choices, errors };
}

async function main() {
  if (process.argv[2] === "hold-focus") return holdFocus(makeApi(), JSON.parse(process.argv[3]));
  const chunks = [];
  for await (const chunk of process.stdin) chunks.push(chunk);
  const request = JSON.parse(Buffer.concat(chunks).toString());
  const api = makeApi();
  const result = request.operation === "prepare"
    ? await prepare(api, request.context)
    : request.operation === "execute"
      ? await execute(api, request.action, request.ctx)
      : (() => { throw new Error("Expected prepare or execute"); })();
  process.stdout.write(JSON.stringify(result));
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => { console.error(error.message); process.exitCode = 1; });
}
