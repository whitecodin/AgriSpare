import fs from "node:fs";
import path from "node:path";
const pass = path.join(".local", "demo");
if (!fs.existsSync(pass)) throw Error("Start npm run demo first");
console.log(
  "Demo password for this computer only:",
  fs.readFileSync(pass, "utf8"),
);
