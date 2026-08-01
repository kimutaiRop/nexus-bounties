import { appendFile, readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { existsSync } from "node:fs";
import { markdownTable, rankedOpportunities, selectedOpportunity } from "./reporting.mjs";

const catalogPath = path.resolve("research/opportunity-catalog.json");
const resultsDir = path.resolve("results");
const logsDir = path.resolve("logs");

function experimentStub(top) {
  return `# Experiment: ${top.name}

## Hypothesis
${top.name} is the best immediate zero-capital experiment because it has the highest weighted score across cost, automation, expected earnings, scalability, technical difficulty, compliance risk, and time to first signal.

## Implementation
- Source catalog: \`research/opportunity-catalog.json\`
- Ranking tool: \`tools/rank-opportunities.mjs\`
- First action: validate the opportunity manually against its source and define the smallest compliant test.

## Outcome
Pending.

## Lessons Learned
Pending.

## Next Steps
- Re-check source terms and eligibility.
- Define a concrete ship/test artifact.
- Measure first signal without spending money or violating platform rules.
`;
}

const raw = await readFile(catalogPath, "utf8");
const catalog = JSON.parse(raw);
const ranked = rankedOpportunities(catalog);
const now = new Date().toISOString();
const top = selectedOpportunity(catalog);

if (!top) {
  throw new Error("No actionable zero-capital opportunities found");
}

await mkdir(resultsDir, { recursive: true });
await mkdir(logsDir, { recursive: true });
await mkdir(path.resolve("experiments", top.id), { recursive: true });

const report = `# Zero-Capital Opportunity Ranking

Generated: ${now}

${markdownTable(ranked)}

## Selected Experiment
${top.name}

Reason: highest actionable score (${top.score}) under the zero-cost, no-card, legal, non-spam constraints.
`;

await writeFile(path.join(resultsDir, "opportunity-ranking.md"), report);
const experimentPath = path.join("experiments", top.id, "README.md");
if (!existsSync(experimentPath)) {
  await writeFile(experimentPath, experimentStub(top));
}
await appendFile(
  path.join(logsDir, "decision-log.md"),
  `\n## ${now}
- Ranked ${ranked.length} eligible opportunities from ${catalog.length} catalog entries.
- Selected current highest-ranked experiment: ${top.name} (${top.id}), score ${top.score}.
- Constraint check: $0 startup cost, no card required, no deception, no spam, no TOS violation by design.
`,
);

console.log(report);
