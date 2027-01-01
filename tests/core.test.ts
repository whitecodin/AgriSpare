import { test } from "node:test";
import assert from "node:assert/strict";
import { synonyms, km } from "../lib/client";
import { verify } from "../lib/billing";
import { createHmac } from "node:crypto";
test("regional search", () => {
  assert.equal(synonyms("फ़िल्टर"), "filter");
  assert.equal(synonyms("পাম্প"), "pump");
  assert.equal(km(null), "Distance unknown");
});
test("signed test webhook", () => {
  const sig = createHmac("sha256", "example").update("ok").digest("hex");
  assert(verify("ok", "example", sig));
  assert(!verify("changed", "example", sig));
});
