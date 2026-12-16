# Rex launchables

Cmd-P opens configured launchables, open tabs and sessions, and zoxide folders.
Shift-Cmd-P opens Rex's built-in Go to Anything, including remote sessions.

Uses the same `.launchables.json` files as Herder. Supported types:
`pane`, `tab`, `workspace`, `background`, and `idle-panes`.
Command modes are `exit-on-success` (default), `keep-shell`, `exit-always`, and `loop`.
Commands use POSIX shell syntax, as in the Herder integration.

## Setup

From the dotfiles repo, deploy the integration and shared modules:

```sh
mise dotfiles apply ~/.config/rex/init.lua ~/.config/rex/launchables ~/.local/share/launchables
rex config check
rex config reload
```

Node, Rex, Git, and optionally zoxide must be on the login shell's PATH. The bridge
loads the login profile because Rex's GUI environment may not include Homebrew.
There is no npm install.
If mise reports an existing `init.lua`, merge its shortcuts before replacing it.

## Behavior

- Project config overrides global config by name. Worktrees inherit the primary
  checkout's config when needed. Relative cwd inheritance matches Herder.
- A workspace matches an existing session by label, then its first terminal's
  current directory. Otherwise it creates every tab and pane before typing commands.
- Same-direction panes get equal space. Mixed directions split the preceding pane.
- A `"floating": true` pane opens in a new floating layer over the source window
  (centered, 80% of its width and height) and is focused. Closing the picker puts
  focus back on the pane it was opened from, so a detached watcher takes it back
  for up to 3 s. It only reclaims focus from that pane and stops if focus goes
  anywhere else. With the default `exit-on-success`, the layer closes when the
  command succeeds.
- Invalid working directories fail before creating a layout; Rex's usual fallback
  to the home directory would run commands in the wrong place.
- Blocked tabs appear first, then finished tabs, configs, other tabs/sessions,
  new work, and zoxide. Status comes from programs reporting OSC 7501 to Rex.
- `idle-panes` rechecks each foreground process before sending the command to shell
  panes across local sessions. Shell-process detection has the same limitation as
  Herder: it cannot prove that the shell is waiting at an empty prompt.
- Background commands run in detached blocks belonging to the current session.
  They retain their output after exit. Inspect them with `rex block ls --json` and
  `rex capture -b BLOCK`; close one with `rex block close BLOCK`. Closing their
  session ends them too.

## Current limits

- Local sessions only. Remote invocation fails explicitly instead of reading local
  configs for a remote working directory. Use Shift-Cmd-P for remote navigation.
- The native picker filters a snapshot taken on open, with a 2,000-row limit.
  Reopen it to refresh. It uses Rex's matching, not fzf syntax, and has no Ctrl-D
  row-close handler. Close tabs with Rex's normal shortcuts.
- Rex reports `done` directly; this integration does not reproduce Herder's
  per-client tracking of whether a finished agent has been seen.
- Custom picker prompts are broadcast to connected Rex apps by Rex. This is a
  platform behavior, not a launchables preference.

## Implementation and tests

`init.lua` registers the action and shows the picker. `bridge.js` discovers local
state through the Rex CLI and invokes the shared config/planning modules.
`execute.js` maps plans to Rex API calls. Lua queues session selection on the client
that invoked the action.

```sh
mise run launchables-check
LAUNCHABLES_INTEGRATION=1 node --test dots/.config/rex/launchables/test/integration.test.js
```

The integration test creates a temporary session, checks layouts, cwd, session
reuse, all command modes, and detached output, then destroys only its own session.
