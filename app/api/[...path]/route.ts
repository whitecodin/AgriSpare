import { payment } from "@/lib/billing";
import { NextRequest } from "next/server";
import { handle, localOnly } from "@/lib/server";
import { ZodError } from "zod";
const hits = new Map<string, number>();
async function route(r: NextRequest) {
  const op = r.nextUrl.pathname.split("/").pop()!;
  const err = (error: string, status = 400) =>
    Response.json({ error }, { status });
  if (
    (process.env.VERCEL && !process.env.NEXT_PUBLIC_SUPABASE_URL) ||
    localOnly(r) ||
    (r.method === "POST" &&
      r.headers.has("origin") &&
      new URL(r.headers.get("origin")!).host !== r.headers.get("host"))
  )
    return err("Origin denied", 403);
  const key = [
    r.headers.get("x-real-ip"),
    op,
    Math.floor(Date.now() / 60000),
  ].join("/");
  if (hits.size > 5000) hits.clear();
  hits.set(key, 1 + (hits.get(key) || 0));
  if (
    hits.get(key)! > (["vision", "login", "register"].includes(op) ? 12 : 180)
  )
    return err("Please try again later", 429);
  if (
    Number(r.headers.get("content-length")) >
    (["vision", "upload"].includes(op) ? 16000000 : 120000)
  )
    return err("Request too large", 413);
  try {
    const data =
      r.method === "POST" && ["billing", "webhook"].includes(op)
        ? await payment(r, op === "webhook")
        : await handle(r, op);
    return data instanceof Response
      ? data
      : Response.json(data, {
          headers: { "Cache-Control": "private, no-store" },
        });
  } catch (e) {
    if (e instanceof ZodError) return err(e.issues[0].message);
    if (e instanceof Error) {
      const code = "code" in e ? e.code : "";
      if (code === "23505") return err("Already registered or recorded");
      if (code === "ECONNREFUSED" || code === "ENOENT")
        return err("Start the local database with npm run db");
      if (code && code !== "P0001")
        return err("Check fields, available stock and account permissions");
      return err(e.message.slice(0, 160));
    }
    return err("Request failed");
  }
}
export { route as POST, route as GET };
