// Generated from dots/.local/share/launchables; run mise run launchables-sync.
/** What a tab's root shell gets typed into it for each commandMode. */
export function typedCommand(command, mode = "exit-on-success") {
  switch (mode) {
    case "exit-on-success":
      return `${command} && exit`;
    case "keep-shell":
      return command;
    case "exit-always":
      return `${command}; exit`;
    case "loop":
      return `while true; do ${command}; rc=$?; printf '\\n[launchables] command exited with status %s; restarting in 1s...\\n' "$rc"; sleep 1; done`;
  }
  throw new Error(`unknown commandMode ${mode}`);
}
