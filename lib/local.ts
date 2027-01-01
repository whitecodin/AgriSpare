import pg from "pg";
import fs from "node:fs";
import { scrypt, randomBytes, createHash, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { cookies } from "next/headers";
import { z } from "zod";
let pool: pg.Pool;
const hash = (s: string) => createHash("sha256").update(s).digest("hex");
const random = () => randomBytes(32).toString("hex");
export function database() {
  if (!pool)
    pool = new pg.Pool({
      host: "127.0.0.1",
      port: 55484,
      user: "postgres",
      database: "postgres",
      password: fs.readFileSync(".local/pass", "utf8"),
    });
  return pool;
}
export async function localUser() {
  const token = (await cookies()).get("agri")?.value;
  if (token)
    return (
      await database().query(
        "select id from agri.sessions where token=$1 and expires>now()",
        [hash(token)],
      )
    ).rows[0]?.id;
}
export async function auth(op: string, data: unknown) {
  const jar = await cookies();
  if (op === "logout") {
    await database().query("delete from agri.sessions where token=$1", [
      hash(jar.get("agri")?.value || ""),
    ]);
    jar.delete("agri");
    return {};
  }
  const { email, password, profile } = z
    .object({
      email: z.email().toLowerCase(),
      password: z.string().min(8).max(128),
      profile: z.record(z.string(), z.unknown()).optional(),
    })
    .parse(data);
  const c = await database().connect();
  try {
    await c.query("begin");
    let id = crypto.randomUUID();
    if (op === "register") {
      const salt = random();
      await c.query("select agri.secure_action($1,'onboard',$2)", [
        id,
        profile,
      ]);
      await c.query("insert into agri.login values($1,$2,$3,$4)", [
        id,
        email,
        salt,
        await promisify(scrypt)(password, salt, 64),
      ]);
    } else {
      const user = (
        await c.query("select * from agri.login where email=$1", [email])
      ).rows[0];
      const key = (await promisify(scrypt)(
        password,
        user?.salt || random(),
        64,
      )) as Buffer;
      if (!user || !timingSafeEqual(user.hash, key))
        throw Error("Invalid email or password");
      id = user.id;
    }
    const token = random();
    await c.query("insert into agri.sessions(token,id) values($1,$2)", [
      hash(token),
      id,
    ]);
    await c.query("commit");
    jar.set("agri", token, {
      httpOnly: true,
      sameSite: "strict",
      path: "/",
      maxAge: 604800,
    });
    return { id };
  } catch (e) {
    await c.query("rollback");
    throw e;
  } finally {
    c.release();
  }
}
