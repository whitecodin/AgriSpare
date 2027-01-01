import fs from "node:fs";
const env = Object.fromEntries(
  fs
    .readFileSync(".env.example", "utf8")
    .split("\n")
    .map((r) => r.split("=")),
);
const url = env.NEXT_PUBLIC_SUPABASE_URL;
const headers = {
  apikey: env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  "Content-Type": "application/json",
};
for (const [path, body] of [
  ["agri_catalog", { a: 24, b: 73 }],
  ["agri_action", { op: "dashboard", j: {} }],
]) {
  const r = await fetch(url + "/rest/v1/rpc/" + path, {
    headers,
    method: "POST",
    body: JSON.stringify(body),
  });
  console.log(path, r.status);
  if (path === "agri_catalog" ? !r.ok : ![401, 403].includes(r.status))
    throw Error("Unexpected response");
}
