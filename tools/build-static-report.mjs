import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { rankedOpportunities } from "./reporting.mjs";

const catalogPath = path.resolve("research/opportunity-catalog.json");
const distDir = path.resolve("dist");
const catalog = JSON.parse(await readFile(catalogPath, "utf8"));
const ranked = rankedOpportunities(catalog);
const generatedAt = new Date().toISOString();

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function row(item, index) {
  return `<tr>
    <td>${index + 1}</td>
    <td><a href="${escapeHtml(item.source)}">${escapeHtml(item.name)}</a></td>
    <td>${escapeHtml(item.category)}</td>
    <td>${escapeHtml(item.status)}</td>
    <td>${escapeHtml(item.score)}</td>
    <td>$${escapeHtml(item.cost_usd)}</td>
    <td>${item.requires_card ? "Yes" : "No"}</td>
    <td>$${escapeHtml(item.expected_earnings_usd)}</td>
    <td>${escapeHtml(item.automation_potential)}</td>
    <td>${escapeHtml(item.scalability)}</td>
    <td>${escapeHtml(item.technical_difficulty)}</td>
    <td>${escapeHtml(item.time_to_first_signal_days)}</td>
  </tr>`;
}

const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Zero-Capital Opportunity Radar</title>
  <style>
    :root {
      color-scheme: light;
      --ink: #17211b;
      --muted: #5d6b62;
      --line: #d7ded8;
      --paper: #f8faf7;
      --panel: #ffffff;
      --accent: #0f7b58;
      --accent-2: #b7791f;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      color: var(--ink);
      background: var(--paper);
      line-height: 1.5;
    }
    header, main {
      width: min(1180px, calc(100% - 32px));
      margin: 0 auto;
    }
    header {
      padding: 40px 0 20px;
      border-bottom: 1px solid var(--line);
    }
    h1 {
      margin: 0 0 10px;
      font-size: clamp(2rem, 5vw, 4rem);
      line-height: 1;
      letter-spacing: 0;
    }
    p {
      margin: 0;
      max-width: 760px;
      color: var(--muted);
      font-size: 1rem;
    }
    .summary {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
      gap: 12px;
      padding: 24px 0;
    }
    .metric {
      background: var(--panel);
      border: 1px solid var(--line);
      border-radius: 8px;
      padding: 14px;
    }
    .metric span {
      display: block;
      color: var(--muted);
      font-size: 0.8rem;
      text-transform: uppercase;
      letter-spacing: 0;
    }
    .metric strong {
      display: block;
      margin-top: 6px;
      font-size: 1.5rem;
    }
    .table-wrap {
      overflow-x: auto;
      background: var(--panel);
      border: 1px solid var(--line);
      border-radius: 8px;
    }
    table {
      width: 100%;
      min-width: 980px;
      border-collapse: collapse;
      font-size: 0.9rem;
    }
    th, td {
      padding: 11px 12px;
      text-align: left;
      border-bottom: 1px solid var(--line);
      white-space: nowrap;
    }
    th {
      color: var(--muted);
      font-size: 0.75rem;
      text-transform: uppercase;
      letter-spacing: 0;
      background: #eef4ef;
    }
    td:first-child, th:first-child {
      text-align: right;
    }
    tr:last-child td {
      border-bottom: 0;
    }
    a {
      color: var(--accent);
      text-decoration: none;
      font-weight: 650;
    }
    a:hover {
      text-decoration: underline;
    }
    .note {
      margin: 18px 0 36px;
      border-left: 4px solid var(--accent-2);
      padding: 10px 0 10px 14px;
      color: var(--muted);
    }
  </style>
</head>
<body>
  <header>
    <h1>Zero-Capital Opportunity Radar</h1>
    <p>Ranked legitimate online income experiments that require no upfront spend, no credit card, no fake identity, no spam, and no terms violations.</p>
  </header>
  <main>
    <section class="summary" aria-label="Summary">
      <div class="metric"><span>Generated</span><strong>${escapeHtml(generatedAt.slice(0, 10))}</strong></div>
      <div class="metric"><span>Catalog entries</span><strong>${catalog.length}</strong></div>
      <div class="metric"><span>Eligible ranked</span><strong>${ranked.length}</strong></div>
      <div class="metric"><span>Top score</span><strong>${ranked[0]?.score ?? 0}</strong></div>
    </section>
    <section class="table-wrap" aria-label="Ranked opportunities">
      <table>
        <thead>
          <tr>
            <th>Rank</th>
            <th>Opportunity</th>
            <th>Category</th>
            <th>Status</th>
            <th>Score</th>
            <th>Cost</th>
            <th>Card</th>
            <th>EV</th>
            <th>Automation</th>
            <th>Scale</th>
            <th>Difficulty</th>
            <th>Signal days</th>
          </tr>
        </thead>
        <tbody>
          ${ranked.map(row).join("\n")}
        </tbody>
      </table>
    </section>
    <p class="note">Manual verification is still required before entering any third-party program. The checklist is generated separately in results/verification-checklist.md.</p>
  </main>
</body>
</html>`;

await mkdir(distDir, { recursive: true });
await writeFile(path.join(distDir, "index.html"), html);
await writeFile(path.join(distDir, "opportunity-catalog.json"), JSON.stringify(catalog, null, 2));
console.log(`Built ${path.join(distDir, "index.html")}`);
