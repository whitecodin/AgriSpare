import { test } from "node:test";
import assert from "node:assert/strict";
import { intent, matches, Supplier } from "../lib/assistant";
test("voice commands in 3 languages", () => {
  for (const v of ["show me pumps nearby", "उदयपुर में पंप दिखाओ", "পাম্প দেখাও"])
    assert.equal(intent(v).category, "Pumps");
  assert.equal(intent("फिल्टर खोजो").category, "Filters");
  assert.equal(intent("ফটো স্ক্যান").kind, "photo");
  assert.equal(intent("मेरी बुकिंग").kind, "pickup");
  assert.equal(intent("find a technician").kind, "tech");
  assert.equal(intent("DEMO-00").term, "demo-00");
});
test("directory disambiguates a named supplier and filters by PIN", () => {
  const supplier = {
    name: "Lubi",
    area: "Balicha",
    categories: ["Pumps"],
    products: ["Water motors"],
    pin: "313001",
  } as Supplier;
  assert.equal(matches([supplier], "Lubi", "Pumps").length, 1);
  assert.equal(matches([supplier], "Lubi", "Pumps", "313601").length, 0);
  assert.equal(matches([supplier], "", "Filters").length, 0);
});
