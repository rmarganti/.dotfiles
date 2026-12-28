# Rex pluck (prototype)

Keyboard hints over the focused pane. Shift-Cmd-F copies a visible token,
Shift-Cmd-U opens a visible URL. Shift on the last hint letter flips copy and open;
Esc cancels.

Needs the `herdr-app-pluck` binary, found through `~/.config/herdr-app/mods/pluck/bin`.
Custom patterns come from the same `~/.config/herdr-pluck/config.toml`.

## How it works

1. `init.lua` captures the pane, keeps its last screenful (`screen.lua`), and opens a
   floating layer with the pane's exact bounds.
2. `pick.sh` runs in that layer. It waits for the app to size it, sets the pty to the
   source's size, and starts the picker.
3. The picker calls `hc` for the source's facts and screen. Here `hc` is a shim that
   answers from the saved capture, so the binary needs no changes.
4. `pick.sh` copies or opens the pick, focuses the source pane, and exits, which closes
   the layer.

## Limits

- Rex for Mac runs shortcuts from the `init.lua` of the computer it is on. For a remote
  session the action runs `rex do pluck_copy` (or `pluck_open`) on that host, so both
  computers need this config. Only the host needs the `herdr-app-pluck` binary.
- Copies use OSC 52 and URLs use `rex open`, so both land on the computer the app is on.
- Opening needs Remote Control (Rex Settings > General). Without it, the URL is copied.
- A scrolled-up pane shows its live screen.
- A floating pane can be a row or column larger or smaller than the pane it covers.
  Picks stay right, but text can sit slightly off, and a smaller overlay clips the edge.
- Colors are fixed to Neverforest in `pick.sh`.
- Nothing confirms a copy.

## Try it without deploying

From the repo root, in a Rex pane:

```sh
REX_PLUCK_DIR=$PWD/dots/.config/rex/pluck rex do dots/.config/rex/init.lua --action pluck_copy
```

`mise run rex-pluck-check` runs the tests.
