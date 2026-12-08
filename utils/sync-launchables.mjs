import { readFile, writeFile } from "node:fs/promises";

const shared = new URL("../dots/.local/share/launchables/", import.meta.url);
const mod = new URL("../dots/.config/herdr-app/mods/launchables/lib/", import.meta.url);
const header = "// Generated from dots/.local/share/launchables; run mise run launchables-sync.\n";
for (const name of ["config", "discover", "path", "plan", "command"]) {
  const source = header + await readFile(new URL(`${name}.js`, shared), "utf8");
  const target = new URL(`${name}.js`, mod);
  if (process.argv.includes("--check")) {
    if (await readFile(target, "utf8").catch(() => "") !== source) {
      console.error(`Herder's ${name}.js is stale; run mise run launchables-sync`);
      process.exitCode = 1;
    }
  } else {
    await writeFile(target, source);
  }
}
