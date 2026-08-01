import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const outPath = path.resolve("results/next-action.md");

async function readJson(file, fallback) {
  try {
    return JSON.parse(await readFile(path.resolve(file), "utf8"));
  } catch {
    return fallback;
  }
}

function pendingIncomeSummary(income) {
  const pending = income.filter((entry) => entry.status === "pending");
  const total = pending.reduce((sum, entry) => sum + Number(entry.amount_usd || 0), 0);
  return { count: pending.length, total };
}

function actionRows(actions) {
  return actions
    .map((action, index) => `| ${index + 1} | ${action.priority} | ${action.action} | ${action.reason} | ${action.energy} | ${action.blocker || "none"} |`)
    .join("\n");
}

function needsHuman(lead) {
  const text = `${lead.status || ""} ${lead.title || ""} ${lead.next_action || ""} ${(lead.reasons || []).join(" ")} ${lead.blocker || ""}`.toLowerCase();
  return text.includes("human")
    || text.includes("identity")
    || text.includes("signup")
    || text.includes("seller")
    || text.includes("payout setup")
    || text.includes("manual")
    || text.includes("public posting")
    || text.includes("account");
}

const income = await readJson("income/ledger.json", []);
const diversified = await readJson("research/diversified-leads.json", { leads: [] });
const forum = await readJson("research/forum-leads.json", { leads: [] });
const productsOk = await readJson("research/product-verification.json", null);

const pending = pendingIncomeSummary(income);
const rawCandidates = (diversified.leads || []).filter((lead) => lead.status === "candidate");
const candidates = rawCandidates.filter((lead) => !needsHuman(lead));
const watchlist = (diversified.leads || []).filter((lead) => lead.status === "watchlist" && !needsHuman(lead));
const forumCandidates = (forum.leads || []).filter((lead) => lead.status === "public-help-candidate" && !needsHuman(lead));

const actions = [];

if (pending.count > 0) {
  actions.push({
    priority: "monitor",
    action: "Check pending marketplace submissions on the next workloop.",
    reason: `${pending.count} pending income entries worth $${pending.total.toFixed(2)} need acceptance/settlement status, but waiting should not block other work.`,
    energy: "low",
  });
}

for (const lead of candidates.slice(0, 3)) {
  actions.push({
    priority: "high",
    action: `Advance ${lead.source}: ${lead.title}`,
    reason: (lead.reasons || []).join("; ") || "candidate lead with no hard disqualifier",
    energy: "medium",
  });
}

if (forumCandidates.length > 0) {
  actions.push({
    priority: "medium",
    action: "Review top public forum lead only if it can be acted on through an approved autonomous channel.",
    reason: `${forumCandidates.length} recent public forum candidates found; scanner may still include weak discussion threads.`,
    energy: "low",
  });
}

if (watchlist.length > 0) {
  const best = watchlist[0];
  actions.push({
    priority: "watch",
    action: `Keep ${best.source} watchlisted: ${best.title}`,
    reason: (best.reasons || []).join("; ") || "watchlist lead",
    energy: "low",
  });
}

if (actions.length === 0 || (actions.length === 1 && actions[0].priority === "monitor")) {
  actions.push({
    priority: "build",
    action: "Build or improve one asset that could be sold, submitted, or reused for paid work.",
    reason: "No refreshed live lead is currently actionable without human participation; work should still point at payment.",
    energy: "low",
  });
}

actions.push({
  priority: "default",
  action: "When no live lead is clearly actionable, spend one short batch on a monetizable asset or paid-work tool.",
  reason: "Matches the 30-minute kill rule while keeping every work block connected to potential payment.",
  energy: "low",
});

const report = `# Next Action Report

Generated: ${new Date().toISOString()}

| Rank | Priority | Action | Reason | Energy | Blocker |
| ---: | --- | --- | --- | --- | --- |
${actionRows(actions)}

## Current Read

- Pending income: ${pending.count} entries, $${pending.total.toFixed(2)} total.
- Diversified candidates: ${rawCandidates.length}.
- Autonomous diversified candidates: ${candidates.length}.
- Diversified watchlist: ${watchlist.length}.
- Autonomous forum candidates: ${forumCandidates.length}.
- Product verification state: ${productsOk ? "tracked" : "verified by command, not persisted"}.
- External-input items: excluded from action rows by policy.

## Rule

Do not spend more than 30 minutes trying to make a weak lead work. If the payout path is unclear, the task is asset-heavy, or the next action depends on outside input, log it and move to the next clear experiment.
`;

await mkdir(path.dirname(outPath), { recursive: true });
await writeFile(outPath, report);
console.log(`Wrote ${outPath}`);
