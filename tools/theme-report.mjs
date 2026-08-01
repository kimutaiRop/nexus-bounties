import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const outPath = path.resolve("results/market-themes.md");

async function readJson(file, fallback) {
  try {
    return JSON.parse(await readFile(path.resolve(file), "utf8"));
  } catch {
    return fallback;
  }
}

function needsHuman(item) {
  const value = `${item.status || ""} ${item.title || ""} ${item.next_action || ""} ${(item.reasons || []).join(" ")}`.toLowerCase();
  return value.includes("human")
    || value.includes("identity")
    || value.includes("signup")
    || value.includes("seller")
    || value.includes("payout setup")
    || value.includes("manual")
    || value.includes("public posting")
    || value.includes("account");
}

function themeFor(item) {
  const text = `${item.source || ""} ${item.title || ""} ${(item.reasons || []).join(" ")}`.toLowerCase();
  if (text.includes("html") || text.includes("single-page") || text.includes("javascript") || text.includes("app")) return "single-file software";
  if (text.includes("digital product") || text.includes("template") || text.includes("marketplace")) return "digital products";
  if (text.includes("forum") || text.includes("ask hn") || text.includes("reply")) return "public help requests";
  if (text.includes("image") || text.includes("poster") || text.includes("plate") || text.includes("diagram")) return "visual asset tasks";
  if (text.includes("audio") || text.includes("music") || text.includes("film")) return "media asset tasks";
  if (text.includes("bounty") || text.includes("merge") || text.includes("pr")) return "code bounties";
  if (text.includes("annotation") || text.includes("data")) return "data and annotation";
  return "other";
}

function summarize(items) {
  const themes = new Map();
  for (const item of items) {
    const theme = themeFor(item);
    const entry = themes.get(theme) || {
      theme,
      total: 0,
      autonomous: 0,
      watchlist: 0,
      externalInput: 0,
      disqualified: 0,
      examples: [],
    };
    entry.total += 1;
    if (item.status === "disqualified") entry.disqualified += 1;
    else if (needsHuman(item)) entry.externalInput += 1;
    else if (item.status === "watchlist") entry.watchlist += 1;
    else entry.autonomous += 1;
    if (entry.examples.length < 3) entry.examples.push(item.title || item.name || item.id);
    themes.set(theme, entry);
  }
  return [...themes.values()].sort((a, b) => b.autonomous - a.autonomous || b.total - a.total);
}

const diversified = await readJson("research/diversified-leads.json", { leads: [] });
const forum = await readJson("research/forum-leads.json", { leads: [] });

const all = [
  ...(diversified.leads || []),
  ...(forum.leads || []).map((lead) => ({ ...lead, source: "Forum", title: lead.title })),
];
const themes = summarize(all);

const rows = themes
  .map((theme) => `| ${theme.theme} | ${theme.total} | ${theme.autonomous} | ${theme.watchlist} | ${theme.externalInput} | ${theme.disqualified} | ${theme.examples.join("; ").slice(0, 160)} |`)
  .join("\n");

const bestAutonomousTheme = themes.find((theme) => theme.autonomous > 0);
const bestResearchTheme = themes.find((theme) => theme.watchlist > 0 && theme.externalInput === 0) || themes.find((theme) => theme.watchlist > 0);

const report = `# Market Theme Report

Generated: ${new Date().toISOString()}

| Theme | Total | Autonomous | Watchlist | External-input | Disqualified | Examples |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
${rows || "| empty | 0 | 0 | 0 | 0 | 0 | No leads scanned |"}

## Read

- Best autonomous theme: ${bestAutonomousTheme ? bestAutonomousTheme.theme : "none currently"}.
- Best research theme: ${bestResearchTheme ? bestResearchTheme.theme : "none currently"}.
- External-input items are counted for market intelligence but excluded from action selection.

## Search Bias

Next searches should look for small paid deliverables in these shapes:

- Single-file software bounties with offline tests.
- Code bounties with public repos, no bonds, and explicit acceptance checks.
- Data cleanup or QA tasks with public sample inputs.
- Digital-product themes where the asset can be built before any platform setup.
`;

await mkdir(path.dirname(outPath), { recursive: true });
await writeFile(outPath, report);
console.log(`Wrote ${outPath}`);
