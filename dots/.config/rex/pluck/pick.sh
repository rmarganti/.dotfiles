#!/bin/bash
# Runs inside the floating pane: shows the picker, then copies or opens the pick.
run=$1 action=$2 cols=$3 rows=$4 binary=$5 source=$6
here=$(cd "$(dirname "$0")" && pwd)
export LC_ALL=en_US.UTF-8
PATH=$PATH:/opt/homebrew/bin:/usr/local/bin:$HOME/.local/bin

# A watcher outlives this script, since closing the pane kills it outright. It removes the
# run folder, which holds what was on screen. Rex has also once left the finished pane
# open over its source, so the watcher closes it if it is still there.
trap '' HUP
(
  trap '' INT TERM
  exec >/dev/null 2>&1 </dev/null
  while kill -0 $$; do sleep 0.2; done
  rm -rf "$run"
  sleep 0.5
  [ -z "$REX_BLOCK" ] || rex block close "$REX_BLOCK"
) &
trap - HUP

# When a floating pane closes, Rex can focus a different pane than the one it covered.
# Focus the source first. Only keys typed here end the picker, so focus is still ours.
finish() {
  rex focus "$source" >/dev/null 2>&1
  rm -rf "$run"
}
trap finish EXIT
printf '\033[?25l'

say() {
  printf '\033[0m\033[?7h\033[H\033[2J\n  Pluck: %s' "$1"
  read -rsn1 -t "${2:-2}"
}

[ -x "$binary" ] || { say "missing $binary" 5; exit; }

near() {
  read -r now_rows now_cols < <(stty size)
  [ $((now_cols - cols)) -ge -3 ] && [ $((now_cols - cols)) -le 3 ] &&
    [ $((now_rows - rows)) -ge -3 ] && [ $((now_rows - rows)) -le 3 ]
}

# The pane starts at 80x24 until the app sizes it. Padding and headers can leave it a row
# or column off the source, so give the picker the source's exact size and let it draw
# there: the repaint and hints place every row themselves.
near && sleep 0.3 # a source about 80x24: the real size may still be on its way
for _ in $(seq 75); do near && break; sleep 0.02; done
if ! near; then
  say "the overlay is ${now_cols}x$now_rows, the pane ${cols}x$rows" 5
  exit
fi
stty cols "$cols" rows "$rows"

export PLUCK_RUN=$run PLUCK_COLS=$cols PLUCK_ROWS=$rows
"$binary" pick --source rex --action "$action" --run-dir "$run" --hc "$here/hc" \
  --dim-color '#77817d' --hint-fg '#15181a' --hint-bg '#aeccc6' --match-fg '#d3c6aa' 2> "$run/stderr"

field() { /usr/bin/plutil -extract "$1" raw -o - "$run/result.json" 2>/dev/null; }

# The app may be on another computer than this script. OSC 52 and `rex open` both act where
# the app is; pbcopy and open would act here.
copy() { printf '\033]52;c;%s\a' "$(printf '%s' "$1" | base64 | tr -d '\n')"; }

unfile() {
  local target=$1
  case "$target" in
    file://*) # names a file on this machine, so use the path rather than the URL
      target=${target#file://}
      target=/${target#*/}
      perl -e '$_ = shift; s/%([0-9a-fA-F]{2})/chr hex $1/ge; print' "$target" ;;
    *) printf '%s' "$target" ;;
  esac
}

open_url() {
  local target error
  target=$(unfile "$1")
  error=$(rex open "$target" 2>&1) && return
  copy "$target"
  say "copied the URL instead of opening it. ${error#Error: }" 6
}

case "$(field outcome)" in
  picked)
    text=$(field text)
    if [ "$(field action)" = open ]; then
      open_url "$text"
    else
      copy "$(unfile "$text")"
    fi
    ;;
  no_matches) say "no matches" 1 ;;
  cancelled) message=$(field message); [ -z "$message" ] || say "$message" ;;
  *) say "$(field message; cat "$run/stderr")" 5 ;;
esac
