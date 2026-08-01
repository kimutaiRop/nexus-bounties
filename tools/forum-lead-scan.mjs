import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const queries = [
  "need help automation",
  "looking for freelancer",
  "looking for developer",
  "need a script",
  "manual workflow",
  "data cleanup",
  "landing page feedback",
  "API integration help",
];

const outJson = path.resolve("research/forum-leads.json");
const outReport = path.resolve("results/forum-leads.md");
const generatedAt = new Date().toISOString();
const oneWeekAgo = Math.floor((Date.now() - 7 * 24 * 60 * 60 * 1000) / 1000);

function text(value) {
  return String(value || "").replace(/\s+/g, " ").trim();
}

async function getJson(url) {
  const response = await fetch(url, {
    headers: { "accept": "application/json" },
  });
  if (!response.ok) {
    throw new Error(`${url} failed: ${response.status} ${response.statusText}`);
  }
  return response.json();
}

function hnUrl(hit) {
  if (hit.url) return hit.url;
  return `https://news.ycombinator.com/item?id=${hit.objectID}`;
}

function classify(hit, query) {
  const title = text(hit.title || hit.story_title);
  const body = text(hit.comment_text || hit.story_text || "");
  const haystack = `${title} ${body}`.toLowerCase();
  const reasons = [];
  let score = 0;

  if (hit.created_at_i < oneWeekAgo) {
    score -= 30;
    reasons.push("older than 7 days");
  }
  const isAskHn = title.toLowerCase().startsWith("ask hn:");
  const isShowHn = title.toLowerCase().startsWith("show hn:") || title.toLowerCase().startsWith("launch hn:");

  if (/(need|looking for|seeking|hire|contract|freelance|help|recommend)/.test(haystack)) score += 20;
  if (/(automation|script|tool|dashboard|data|csv|api|integration|landing page|docs|qa|test)/.test(haystack)) score += 18;
  if (/(paid|budget|bounty|contract|freelancer|consultant)/.test(haystack)) score += 16;
  if (/(crypto|token|airdrop|casino|gambling|mlm|referral|telegram growth|followers|upvotes)/.test(haystack)) {
    score -= 80;
    reasons.push("spam/fraud/gambling/referral risk");
  }
  if (/(security audit|pentest|penetration test)/.test(haystack)) {
    score -= 40;
    reasons.push("security work requires explicit written scope before engagement");
  }
  if (!hit.url && !hit.objectID) {
    score -= 20;
    reasons.push("no stable public URL");
  }

  if (isShowHn) {
    score = Math.min(score, 18);
    reasons.push("product launch thread; only useful for thoughtful public feedback, not a paid-work lead");
  }
  if (!isAskHn && !/(looking for|seeking|hiring|need help|need a|freelancer|contractor)/.test(title.toLowerCase())) {
    score = Math.min(score, 20);
    reasons.push("not an explicit request for help");
  }

  const status = score >= 34 && reasons.length === 0 ? "public-help-candidate" : score > 0 ? "watchlist" : "disqualified";
  return {
    source: "Hacker News",
    id: hit.objectID,
    query,
    title: title || "(untitled)",
    status,
    score,
    points: hit.points ?? null,
    comments: hit.num_comments ?? null,
    created_at: hit.created_at,
    url: hnUrl(hit),
    reasons,
    next_action: status === "public-help-candidate"
      ? "Use only as market intelligence unless an approved autonomous channel exists."
      : "Monitor only.",
  };
}

function uniqueById(leads) {
  const seen = new Set();
  const unique = [];
  for (const lead of leads) {
    if (seen.has(lead.id)) continue;
    seen.add(lead.id);
    unique.push(lead);
  }
  return unique;
}

async function main() {
  const leads = [];
  const errors = [];

  for (const query of queries) {
    const params = new URLSearchParams({
      query,
      tags: "story",
      hitsPerPage: "12",
      numericFilters: `created_at_i>${oneWeekAgo}`,
    });
    const url = `https://hn.algolia.com/api/v1/search_by_date?${params}`;
    try {
      const data = await getJson(url);
      for (const hit of data.hits || []) {
        leads.push(classify(hit, query));
      }
    } catch (error) {
      errors.push(`${query}: ${error.message}`);
    }
  }

  const ranked = uniqueById(leads).sort((a, b) => b.score - a.score || new Date(b.created_at) - new Date(a.created_at));
  const output = {
    generated_at: generatedAt,
    method: "Public HN search only. No automated replies, DMs, scraping behind auth, fake identity, or repeated pitches.",
    leads: ranked,
    errors,
  };

  const rows = ranked.slice(0, 40).map((lead) => `| ${lead.status} | ${lead.score} | ${lead.query} | ${lead.title.slice(0, 110)} | ${lead.created_at || ""} | ${lead.next_action} |`).join("\n");
  const report = `# Forum Lead Scan

Generated: ${generatedAt}

Method: ${output.method}

| Status | Score | Query | Lead | Created | Next action |
| --- | ---: | --- | --- | --- | --- |
${rows || "| empty | 0 | none | No matching leads found. | | Rescan later. |"}

${errors.length ? `## Fetch Errors\n\n${errors.map((error) => `- ${error}`).join("\n")}\n` : ""}
## Operating Rule

Every candidate is market intelligence unless an approved autonomous channel exists. No mass posting, no direct-message campaign, and no promotional reply.
`;

  await mkdir(path.dirname(outJson), { recursive: true });
  await mkdir(path.dirname(outReport), { recursive: true });
  await writeFile(outJson, `${JSON.stringify(output, null, 2)}\n`);
  await writeFile(outReport, report);
  console.log(`Wrote ${outJson}`);
  console.log(`Wrote ${outReport}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
