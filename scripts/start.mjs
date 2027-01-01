import { spawn } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
const launch = (args) => spawn(process.execPath, args, { stdio: "inherit" });
const children = [];
const stop = () => {
  for (const c of children) if (!c.killed) c.kill("SIGINT");
};
process.once("SIGINT", stop);
process.once("SIGTERM", stop);
if (
  process.env.NEXT_PUBLIC_SUPABASE_URL ||
  (fs.existsSync(".env.local") &&
    fs
      .readFileSync(".env.local", "utf8")
      .includes("NEXT_PUBLIC_SUPABASE_URL=https"))
) {
  console.error("For a configured cloud project run npm run dev.");
  process.exit(1);
}
process.env.SHOW_LOCAL_LOGIN = "yes";
const db = launch(["scripts/db.mjs"]);
children.push(db);
db.on("exit", () => stop());
for (let i = 0; i < 90; i++) {
  if (db.exitCode != null) throw Error("Database startup failed");
  if (
    await new Promise((resolve) => {
      const s = net.connect(55484, "127.0.0.1", () => {
        s.end();
        resolve(true);
      });
      s.on("error", () => resolve(false));
    })
  )
    break;
  await new Promise((r) => setTimeout(r, 450));
}
const app = launch([
  "node_modules/next/dist/bin/next",
  "dev",
  "--webpack",
  "-H",
  "127.0.0.1",
]);
children.push(app);
app.on("exit", stop);
