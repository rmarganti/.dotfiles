# Launchables

Shared config discovery and launch planning for Herder and Rex. Edit these modules here.
Both integrations read the same nearest project `.launchables.json` and
`~/.config/.launchables.json`; project entries override global entries by name.
Linked worktrees without a config borrow the primary checkout's config and resolve
relative directories against the worktree.

## Consumers

- Herder: `dots/.config/herdr-app/mods/launchables`. Its loader rejects imports
  outside the mod directory, including symlinks. The mod's `lib/` contains generated
  copies of the shared modules. Run `mise run launchables-sync` after changing them.
- Rex: `dots/.config/rex/launchables`. Imports these modules directly through the
  dotfiles tree. Mise deploys both directories as symlinks; no package installation
  or JavaScript dependencies are needed. Node must be on the login shell's PATH.

The shared code has no Node or terminal-app imports. `discover.js` takes an I/O
adapter; `plan.js` returns data describing the action. Its `space` and `tab` fields
are the common model: Rex maps them to sessions and windows. Rex has no floating
panes, so it opens a `float-pane` action (a `"floating": true` pane) as a split.

## Checks

From the dotfiles repo:

```sh
mise run launchables-sync
mise run launchables-check
herdr-app check dots/.config/herdr-app/mods/launchables
```

The check task verifies generated copies match, runs both integrations' unit tests
and the shared tests, and checks the Rex Lua config. Live integration tests are
opt-in; see each integration's README.
