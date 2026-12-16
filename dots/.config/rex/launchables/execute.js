import { access, stat } from "node:fs/promises";
import { constants } from "node:fs";
import { findMatchingSpace } from "../../../.local/share/launchables/plan.js";
import { typedCommand } from "../../../.local/share/launchables/command.js";

export const TERMINAL = "com.superlogical.terminal.shell";

/**
 * A floating pane's [x, y, w, h], as fractions of its window: centered, most of the window.
 */
export const FLOAT_BOUNDS = [0.1, 0.1, 0.8, 0.8];

function block(pane) {
  return { block: { flavor: TERMINAL, ...(pane.name ? { label: pane.name } : {}), options: { cwd: pane.cwd } } };
}

/**
 * Same-direction panes share equal space; mixed directions split the preceding pane.
 * Commands start only after the complete layout exists.
 */
export function tabLayout(panes) {
  if (panes.length === 1) return block(panes[0]);
  const direction = panes[1].direction || "right";
  const uniform = panes.slice(1).every((p) => (p.direction || "right") === direction);
  const mid = uniform ? Math.floor(panes.length / 2) : 1;
  return { split: {
    direction: direction === "down" ? "vertical" : "horizontal",
    ratio: uniform ? mid / panes.length : 0.5,
    before: tabLayout(panes.slice(0, mid)),
    after: tabLayout(panes.slice(mid)),
  } };
}

/**
 * Rex otherwise silently starts in HOME when cwd is invalid.
 */
export async function validateDirectories(panes) {
  for (const cwd of new Set(panes.map((p) => p.cwd))) {
    if (!cwd || !(await stat(cwd)).isDirectory()) throw new Error(`Not a directory: ${cwd}`);
    await access(cwd, constants.X_OK);
  }
}

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Keeps a new floating pane focused while the picker closes. Focus is taken back
 * only from the pane the picker was opened from; if it moves anywhere else, the
 * person moved it, so this stops. Gives up after `timeoutMs`.
 */
export async function holdFocus(api, { session, window, block, from }, { timeoutMs = 3000, settleMs = 600, pollMs = 50, sleep = pause, now = Date.now } = {}) {
  const end = now() + timeoutMs;
  let reclaimed = 0;
  let heldSince = null;
  while (now() < end) {
    const view = await api.call("session.view", { session_id: session }).catch(() => null);
    const win = view?.windows?.find((w) => w.window_id === window);
    if (!win?.layers?.some((l) => l.blocks?.some((b) => b.block_id === block))) return { reclaimed, reason: "gone" };
    if (win.focused_block_id === block) {
      heldSince ??= now();
      if (reclaimed && now() - heldSince >= settleMs) return { reclaimed, reason: "held" };
    } else if (win.focused_block_id === from) {
      await api.call("session.focus_block", { session_id: session, block_id: block });
      reclaimed++;
      heldSince = null;
    } else {
      return { reclaimed, reason: "moved" };
    }
    await sleep(pollMs);
  }
  return { reclaimed, reason: "timeout" };
}

export function isIdleShell(process) {
  const foreground = process.foreground;
  return process.last_exit == null && foreground && !foreground.script &&
    /^(?:ba|z|da|k)?sh$/.test(foreground.name);
}

async function startCommands(api, session, ids, panes) {
  for (let i = 0; i < panes.length; i++) {
    if (panes[i].command) {
      await api.block(session, ids[i], "write", { data: `${typedCommand(panes[i].command, panes[i].commandMode)}\r` });
    }
  }
}

function windowPlan(tab) {
  return { ...(tab.label ? { window_label: tab.label } : {}), layout: tabLayout(tab.panes) };
}

/**
 * Returns a client selection for Lua to apply in the app that opened the picker.
 */
