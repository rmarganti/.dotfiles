# 1337 Tools

Developer utilities plugin for [Switchblade](https://anoma.ly/switchblade/), written in [Blood](https://github.com/anomalyco/blood).

## Commands

| Command         | Title         | Description                                                                                                                               |
| --------------- | ------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `base64-decode` | Base64 Decode | Decode Base64 text from clipboard or input, with a monospace preview and copy/paste actions                                               |
| `base64-encode` | Base64 Encode | Encode text to standard Base64 from clipboard or input, with copy/paste and mode-switch actions                                           |
| `parse-url`     | Parse URL     | Break a URL into copyable components (`Host`, `Path`, `Query`, `Hash`, `Protocol`, `Origin`), individual query params, and formatted JSON |

All three commands auto-read the clipboard on launch, update live as you type in the search bar, and support `⌘R` (reload clipboard) and `⌘E` (multiline editor).

## Installation

### From prebuilt `plugin.wasm`

If this directory already contains `switchblade.toml` and `plugin.wasm` (for example, via `~/.dotfiles`):

```bash
~/Applications/Switchblade.app/Contents/MacOS/switchblade ext install .
```

### Build from source

Requires the pinned [Blood](https://github.com/anomalyco/blood) toolchain, `wasm-ld` (`brew install lld`), and a checkout of [anomalyco/switchblade](https://github.com/anomalyco/switchblade) (for `scripts/build-plugin.sh`).

```bash
# Build plugin.wasm
bash ~/.cache/checkouts/github.com/anomalyco/switchblade/scripts/build-plugin.sh .

# Validate and install
~/Applications/Switchblade.app/Contents/MacOS/switchblade ext validate .
~/Applications/Switchblade.app/Contents/MacOS/switchblade ext install .
```
