// Supply public project settings only to the cloud-connected local server.
// An explicit environment overrides shipped public defaults.
import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { spawn } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";
const defaults = parseEnv(readFileSync(".env.example", "utf8"));
const env = { ...process.env };
for (const k of [
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
])
  env[k] ??= defaults[k];
if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY)
  throw Error("Supabase public configuration missing");
const link = "http://127.0.0.1:3000";
const app = spawn(
  process.execPath,
  [
    "node_modules/next/dist/bin/next",
    process.argv.includes("--built") ? "start" : "dev",
    ...(process.argv.includes("--built") ? [] : ["--webpack"]),
    "-H",
    "127.0.0.1",
    "-p",
    "3000",
  ],
  { env, stdio: "inherit" },
);
app.once("exit", (code) => process.exit(code ?? 0));
for (const signal of ["SIGINT", "SIGTERM"])
  process.once(signal, () => app.kill(signal));
for (let i = 0; i < 100; i++) {
  await sleep(600);
  try {
    const r = await fetch(link + "/api/session", {
      signal: AbortSignal.timeout(30000),
    });
    if (!(await r.json()).cloud) continue;
    console.log("AgriSpare • Udaipur directory at " + link);
    if (process.platform === "win32")
      spawn("cmd.exe", ["/c", "start", "", link], { windowsHide: true });
    break;
  } catch {}
}