export async function execute(api, action, ctx) {
  if (ctx.machine || action.machine) throw new Error("Remote launchables are not supported yet; use Rex's Go to Anything for remote sessions.");
  const select = (session, window) => ({ select: { session_id: session, ...(window ? { window_id: window } : {}) } });
  switch (action.type) {
    case "focus-space":
      await api.call("session.view", { session_id: action.space });
      return select(action.space);
    case "focus-tab":
      await api.call("session.focus_window", { session_id: action.space, window_id: action.tab });
      return select(action.space, action.tab);
    case "ensure-space": {
      const existing = findMatchingSpace(await api.spaces(), action);
      if (existing) return { ...select(existing.id), existed: true };
      await validateDirectories(action.tabs.flatMap((t) => t.panes));
      const made = await api.call("session.create", {
        label: action.name || action.matchName,
        initial_windows: action.tabs.map(windowPlan),
      });
      const first = made.initial_windows[0];
      await api.call("session.focus_window", { session_id: made.session_id, window_id: first.window_id });
      for (let i = 0; i < action.tabs.length; i++) {
        await startCommands(api, made.session_id, made.initial_windows[i].block_ids, action.tabs[i].panes);
      }
      return { ...made, ...select(made.session_id, first.window_id) };
    }
    case "create-tab": {
      await validateDirectories(action.tab.panes);
      const made = await api.call("session.new_window", { session_id: action.space, ...windowPlan(action.tab) });
      await startCommands(api, action.space, made.block_ids, action.tab.panes);
      return { ...made, ...select(action.space, made.window_id) };
    }
    case "split-pane": {
      if (!action.fromPane) throw new Error("No focused pane to split");
      await validateDirectories([action.pane]);
      const made = await api.call("session.new_split", {
        session_id: ctx.space, anchor_id: action.fromPane,
        direction: action.pane.direction === "down" ? "vertical" : "horizontal",
        side: "after", focus: true, layout: block(action.pane),
      });
      await startCommands(api, ctx.space, made.block_ids, [action.pane]);
      return made;
    }
    case "float-pane": {
      await validateDirectories([action.pane]);
      const made = await api.call("session.new_layer", {
        session_id: ctx.space, ...(ctx.tab ? { window_id: ctx.tab } : {}),
        bounds: FLOAT_BOUNDS, focus: true, layout: block(action.pane),
      });
      await startCommands(api, ctx.space, made.block_ids, [action.pane]);
      // Closing the picker puts focus back on the pane it was opened from, after
      // this returns. Selecting the window would do the same, so don't.
      await api.holdFocus?.({ session: ctx.space, window: ctx.tab, block: made.block_ids[0], from: ctx.pane });
      return made;
    }
    case "new-tab":
      return execute(api, { type: "create-tab", space: action.space || ctx.space, tab: { panes: [{ cwd: ctx.cwd }] } }, ctx);
    case "new-space":
      // New space always creates; ensure-space is reserved for configured workspaces and folders.
      await validateDirectories([{ cwd: ctx.home }]);
      return api.call("session.create", { initial_windows: [{ layout: block({ cwd: ctx.home }) }] })
        .then((made) => ({ ...made, ...select(made.session_id, made.initial_windows[0].window_id) }));
    case "run-background": {
      await validateDirectories([action]);
      return api.call("session.new_block", {
        session_id: ctx.space, flavor: TERMINAL, label: `launchables.background:${action.logName}`,
        options: {
          cwd: action.cwd, shell: "none", exit: { on_completion: false },
          command: ["/bin/sh", "-c", 'exec "${SHELL:-/bin/sh}" -lc "$1"', "launchables", action.command],
        },
      });
    }
    case "run-in-idle-panes": {
      const terminals = [];
      for (const space of await api.spaces()) {
        for (const tab of space.tabs) {
          for (const pane of tab.panes) {
            // Recheck immediately before writing, rather than trusting the picker snapshot.
            const process = await api.block(space.id, pane.id, "process").catch(() => null);
            if (!process || !isIdleShell(process)) continue;
            await api.block(space.id, pane.id, "write", { data: `${action.command}\r` });
            terminals.push(pane.id);
          }
        }
      }
      return { terminals };
    }
  }
  throw new Error(`Unknown launch action: ${action.type}`);
}
