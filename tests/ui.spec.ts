import { test, expect, Page } from "@playwright/test";
import fs from "node:fs";
const pass = fs.readFileSync(".local/demo", "utf8");
async function login(p: Page, role: string) {
  await p.goto("/");
  await p.getByRole("button", { name: "Log in" }).click();
  await p.getByPlaceholder("Email address").fill(role + "@example.test");
  await p.getByPlaceholder(/Password/).fill(pass);
  await p.getByRole("button", { name: "Sign in" }).click();
  await expect(p.getByText(/Hello,/)).toBeVisible();
}
async function snap(p: Page, name: string) {
  await p.waitForTimeout(260);
  expect(
    await p.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth + 1,
    ),
  ).toBeTruthy();
  await p.screenshot({ path: "test-results/" + name + ".png", fullPage: true });
}
for (const width of [390, 1440])
  test("shopper journey " + width, async ({ page: p }) => {
    await p.setViewportSize({ width, height: 900 });
    await login(p, "farmer1");
    await snap(p, "account" + width);
    await p.getByText("Search by name").click();
    const search = p.getByRole("searchbox");
    await search.fill("DEMO-00");
    await search.press("Enter");
    await p.locator(".partcard h3").first().click();
    await expect(p.getByText("Compare shops")).toBeVisible();
    await snap(p, "product" + width);
    await p.getByText("Reserve now").first().click();
    await p
      .locator("input[type=datetime-local]")
      .fill(new Date(Date.now() + 86400000).toISOString().slice(0, 16));
    await p.getByText("Request pickup").click();
    await expect(p.getByText("Pickup history")).toBeVisible();
    await snap(p, "booking" + width);
    await p.getByText("Cancel", { exact: true }).first().click();
    await expect(p.getByText("Cancel", { exact: true })).toHaveCount(0);
    await p.locator(".workspace").getByText("Log out").click();
    await expect(p.getByText("Log in")).toBeVisible();
  });
for (const [role, tabs] of Object.entries({
  dealer2: ["Inventory", "Sourcing", "Billing"],
  admin5: ["Users", "Moderation", "Reports", "Compatibility"],
  technician4: ["Repairs", "Compatibility"],
  distributor6: ["Inventory", "Sourcing"],
}))
  test(role + " screens", async ({ page: p }) => {
    await login(p, role);
    for (const width of [390, 1440]) {
      await p.setViewportSize({ width, height: 900 });
      for (const t of tabs) {
        await p.locator(".tabs").getByText(t, { exact: true }).click();
        await snap(p, role + t + width);
      }
    }
  });
test("new farmer account and persistent session", async ({ page: p }) => {
  await p.goto("/");
  await p.getByText("Log in").click();
  await p.getByText("New here? Create account").click();
  const f = p.getByRole("dialog");
  await f
    .getByPlaceholder("Email address")
    .fill("u" + Date.now() + "@example.test");
  await f.getByPlaceholder(/Password/).fill("Sample-only-1");
  for (const [k, v] of Object.entries({
    name: "Test visitor",
    village: "Demo village",
    district: "Udaipur",
    state: "Rajasthan",
    pin: "313001",
  }))
    await f.locator("input[name=" + k + "]").fill(v);
  await f.getByRole("button", { name: "Create account" }).click();
  await expect(p.getByText("Hello, Test visitor")).toBeVisible();
  await p.reload();
  await expect(p.getByText("Hello, Test visitor")).toBeVisible();
  await p.getByText("Settings", { exact: true }).click();
  p.once("dialog", (d) => d.accept());
  await p.getByText("Delete local account").click();
  await expect(p.getByText("Log in")).toBeVisible();
});
test("OCR matches catalogue code only", async ({ page: p }) => {
  test.skip(!process.env.TEST_OCR, "Requires Tesseract");
  await login(p, "farmer1");
  await p.getByText("Search by photo").click();
  const sharp = (await import("sharp")).default;
  const buffer = await sharp(
    Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg" width="720" height="260"><rect width="720" height="260" fill="white"/><text font-family="DejaVu Sans" font-size="90" x="45" y="175">DEMO-00</text></svg>',
    ),
  )
    .png()
    .toBuffer();
  await p
    .locator("input[multiple]")
    .setInputFiles({ name: "label.png", mimeType: "image/png", buffer });
  await p.getByText("Identify part").click();
  await expect(p.getByText("Y-type screen filter · DEMO-00")).toBeVisible({
    timeout: 10000,
  });
});
test("verified dealer answers stock check and completes pickup", async ({
  page: p,
  browser,
}) => {
  await login(p, "farmer1");
  const peer = await browser.newPage({ baseURL: "http://127.0.0.1:3000" });
  await login(peer, "dealer2");
  const send = async (w: Page, name: string, body: object) => {
    const res = await w.request.post("/api/" + name, { data: body });
    expect(res.ok(), await res.text()).toBeTruthy();
    return res.json();
  };
  const cat = await send(p, "catalog", { a: 24, b: 73 });
  const o = cat.offers.find(
    (x: { dealer: string; available: number }) =>
      x.dealer.endsWith("2") && x.available > 1,
  );
  expect(o.held).toBeUndefined();
  await send(p, "check", { id: o.id });
  const stock = (await send(peer, "dashboard", {})).requests.find(
    (x: { stock: string; status: string }) =>
      x.stock === o.id && x.status === "pending",
  );
  await send(peer, "answer", { id: stock.id, status: "available" });
  const r = await send(p, "reserve", {
    id: o.id,
    qty: 1,
    pickup: new Date(Date.now() + 86400000).toISOString(),
  });
  for (const status of ["confirmed", "ready", "collected"])
    await send(peer, "transition", { id: r.id, status });
  await send(p, "review", {
    id: r.id,
    rating: 5,
    body: "Test pickup",
    outcome: "Installed",
  });
  await peer.close();
});
