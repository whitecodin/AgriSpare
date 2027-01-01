import EmbeddedPostgres from "embedded-postgres";
import fs from "node:fs";
import crypto from "node:crypto";
import { promisify } from "node:util";
const home = ".local";
fs.mkdirSync(home, { recursive: true, mode: 0o700 });
if (!fs.existsSync(home + "/pass"))
  fs.writeFileSync(home + "/pass", crypto.randomBytes(24).toString("hex"), {
    mode: 0o600,
  });
const pass = fs.readFileSync(home + "/pass", "utf8");
const db = new EmbeddedPostgres({
  databaseDir: home + "/data",
  port: 55484,
  user: "postgres",
  password: pass,
  persistent: true,
  autoRehydrateSymlinks: true,
  initdbFlags: ["--encoding=UTF8", "--locale=C", "--auth-host=scram-sha-256"],
  postgresFlags: ["-h", "127.0.0.1", "-c", "unix_socket_directories="],
});
if (!fs.existsSync(home + "/data/PG_VERSION")) await db.initialise();
await db.start();
const client = db.getPgClient("postgres");
await client.connect();
try {
  await client.query("begin");
  if (!(await client.query("select to_regnamespace('agri') n")).rows[0].n) {
    for (const f of fs
      .readdirSync("supabase/migrations")
      .sort()
      .filter((f) => !f.includes("cloud")))
      await client.query(fs.readFileSync("supabase/migrations/" + f, "utf8"));
    await client.query(
      "create table agri.login(id uuid primary key references agri.profiles on delete cascade,email text unique,salt text,hash bytea); create table agri.sessions(token text primary key,id uuid references agri.login on delete cascade, expires timestamptz default now()+interval '7 days')",
    );
    await client.query(fs.readFileSync("scripts/demo.sql", "utf8"));
    const password = crypto.randomBytes(10).toString("hex");
    for (const { id, role } of (
      await client.query("select id,role from agri.profiles")
    ).rows) {
      const salt = crypto.randomUUID();
      await client.query("insert into agri.login values($1,$2,$3,$4)", [
        id,
        role + id.slice(-1) + "@example.test",
        salt,
        await promisify(crypto.scrypt)(password, salt, 64),
      ]);
    }
    fs.writeFileSync(home + "/demo", password, { mode: 0o600 });
  }
  await client.query("commit");
  if (process.env.SHOW_LOCAL_LOGIN === "yes")
    console.log(
      "Local demo:",
      "farmer1@example.test or dealer2@example.test",
      "Password:",
      fs.readFileSync(home + "/demo", "utf8"),
    );
  console.log(
    "Database ready. Development password for farmer1@example.test, dealer2@example.test, dealer3@example.test, technician4@example.test, admin5@example.test and distributor6@example.test is in .local/demo",
  );
} catch (e) {
  console.error(e);
  await client.end();
  await db.stop();
  process.exit(1);
}
await client.end();
process.on("SIGINT", async () => {
  await db.stop();
  process.exit();
});
