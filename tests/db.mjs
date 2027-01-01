// Integration tests target only the loopback development cluster
import pg from "pg";
import fs from "node:fs";
import assert from "node:assert/strict";
const pool = new pg.Pool({
  host: "127.0.0.1",
  port: 55484,
  user: "postgres",
  database: "postgres",
  password: fs.readFileSync(".local/pass", "utf8"),
});
const exec = (sql, values) => pool.query(sql, values);
const run = async (user, op, data = {}) =>
  (await exec("select agri.secure_action($1,$2,$3) value", [user, op, data]))
    .rows[0].value;
const id = (n) => "10000000-0000-4000-8000-00000000000" + n;
const farmer = id(1),
  dealer = id(2),
  other = id(3),
  admin = id(5);
try {
  const sku = "TEST-" + crypto.randomUUID().toUpperCase();
  const item = {
    name: "Local test filter",
    category: "Filters",
    code: sku,
    price: 33,
    qty: 1,
    brand: "Field A",
  };
  await assert.rejects(
    run(farmer, "inventory", { rows: [item] }),
    /Permission/,
  );
  await assert.rejects(run(farmer, "approve", { id: farmer }), /Permission/);
  await assert.rejects(
    run(crypto.randomUUID(), "onboard", { role: "admin", name: "Test" }),
  );
  console.log("PASS role protection");
  await run(dealer, "inventory", { rows: [item] });
  const stock = (
    await exec(
      "select i.id from agri.inventory i join agri.spare_parts p on i.part=p.id where p.code=$1",
      [sku],
    )
  ).rows[0].id;
  const check = async () =>
    Number(
      (
        await exec(
          "select qty-held available from agri.inventory where id=$1",
          [stock],
        )
      ).rows[0].available,
    );
  const payload = {
    id: stock,
    qty: 1,
    pickup: new Date(Date.now() + 3600000).toISOString(),
  };
  const a = await run(farmer, "reserve", payload),
    b = await run(other, "reserve", payload);
  const act = (user, x, status) =>
    run(user, "transition", { id: x.id, status });
  assert(!(await run(other, "dashboard")).orders.some((x) => x.id === a.id));
  await assert.rejects(act(other, a, "confirmed"));
  const rs = await Promise.allSettled([
    act(dealer, a, "confirmed"),
    act(dealer, b, "confirmed"),
  ]);
  assert.equal(rs.filter((r) => r.status === "fulfilled").length, 1);
  assert.equal(await check(), 0);
  console.log("PASS row isolation and simultaneous last-unit confirmations");
  const first = rs[0].status === "fulfilled";
  await act(first ? farmer : other, first ? a : b, "cancelled");
  assert.equal(await check(), 1);
  const second = first ? b : a;
  await act(dealer, second, "confirmed");
  await exec(
    "update agri.reservations set expires=now()-interval '1 minute' where id=$1",
    [second.id],
  );
  await exec("select agri.expire_orders()");
  assert.equal(await check(), 1);
  console.log("PASS cancellation and expiry");
  const c = await run(farmer, "reserve", payload);
  for (const st of ["confirmed", "ready", "collected"])
    await act(dealer, c, st);
  assert.equal(await check(), 0);
  await run(farmer, "review", {
    id: c.id,
    body: "Demo",
    rating: 4,
    outcome: "Installed",
  });
  await assert.rejects(act(dealer, c, "collected"));
  await run(dealer, "remove", { id: stock });
  console.log("PASS collection and verified review");
  const u = crypto.randomUUID();
  await run(u, "onboard", {
    name: "Test user",
    role: "technician",
    pin: "313001",
    district: "Demo",
    phone: "Demo",
    lat: 24,
    lng: 73,
    fee: 200,
    radius: 10,
  });
  assert.equal((await run(u, "dashboard")).me.role, "farmer");
  await run(admin, "approve", { id: u });
  assert.equal((await run(u, "dashboard")).me.role, "technician");
  await run(admin, "block", { id: u });
  await assert.rejects(run(u, "dashboard"));
  console.log("PASS approval and suspension");
} finally {
  await pool.end();
}
