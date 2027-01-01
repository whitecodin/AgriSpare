import { chromium } from "@playwright/test";
const b = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ["--no-sandbox"],
});
for (const width of [1440, 390]) {
  const p = await b.newPage({
    viewport: { width, height: width > 600 ? 980 : 844 },
  });
  p.on("pageerror", (e) => console.error(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") console.log(m.text().slice(0, 110));
  });
  await p.goto("http://127.0.0.1:3000");
  await p.waitForTimeout(1500);
  await p.screenshot({ path: "/tmp/view" + width + ".png" });
  console.log((await p.locator("body").innerText()).slice(0, 370));
}
await b.close();
