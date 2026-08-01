import { readFile } from "node:fs/promises";
import path from "node:path";
import { validateOpportunity } from "./catalog.mjs";

const catalogPath = path.resolve("research/opportunity-catalog.json");
const catalog = JSON.parse(await readFile(catalogPath, "utf8"));
const seen = new Set();
const failures = [];

for (const item of catalog) {
  if (seen.has(item.id)) {
    failures.push(`${item.id}: duplicate id`);
  }
  seen.add(item.id);

  for (const error of validateOpportunity(item)) {
    failures.push(`${item.id}: ${error}`);
  }
}

if (failures.length > 0) {
  console.error(failures.join("\n"));
  process.exit(1);
}

console.log(`Catalog valid: ${catalog.length} opportunities`);
