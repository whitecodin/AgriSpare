import pg from "pg";
import fs from "node:fs";
import assert from "node:assert/strict";
const db = new pg.Client({
  host: "127.0.0.1",
  port: 55484,
  user: "postgres",
  database: "postgres",
  password: fs.readFileSync(".local/pass", "utf8"),
});
await db.connect();
await db.query("begin");
try {
  const id = (n) => "10000000-0000-4000-8000-00000000000" + n;
  const run = async (n, op, j = {}) =>
    (
      await db.query("select agri.secure_action($1,$2,$3) result", [
        id(n),
        op,
        j,
      ])
    ).rows[0].result;
  await run(2, "source", {
    description: "Test bulk",
    qty: 10,
    anonymous: true,
    target: id(6),
  });
  const req = (await run(6, "dashboard")).sources.find(
    (x) => x.description === "Test bulk",
  );
  assert.equal(req.shop, null);
  assert(!(await run(3, "dashboard")).sources?.some((x) => x.id === req.id));
  await run(6, "quote", { id: req.id, price: 500 });
  const q = (await run(2, "dashboard")).sources.find((x) => x.id === req.id)
    .quotes[0];
  await run(2, "accept", { id: q.id });
  assert.equal(
    (await run(6, "dashboard")).sources.find((x) => x.id === req.id).status,
    "ordered",
  );
  console.log("PASS private dealer sourcing and wholesale quote");
  await run(1, "service", {
    id: id(4),
    scheduled: new Date(Date.now() + 86400000).toISOString(),
    description: "Pump",
  });
  const job = (await run(4, "dashboard")).jobs.find(
    (x) => x.status === "requested",
  );
  for (const [n, status] of [
    [4, "quoted"],
    [1, "scheduled"],
    [4, "serviced"],
    [1, "completed"],
  ])
    await run(n, "repair", { id: job.id, status, price: 300 });
  assert((await run(1, "dashboard")).repairs.some((x) => x.service === job.id));
  console.log("PASS technician appointment and repair");
  const part = (await db.query("select id from agri.spare_parts limit 1"))
    .rows[0].id;
  await run(4, "fit", {
    id: part,
    brand: "Sample",
    model: "A99",
    proof: "Example evidence",
  });
  const f = (await run(5, "dashboard")).fitQueue.find(
    (x) => x.model === "Sample A99",
  );
  assert.equal(f.approved, false);
  await run(5, "verify", { id: f.id });
  assert(
    (await run(5, "dashboard")).fitQueue.find((x) => x.id === f.id).approved,
  );
  console.log("PASS compatibility moderation");
} finally {
  await db.query("rollback");
  await db.end();
}
