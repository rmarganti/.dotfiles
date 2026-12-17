# Iris layout changelog

Changes to `iris-layout.json`, newest first. Run `./iris-layout-to-svg.py iris-layout.json`
to refresh `iris-layout.svg`, and `git log -p --follow iris-layout.json` to see the full diff
for any entry.

## 2026-12-17

- Disable base-layer keys that duplicate a more ergonomic way of typing the
  same thing, so the better way becomes the only way:
  - The number row (`` ` `` and `1`–`0`): use the NUM layer, and SYM for
    shifted symbols.
  - The top-right Backspace: tap the right inner thumb key.
  - `\` next to `P`: use SYM.
  - The Ctrl key no longer taps Escape: use the left inner thumb key.
- SYM's left inner thumb key no longer sends Backspace. It falls through to
  the base layer (Escape / NUM), so that thumb key means the same thing on
  every layer.

## 2026-12-11

- Add Mac system keys to the NAV layer's left number row (hold Space):
  Brightness −, Brightness +, Mission Control, Launchpad, on keys 1–4 like a
  Mac's F1–F4. Karabiner ignores the Iris now, so its F-keys no longer turn
  into these.

## 2026-12-08

- The right inner thumb key (SYM) now taps Backspace, so Backspace no longer
  needs a pinky stretch or a two-key combination.
  - Holding Space and tapping it still deletes a word (Opt+Backspace).
  - The right outer thumb key is now Left Opt only (no longer taps Backspace).
- The left inner thumb key (NUM) now taps Escape.

## 2026-11-22

- Add media keys to the NAV layer's right number row (hold Space):
  Prev, Play, Next, Mute, Vol−, Vol+, in the order of a Mac's F7–F12.
- Add RGB matrix controls to the SYM layer's left number row:
  toggle, previous/next effect, and brightness down/up.
- The SVG labels the RGB matrix keycodes.
- Upgrade the firmware from Keebio's `rev6a` to `rev6b` (current QMK), so the
  `RM_*` RGB keycodes work. The layout now targets the Rev. 6b USB ID. See
  `README.md` for building and flashing.

## 2026-11-12

- The unused left thumb key now holds Hyper (Ctrl+Opt+Shift+Cmd).
  - It stays available on SYM, NUM and NAV through transparent bindings.
- The SVG labels the modifier-only chord as Hyper.

## 2026-11-09

- Add herdr-app shortcuts to the NUM layer:
  - W/E send Cmd+[/] for the previous/next agent.
  - S/D send Option+Cmd+[/] for the previous/next space.

## 2026-11-06

- Holding Space turns on the Nav layer, so navigating takes one thumb.
  - Window management keys mirror the Rectangle Pro bindings: halves,
    thirds, two-thirds, fifths and displays.
- NUM is now a right-hand 10-key, with 0 on the thumb.
  - Its home-row mods follow Mac keyboard order: Shift, Ctrl, Opt, Cmd.
- The SYM and NUM thumb keys swap sides.
- Backspace moves to the right outer thumb on tap, with Right Opt on hold.
- Macros are replaced with mod-wrapped keycodes so they auto-repeat.

## Before 2026-11-06

- The first layout in this repo, as exported from VIA.
