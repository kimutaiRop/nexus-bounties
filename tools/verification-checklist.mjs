import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { isActionable } from "./catalog.mjs";

const catalogPath = path.resolve("research/opportunity-catalog.json");
const resultsDir = path.resolve("results");
const catalog = JSON.parse(await readFile(catalogPath, "utf8"));
const candidates = catalog.filter((item) => isActionable(item) && item.status !== "active");
const now = new Date().toISOString();

function checklistFor(item) {
  return `## ${item.name}

- ID: \`${item.id}\`
- Category: ${item.category}
- Status: ${item.status}
- Source: ${item.source}
- Last checked: ${item.last_checked}
- Current notes: ${item.notes}

### Manual Verification
- [ ] Confirm registration or participation cost is exactly $0.
- [ ] Confirm no credit card is required for entry, trial access, deployment, or submission.
- [ ] Confirm eligibility by country, age, employment status, and team size.
- [ ] Confirm payout method and whether identity verification is required only after a legitimate earning event.
- [ ] Confirm submission deadline and minimum deliverables.
- [ ] Confirm rules allow the intended build approach, dependencies, AI use, and open-source code.
- [ ] Confirm terms prohibit neither the planned automation nor publication of the resulting tool/content.
- [ ] Record the exact rule page URL and date checked before starting implementation.

### Go/No-Go Rule
Proceed only if every manual verification item is satisfied without spending money, using a card, creating a fake identity, spamming, deception, or terms violations.
`;
}

const report = `# Candidate Verification Checklist

Generated: ${now}

This checklist exists to prevent wasted work on opportunities that later fail the zero-capital or compliance constraints.

${candidates.map(checklistFor).join("\n")}
`;

await mkdir(resultsDir, { recursive: true });
await writeFile(path.join(resultsDir, "verification-checklist.md"), report);
console.log(report);
