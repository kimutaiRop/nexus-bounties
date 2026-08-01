import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { rankedOpportunities, selectedOpportunity } from "./reporting.mjs";

async function readJson(file, fallback) {
  try {
    return JSON.parse(await readFile(path.resolve(file), "utf8"));
  } catch {
    return fallback;
  }
}

async function readText(file, fallback = "") {
  try {
    return await readFile(path.resolve(file), "utf8");
  } catch {
    return fallback;
  }
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function money(value) {
  return `$${Number(value || 0).toFixed(2)}`;
}

function statusClass(status) {
  return `status-${String(status || "unknown").replace(/[^a-z0-9]+/gi, "-").toLowerCase()}`;
}

function needsHuman(item) {
  const value = `${item.status || ""} ${item.title || ""} ${item.name || ""} ${item.next_action || ""} ${(item.reasons || []).join(" ")}`.toLowerCase();
  return value.includes("human")
    || value.includes("identity")
    || value.includes("signup")
    || value.includes("seller")
    || value.includes("payout setup")
    || value.includes("manual")
    || value.includes("public posting")
    || value.includes("account");
}

const catalog = await readJson("research/opportunity-catalog.json", []);
const cryptoLeads = await readJson("research/crypto-task-leads.json", []);
const jobLeads = await readJson("research/job-leads.json", []);
const diversifiedLeads = await readJson("research/diversified-leads.json", { leads: [] });
const forumLeads = await readJson("research/forum-leads.json", { leads: [] });
const income = await readJson("income/ledger.json", []);
const wallets = await readJson("wallets/public-wallets.json", []);
const log = await readText("logs/decision-log.md");
const nextAction = await readText("results/next-action.md");
const themeReport = await readText("results/market-themes.md");
const products = [
  {
    name: "Zero-Capital Income Ops Kit",
    status: "ready-to-list",
    path: "products/zero-capital-income-ops-kit",
    artifact: "products/zero-capital-income-ops-kit.zip",
    next_action: "Publish on a free digital-product marketplace after human seller and payout setup.",
  },
  {
    name: "Fixed-Scope Service Offer Pack",
    status: "ready-to-use",
    path: "products/service-offer-pack.md",
    artifact: "products/service-offer-pack.md",
    next_action: "Use only for platform-approved offers or specific public requests for help.",
  },
];
const visibleProducts = products;

const ranked = rankedOpportunities(catalog);
const selected = selectedOpportunity(catalog);
const receivedIncome = income
  .filter((entry) => entry.status === "received")
  .reduce((sum, entry) => sum + Number(entry.amount_usd || 0), 0);
const pendingIncome = income
  .filter((entry) => entry.status === "pending")
  .reduce((sum, entry) => sum + Number(entry.amount_usd || 0), 0);
const activeExperiments = catalog.filter((item) => item.status === "active");
const visibleDiversifiedLeads = diversifiedLeads.leads || [];
const visibleForumLeads = forumLeads.leads || [];
const generatedAt = new Date().toISOString();
const recentDecisions = log
  .split("\n## ")
  .filter(Boolean)
  .slice(-8)
  .map((entry) => (entry.startsWith("#") ? entry : `## ${entry}`));
const nextActionRows = nextAction
  .split("\n")
  .filter((line) => line.startsWith("| ") && !line.includes("---") && !line.includes("Rank |"))
  .slice(0, 6);
const themeRows = themeReport
  .split("\n")
  .filter((line) => line.startsWith("| ") && !line.includes("---") && !line.includes("Theme |"))
  .slice(0, 8);

function opportunityRows() {
  return ranked
    .map(
      (item, index) => `<tr>
        <td>${index + 1}</td>
        <td><a href="${escapeHtml(item.source)}">${escapeHtml(item.name)}</a></td>
        <td>${escapeHtml(item.category)}</td>
        <td><span class="status ${statusClass(item.status)}">${escapeHtml(item.status)}</span></td>
        <td>${escapeHtml(item.score)}</td>
        <td>${money(item.expected_earnings_usd)}</td>
        <td>${escapeHtml(item.time_to_first_signal_days)}</td>
      </tr>`,
    )
    .join("\n");
}

function leadRows(leads, kind) {
  return leads
    .filter((lead) => lead.status !== "disqualified" && !needsHuman(lead))
    .map(
      (lead) => `<tr>
        <td><span class="status ${statusClass(lead.status)}">${escapeHtml(lead.status)}</span></td>
        <td><a href="${escapeHtml(lead.source)}">${escapeHtml(lead.name)}</a></td>
        <td>${escapeHtml(lead.type)}</td>
        <td>${escapeHtml(kind === "crypto" ? lead.network : lead.location)}</td>
        <td>${escapeHtml(kind === "crypto" ? lead.payout : lead.pay)}</td>
        <td>${escapeHtml(lead.next_action)}</td>
      </tr>`,
    )
    .join("\n");
}

function diversifiedLeadRows() {
  if (visibleDiversifiedLeads.length === 0) {
    return `<tr><td colspan="7" class="empty">No autonomous diversified lead is currently actionable.</td></tr>`;
  }

  return visibleDiversifiedLeads
    .slice(0, 25)
    .map(
      (lead) => `<tr>
        <td><span class="status ${statusClass(lead.status)}">${escapeHtml(lead.status)}</span></td>
        <td>${escapeHtml(lead.source)}</td>
        <td><a href="${escapeHtml(lead.url)}">${escapeHtml(lead.title)}</a></td>
        <td>${escapeHtml(lead.reward_usd ?? "varies")}</td>
        <td>${escapeHtml(Number(lead.score || 0).toFixed(1))}</td>
        <td>${escapeHtml(lead.competition || "")}</td>
        <td>${escapeHtml((lead.reasons || []).join("; ") || "none")}</td>
      </tr>`,
    )
    .join("\n");
}

function productRows() {
  if (visibleProducts.length === 0) {
    return `<tr><td colspan="5" class="empty">No product action is currently autonomous.</td></tr>`;
  }

  return visibleProducts
    .map(
      (product) => `<tr>
        <td><span class="status ${statusClass(product.status)}">${escapeHtml(product.status)}</span></td>
        <td>${escapeHtml(product.name)}</td>
        <td class="mono">${escapeHtml(product.path)}</td>
        <td class="mono">${escapeHtml(product.artifact)}</td>
        <td>${escapeHtml(product.next_action)}</td>
      </tr>`,
    )
    .join("\n");
}

function nextActionTableRows() {
  if (nextActionRows.length === 0) {
    return `<tr><td colspan="6" class="empty">Run npm run next:action to generate the current action queue.</td></tr>`;
  }
  return nextActionRows
    .map((line) => {
      const cells = line.split("|").slice(1, -1).map((cell) => cell.trim());
      return `<tr>
        <td>${escapeHtml(cells[0])}</td>
        <td>${escapeHtml(cells[1])}</td>
        <td>${escapeHtml(cells[2])}</td>
        <td>${escapeHtml(cells[3])}</td>
        <td>${escapeHtml(cells[4])}</td>
        <td>${escapeHtml(cells[5])}</td>
      </tr>`;
    })
    .join("\n");
}

function themeTableRows() {
  if (themeRows.length === 0) {
    return `<tr><td colspan="7" class="empty">Run npm run themes to generate market theme intelligence.</td></tr>`;
  }
  return themeRows
    .map((line) => {
      const cells = line.split("|").slice(1, -1).map((cell) => cell.trim());
      return `<tr>
        <td>${escapeHtml(cells[0])}</td>
        <td>${escapeHtml(cells[1])}</td>
        <td>${escapeHtml(cells[2])}</td>
        <td>${escapeHtml(cells[3])}</td>
        <td>${escapeHtml(cells[4])}</td>
        <td>${escapeHtml(cells[5])}</td>
        <td>${escapeHtml(cells[6])}</td>
      </tr>`;
    })
    .join("\n");
}

function forumLeadRows() {
  if (visibleForumLeads.length === 0) {
    return `<tr><td colspan="7" class="empty">No autonomous forum lead is currently actionable.</td></tr>`;
  }

  return visibleForumLeads
    .slice(0, 25)
    .map(
      (lead) => `<tr>
        <td><span class="status ${statusClass(lead.status)}">${escapeHtml(lead.status)}</span></td>
        <td>${escapeHtml(lead.score)}</td>
        <td>${escapeHtml(lead.query)}</td>
        <td><a href="${escapeHtml(lead.url)}">${escapeHtml(lead.title)}</a></td>
        <td>${escapeHtml(lead.created_at || "")}</td>
        <td>${escapeHtml((lead.reasons || []).join("; ") || "none")}</td>
        <td>${escapeHtml(lead.next_action)}</td>
      </tr>`,
    )
    .join("\n");
}

function walletRows() {
  if (wallets.length === 0) {
    return `<tr><td colspan="6" class="empty">No public wallets recorded yet.</td></tr>`;
  }

  return wallets
    .map(
      (wallet) => `<tr>
        <td>${escapeHtml(wallet.label)}</td>
        <td>${escapeHtml(wallet.chain)}</td>
        <td class="mono">${escapeHtml(wallet.address)}</td>
        <td>${escapeHtml(wallet.purpose)}</td>
        <td>${escapeHtml(wallet.balance || "not checked")}</td>
        <td>${escapeHtml(wallet.last_checked || "")}</td>
      </tr>`,
    )
    .join("\n");
}

function incomeRows() {
  if (income.length === 0) {
    return `<tr><td colspan="6" class="empty">No income recorded yet.</td></tr>`;
  }

  return income
    .map(
      (entry) => `<tr>
        <td>${escapeHtml(entry.date)}</td>
        <td>${escapeHtml(entry.experiment_id)}</td>
        <td>${money(entry.amount_usd)}</td>
        <td><span class="status ${statusClass(entry.status)}">${escapeHtml(entry.status)}</span></td>
        <td>${escapeHtml(entry.source)}</td>
        <td>${escapeHtml(entry.notes)}</td>
      </tr>`,
    )
    .join("\n");
}

const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Income Lab Control Room</title>
  <style>
    :root {
      --surface: #ffffff;
      --muted-surface: #f7f7f8;
      --ink: #111111;
      --muted: #62666d;
      --line: #d9dce1;
      --accent: #002fa7;
      --danger: #e4002b;
      --orange: #ff4f00;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      background: var(--surface);
      color: var(--ink);
      font-family: "Helvetica Neue", Helvetica, Arial, sans-serif;
      letter-spacing: 0;
    }
    a { color: var(--accent); text-decoration: none; }
    a:hover { text-decoration: underline; }
    .shell {
      min-height: 100vh;
      display: grid;
      grid-template-columns: 260px 1fr;
    }
    aside {
      border-right: 1px solid var(--line);
      padding: 24px 18px;
      position: sticky;
      top: 0;
      height: 100vh;
      background: var(--muted-surface);
    }
    .mark {
      font-size: 42px;
      line-height: 0.9;
      font-weight: 700;
      color: var(--accent);
      margin-bottom: 28px;
    }
    nav a {
      display: block;
      padding: 9px 0;
      border-top: 1px solid var(--line);
      color: var(--ink);
      font-size: 14px;
    }
    main { padding: 28px; }
    header {
      display: grid;
      grid-template-columns: 1fr auto;
      gap: 24px;
      align-items: start;
      border-bottom: 1px solid var(--line);
      padding-bottom: 22px;
    }
    h1 {
      margin: 0;
      font-size: clamp(42px, 8vw, 112px);
      line-height: 0.88;
      letter-spacing: 0;
      max-width: 980px;
    }
    h2 {
      margin: 0 0 14px;
      font-size: 24px;
      line-height: 1;
    }
    h3 {
      margin: 0;
      font-size: 16px;
    }
    .timestamp {
      font-size: 13px;
      color: var(--muted);
      text-align: right;
      font-variant-numeric: tabular-nums;
      min-width: 190px;
    }
    .metrics {
      display: grid;
      grid-template-columns: repeat(7, minmax(112px, 1fr));
      border-bottom: 1px solid var(--line);
    }
    .metric {
      min-height: 112px;
      padding: 18px 16px;
      border-right: 1px solid var(--line);
    }
    .metric:last-child { border-right: 0; }
    .metric span {
      display: block;
      color: var(--muted);
      font-size: 12px;
      text-transform: uppercase;
    }
    .metric strong {
      display: block;
      margin-top: 12px;
      font-size: 34px;
      line-height: 1;
      font-variant-numeric: tabular-nums;
    }
    section {
      padding: 26px 0;
      border-bottom: 1px solid var(--line);
    }
    .grid-two {
      display: grid;
      grid-template-columns: minmax(0, 1.1fr) minmax(320px, 0.9fr);
      gap: 24px;
    }
    .selected {
      border: 1px solid var(--line);
      padding: 18px;
      background: var(--muted-surface);
    }
    .selected .name {
      font-size: 30px;
      line-height: 1.05;
      margin: 10px 0 12px;
    }
    .rail {
      display: grid;
      gap: 10px;
    }
    .rail-item {
      display: grid;
      grid-template-columns: 42px 1fr auto;
      gap: 12px;
      align-items: center;
      border-top: 1px solid var(--line);
      padding-top: 10px;
    }
    .rail-num {
      color: var(--accent);
      font-size: 28px;
      font-weight: 700;
      line-height: 1;
      font-variant-numeric: tabular-nums;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 13px;
    }
    th, td {
      border-top: 1px solid var(--line);
      padding: 10px 8px;
      text-align: left;
      vertical-align: top;
    }
    th {
      color: var(--muted);
      text-transform: uppercase;
      font-size: 11px;
      font-weight: 700;
    }
    td:first-child, th:first-child {
      width: 54px;
      font-variant-numeric: tabular-nums;
    }
    .status {
      display: inline-block;
      border: 1px solid currentColor;
      padding: 2px 6px;
      font-size: 11px;
      text-transform: uppercase;
      white-space: nowrap;
    }
    .status-active, .status-lead, .status-candidate, .status-ready-to-list, .status-ready-to-use, .status-manual-reply-candidate { color: var(--accent); }
    .status-watchlist, .status-lead-source, .status-human-blocked, .status-pending { color: var(--orange); }
    .status-disqualified { color: var(--danger); }
    .empty {
      color: var(--muted);
      font-style: italic;
    }
    .mono {
      font-family: "Courier New", Courier, monospace;
      overflow-wrap: anywhere;
    }
    .log {
      display: grid;
      gap: 12px;
    }
    .log article {
      border-top: 1px solid var(--line);
      padding-top: 12px;
      white-space: pre-wrap;
      font-size: 13px;
      color: var(--muted);
    }
    .scroll {
      overflow-x: auto;
    }
    @media (max-width: 900px) {
      .shell { grid-template-columns: 1fr; }
      aside {
        position: static;
        height: auto;
        border-right: 0;
        border-bottom: 1px solid var(--line);
      }
      nav {
        display: flex;
        gap: 16px;
        overflow-x: auto;
      }
      nav a {
        border-top: 0;
        white-space: nowrap;
      }
      header, .grid-two { grid-template-columns: 1fr; }
      .timestamp { text-align: left; }
      .metrics { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .metric { border-top: 1px solid var(--line); }
    }
  </style>
</head>
<body>
  <div class="shell">
    <aside>
      <div class="mark">00<br>LAB</div>
      <nav>
        <a href="#overview">Overview</a>
        <a href="#opportunities">Opportunities</a>
        <a href="#next">Next Action</a>
        <a href="#themes">Themes</a>
        <a href="#diversified">Diversified Leads</a>
        <a href="#forums">Forum Leads</a>
        <a href="#products">Products</a>
        <a href="#crypto">Crypto Tasks</a>
        <a href="#jobs">Remote Jobs</a>
        <a href="#wallets">Wallets</a>
        <a href="#income">Income</a>
        <a href="#log">Decision Log</a>
      </nav>
    </aside>
    <main>
      <header id="overview">
        <h1>Income Lab Control Room</h1>
        <div class="timestamp">Generated<br>${escapeHtml(generatedAt)}</div>
      </header>
      <div class="metrics">
        <div class="metric"><span>Catalog</span><strong>${catalog.length}</strong></div>
        <div class="metric"><span>Active</span><strong>${activeExperiments.length}</strong></div>
        <div class="metric"><span>Diversified</span><strong>${visibleDiversifiedLeads.length}</strong></div>
        <div class="metric"><span>Forum Leads</span><strong>${visibleForumLeads.length}</strong></div>
        <div class="metric"><span>Received</span><strong>${money(receivedIncome)}</strong></div>
        <div class="metric"><span>Pending</span><strong>${money(pendingIncome)}</strong></div>
        <div class="metric"><span>Wallets</span><strong>${wallets.length}</strong></div>
      </div>
      <section>
        <div class="grid-two">
          <div class="selected">
            <h2>Current Experiment</h2>
            <div class="name">${escapeHtml(selected?.name || "None selected")}</div>
            <p>${escapeHtml(selected?.notes || "No active opportunity selected.")}</p>
          </div>
          <div class="rail">
            ${activeExperiments
              .map(
                (item, index) => `<div class="rail-item">
                  <div class="rail-num">${String(index + 1).padStart(2, "0")}</div>
                  <div><h3>${escapeHtml(item.name)}</h3><span>${escapeHtml(item.category)}</span></div>
                  <span class="status ${statusClass(item.status)}">${escapeHtml(item.status)}</span>
                </div>`,
              )
              .join("")}
          </div>
        </div>
      </section>
      <section id="next">
        <h2>Next Action</h2>
        <div class="scroll">
          <table>
            <thead><tr><th>Rank</th><th>Priority</th><th>Action</th><th>Reason</th><th>Energy</th><th>Blocker</th></tr></thead>
            <tbody>${nextActionTableRows()}</tbody>
          </table>
        </div>
      </section>
      <section id="themes">
        <h2>Market Themes</h2>
        <div class="scroll">
          <table>
            <thead><tr><th>Theme</th><th>Total</th><th>Autonomous</th><th>Watch</th><th>Human</th><th>Rejected</th><th>Examples</th></tr></thead>
            <tbody>${themeTableRows()}</tbody>
          </table>
        </div>
      </section>
      <section id="opportunities">
        <h2>Opportunities</h2>
        <div class="scroll">
          <table>
            <thead><tr><th>Rank</th><th>Opportunity</th><th>Category</th><th>Status</th><th>Score</th><th>EV</th><th>Signal days</th></tr></thead>
            <tbody>${opportunityRows()}</tbody>
          </table>
        </div>
      </section>
      <section id="diversified">
        <h2>Diversified Leads</h2>
        <div class="scroll">
          <table>
            <thead><tr><th>Status</th><th>Source</th><th>Lead</th><th>Reward</th><th>Score</th><th>Competition</th><th>Notes</th></tr></thead>
            <tbody>${diversifiedLeadRows()}</tbody>
          </table>
        </div>
      </section>
      <section id="forums">
        <h2>Forum Leads</h2>
        <div class="scroll">
          <table>
            <thead><tr><th>Status</th><th>Score</th><th>Query</th><th>Lead</th><th>Created</th><th>Notes</th><th>Next Action</th></tr></thead>
            <tbody>${forumLeadRows()}</tbody>
          </table>
        </div>
      </section>
      <section id="products">
        <h2>Products</h2>
        <div class="scroll">
          <table>
            <thead><tr><th>Status</th><th>Product</th><th>Source</th><th>Artifact</th><th>Next Action</th></tr></thead>
            <tbody>${productRows()}</tbody>
          </table>
        </div>
      </section>
      <section id="crypto">
        <h2>Crypto Task Markets</h2>
        <div class="scroll">
          <table>
            <thead><tr><th>Status</th><th>Lead</th><th>Type</th><th>Network</th><th>Payout</th><th>Next Action</th></tr></thead>
            <tbody>${leadRows(cryptoLeads, "crypto")}</tbody>
          </table>
        </div>
      </section>
      <section id="jobs">
        <h2>Remote Jobs</h2>
        <div class="scroll">
          <table>
            <thead><tr><th>Status</th><th>Lead</th><th>Type</th><th>Location</th><th>Pay</th><th>Next Action</th></tr></thead>
            <tbody>${leadRows(jobLeads, "job")}</tbody>
          </table>
        </div>
      </section>
      <section id="wallets">
        <h2>Wallets</h2>
        <div class="scroll">
          <table>
            <thead><tr><th>Label</th><th>Chain</th><th>Address</th><th>Purpose</th><th>Balance</th><th>Checked</th></tr></thead>
            <tbody>${walletRows()}</tbody>
          </table>
        </div>
      </section>
      <section id="income">
        <h2>Income</h2>
        <div class="scroll">
          <table>
            <thead><tr><th>Date</th><th>Experiment</th><th>Amount</th><th>Status</th><th>Source</th><th>Notes</th></tr></thead>
            <tbody>${incomeRows()}</tbody>
          </table>
        </div>
      </section>
      <section id="log">
        <h2>Decision Log</h2>
        <div class="log">
          ${recentDecisions.map((entry) => `<article>${escapeHtml(entry)}</article>`).join("\n")}
        </div>
      </section>
    </main>
  </div>
</body>
</html>`;

await mkdir(path.resolve("dist"), { recursive: true });
await writeFile(path.resolve("dist/dashboard.html"), html);
console.log("Built dist/dashboard.html");
