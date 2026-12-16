# herdr-launchables

A Herdr plugin for launching reusable commands, panes, tabs, and workspaces from one picker.

The Herdr app has a port at `dots/.config/herdr-app/mods/launchables` that reads the same `.launchables.json` files. Keep the two validators in step when the schema changes.

When Herdr creates a Git worktree, the plugin also copies `.launchables.json` from the repository's primary worktree when that file exists. This keeps untracked, project-local launchables available in each new checkout.

It discovers, in picker priority order:
- configured launchables from the nearest project `.launchables.json`, followed by `~/.config/.launchables.json`
- currently running Herdr workspaces that are not already represented by a configured workspace launchable
- directories ranked by zoxide, when zoxide is available

Project launchables override global ones by JSON key. The picker always displays the JSON key. Optional `name` labels Herdr UI objects only. Zoxide is an optional, silent fallback source: unavailable or failed zoxide discovery does not interrupt the picker.

## Schema

Top-level entries may be `background`, `pane`, `tab`, `workspace`, or `idle-panes`.

```json
{
  "Dev Workspace": {
    "type": "workspace",
    "name": "my-project",
    "cwd": ".",
    "tabs": [
      {
        "type": "tab",
        "name": "server",
        "panes": [
          {
            "type": "pane",
            "name": "api",
            "command": "yarn dev:api",
            "cwd": "packages/api"
          },
          {
            "type": "pane",
            "name": "web",
            "command": "yarn dev:web",
            "commandMode": "loop",
            "cwd": "packages/web",
            "direction": "right"
          }
        ]
      },
      {
        "type": "tab",
        "name": "shell"
      }
    ]
  },
  "Pi Coding Agent": {
    "type": "pane",
    "command": "pi"
  },
  "Lazygit": {
    "type": "pane",
    "command": "lazygit",
    "floating": true
  },
  "Diff": {
    "type": "tab",
    "panes": [
      {
        "type": "pane",
        "command": "diffnav --watch"
      }
    ]
  }
}
```

## Rules

- `background` runs `command` detached and logs output by picker key.
- `pane` replaces the old `split` type. Top-level panes split from the source pane.
- `tab.panes` is optional. Omitted `panes` creates a single interactive shell pane.
- `tab.panes`, when provided, must be non-empty. Every pane object must include `"type": "pane"`.
- `workspace.tabs` is required and non-empty. Every tab object must include `"type": "tab"`.
- Pane `command` is optional. Missing `command` leaves an interactive shell open.
- Pane `commandMode` is optional and defaults to `exit-on-success`, preserving prior command-pane behavior.
- Pane `commandMode` may be `exit-on-success`, `keep-shell`, `exit-always`, or `loop`:
  - `exit-on-success`: run `<command> && exit`.
  - `keep-shell`: run `<command>` and leave the shell open when it exits.
  - `exit-always`: run `<command>; exit`.
  - `loop`: continuously rerun `<command>` after it exits, with a short restart message/delay.
- Pane `direction` may be `right` or `down`; it defaults to `right` for top-level panes and non-root tab panes.
- The first/root pane inside a tab must not define `direction`.
- Pane `floating: true` (top-level panes only) opens the pane over the current tab instead of splitting it, and it must not define `direction`. Here it is the plugin's `float` overlay pane: a login shell that is renamed and then gets the command typed in, honoring `commandMode`. The overlay closes when the shell exits. Panes inside a `tab` or `workspace` must not float.
- `idle-panes` runs `command` in every Herdr pane whose foreground process is an idle shell (`bash`, `sh`, `zsh`, or `fish`).
- `background` and `idle-panes` must not define `name`.
- No backward compatibility is provided for old `type: "split"`, `tab.command`, or `tab.commands`; those entries are rejected and logged.

## Naming

- JSON key: picker identity and project-over-global override key.
- Top-level workspace label: `workspace.name ?? jsonKey`.
- Top-level tab label: `tab.name ?? jsonKey`.
- Nested workspace tab label: `tab.name` when provided; otherwise Herdr chooses its default.
- Pane label: `pane.name` when provided.

## CWD precedence

```text
pane.cwd > tab.cwd > workspace.cwd > source default
```

Source default:
- global launchable: current pane cwd
- project launchable: directory containing `.launchables.json`

CWD values compose in `workspace` and `tab` launchable trees:
- missing child `cwd` inherits the resolved parent cwd
- relative child `cwd` resolves against the resolved parent cwd
- absolute child `cwd` takes precedence and resets the base for its children

Top-level relative `cwd` values resolve against the source default.

## Workspace idempotency

Configured workspace launchables are idempotent by Herdr workspace label. If `herdr workspace list` already contains a workspace whose label matches `workspace.name ?? jsonKey`, the plugin focuses that workspace and does not replay tab/pane creation or commands.

## Running workspaces

The picker also includes currently running, unconfigured workspaces. A running workspace is omitted when its label matches a configured workspace launchable, because selecting that configured launchable already focuses the existing workspace. Focused workspaces are omitted because selecting them would be a no-op.

## Zoxide directories

When `zoxide` is available, its ranked directories appear after configured and running results. Their shortened full paths are shown for fuzzy matching. Selecting one ensures a workspace whose label is the directory basename, with one interactive shell rooted in that directory. Zoxide results are not deduplicated against configured or running workspaces.
