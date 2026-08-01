import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";

const leadsPath = path.resolve("research/crypto-task-leads.json");
const experimentDir = path.resolve("experiments/crypto-agent-task-markets");
const trackerPath = path.join(experimentDir, "tasks.md");
const leads = JSON.parse(await readFile(leadsPath, "utf8"));
const generatedAt = new Date().toISOString();

const activeLeads = leads.filter((lead) => lead.status !== "disqualified");

function rows() {
  return activeLeads
    .map((lead) =>
      [
        lead.status,
        lead.name,
        lead.type,
        lead.network,
        lead.payout,
        `$${lead.cost_usd}`,
        lead.requires_card ? "yes" : "no",
        lead.requires_crypto_upfront,
        lead.pay,
        lead.risk,
        lead.next_action,
        lead.source,
      ].join(" | "),
    )
    .map((row) => `| ${row} |`)
    .join("\n");
}

const report = `# Crypto/Base Task-Market Tracker

Generated: ${generatedAt}

Crypto payout is allowed. Upfront crypto spend is not. Reject any path that requires buying tokens, funding gas, staking, paid activation, private-key disclosure, fake engagement, spam, fraud, or illegal/TOS-violating work.

| Status | Lead | Type | Network | Payout | Cost | Card | Crypto Upfront | Pay | Risk | Next Action | Source |
| --- | --- | --- | --- | --- | ---: | --- | --- | --- | --- | --- | --- |
${rows()}

## Verification Log

| Date | Lead | Check | Result | Follow-up |
| --- | --- | --- | --- | --- |
|  |  |  |  |  |
`;

await mkdir(experimentDir, { recursive: true });
await writeFile(trackerPath, report);
console.log(`Wrote ${trackerPath}`);
