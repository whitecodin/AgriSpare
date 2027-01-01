import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
const b = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
});
try {
  for (const width of [390, 1440]) {
    const p = await b.newPage({ viewport: { width, height: 900 } });
    p.on("pageerror", (e) => console.log(e.message));
    p.on("response", async (r) => {
      if (r.url().includes("/api/catalog"))
        console.log("catalog", r.status(), (await r.text()).slice(0, 80));
    });
    await p.addInitScript(() => {
      window.SpeechRecognition = class {
        start() {
          window.testLang = this.lang;
          setTimeout(
            () =>
              this.onresult({
                results: [[{ transcript: "उदयपुर में पंप दिखाओ" }]],
              }),
            50,
          );
        }
        abort() {}
      };
      Object.defineProperty(window, "speechSynthesis", {
        value: {
          cancel() {},
          speak(u) {
            window.testVoice = u.text;
          },
        },
      });
    });
    await p.goto("http://127.0.0.1:3000");
    await p
      .getByText("Gupta Sanitation", { exact: true })
      .first()
      .waitFor({ timeout: 25000 });
    assert.equal(await p.locator(".supplier").count(), 3);
    await p.locator(".assistantBtn").click();
    const dlg = p.getByRole("dialog");
    await dlg.getByLabel("Assistant language").selectOption("1");
    await dlg.getByText("बोलें", { exact: true }).click();
    await dlg.getByText("देखें", { exact: true }).waitFor({ timeout: 3000 });
    assert.equal(await p.evaluate(() => window.testLang), "hi-IN");
    assert((await p.evaluate(() => window.testVoice)).includes("7 विक्रेता"));
    await p.screenshot({ path: "/tmp/assistant" + width + ".png" });
    await dlg.getByText("देखें", { exact: true }).click();
    await p
      .getByText("Nirmal Machinery Stores", { exact: true })
      .waitFor({ timeout: 4000 });
    assert.equal(await p.locator(".supplier").count(), 7);
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth + 1,
      ),
    );
    await p.screenshot({ path: "/tmp/suppliers" + width + ".png" });
    await p
      .getByRole("button", { name: "Voice assistant", exact: true })
      .first()
      .click();
    await dlg.getByLabel("Assistant language").selectOption("2");
    await dlg.getByLabel("Ask AgriSpare").fill("ফিল্টার খুঁজুন");
    await dlg.getByLabel("Ask AgriSpare").press("Enter");
    await dlg.getByText("দেখুন", { exact: true }).click();
    assert.equal(await p.locator(".supplier").count(), 1);
    assert.equal(
      await p.locator(".supplier h3").innerText(),
      "Gupta Sanitation",
    );
    console.log(
      "PASS Udaipur public directory + Hindi simulated speech input/output + typed Bengali",
      width,
    );
    await p.close();
  }
} finally {
  await b.close();
}
