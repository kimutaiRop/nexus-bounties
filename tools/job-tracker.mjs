import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";

const leadsPath = path.resolve("research/job-leads.json");
const experimentDir = path.resolve("experiments/remote-ai-data-annotation");
const trackerPath = path.join(experimentDir, "applications.md");
const leads = JSON.parse(await readFile(leadsPath, "utf8"));
const generatedAt = new Date().toISOString();

const activeLeads = leads.filter((lead) => lead.status !== "disqualified");

function rows() {
  return activeLeads
    .map((lead) =>
      [
        "not-started",
        lead.name,
        lead.type,
        lead.location,
        lead.pay,
        `$${lead.cost_usd}`,
        lead.requires_card ? "yes" : "no",
        lead.risk,
        lead.next_action,
        lead.source,
      ].join(" | "),
    )
    .map((row) => `| ${row} |`)
    .join("\n");
}

const report = `# Remote AI/Data Job Application Tracker

Generated: ${generatedAt}

Only use truthful applications. Do not pay fees, buy training, use a credit card, create fake identities, spam employers, or submit personal data through unofficial forms when an official employer page is available.

| Status | Lead | Type | Location | Pay | Cost | Card | Risk | Next Action | Source |
| --- | --- | --- | --- | --- | ---: | --- | --- | --- | --- |
${rows()}

## Application Log

| Date | Lead | Action | Outcome | Follow-up |
| --- | --- | --- | --- | --- |
|  |  |  |  |  |
`;

await mkdir(experimentDir, { recursive: true });
await writeFile(trackerPath, report);
console.log(`Wrote ${trackerPath}`);
