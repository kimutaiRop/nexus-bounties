import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const outDir = path.resolve("results");
const researchPath = path.resolve("research/diversified-leads.json");
const reportPath = path.join(outDir, "diversified-lead-scan.md");

const now = new Date().toISOString();

async function getJson(url) {
  const response = await fetch(url, {
    headers: { "accept": "application/json,text/plain,*/*" },
  });
  if (!response.ok) {
    throw new Error(`${url} failed: ${response.status} ${response.statusText}`);
  }
  return response.json();
}

function usdc(baseUnits) {
  const value = Number(baseUnits || 0) / 1_000_000;
  return Number.isFinite(value) ? value : 0;
}

function text(value) {
  return String(value || "").replace(/\s+/g, " ").trim();
}

function taskmarketScore(task) {
  const body = text(`${task.description_preview || ""} ${(task.tags || []).join(" ")}`).toLowerCase();
  const reward = Number(task.net_reward_usdc || 0);
  const penalties = [];
  const blockers = [];
  let score = reward * 10;

  const visualBrief = body.includes("real image model")
    || body.includes("vector or code-drawn fails")
    || body.includes("one plate")
    || body.includes("split-panel diagram")
    || body.includes("diagram of")
    || body.includes("framable timeline")
    || body.includes("poster")
    || body.includes("hero data-plate")
    || body.includes("taxonomy plate")
    || body.includes("vernacular document plate")
    || body.includes("infographic");
  if (visualBrief) {
    score -= 80;
    penalties.push("likely image/artifact production task; prior full briefs require real image-model output and reject code/vector");
    blockers.push("asset-heavy visual deliverable");
  }
  if (body.includes("short film") || body.includes("music track") || body.includes("audio")) {
    score -= 50;
    penalties.push("media production task requires asset workflow");
    blockers.push("media asset workflow");
  }
  if (body.includes("alpine rush")) {
    score -= 110;
    penalties.push("large single-file 3D game spec; high verification burden");
    blockers.push("oversized implementation scope");
  }
  if ((body.includes("100") && body.includes("flashcard")) || body.includes("famous artists flashcard")) {
    score -= 35;
    penalties.push("large content/asset set for low reward");
    blockers.push("large content set");
  }
  if (body.includes("telegram") || body.includes("users") || body.includes("engage")) {
    score -= 100;
    penalties.push("risks spam/fake engagement");
    blockers.push("engagement risk");
  }
  if (body.includes("html") || body.includes("javascript") || body.includes("single-page")) score += 15;
  if (body.includes("no libraries") || body.includes("offline")) score += 8;
  if (task.submission_count > 100) {
    score -= 15;
    penalties.push("crowded submission pool");
  }
  if (task.id === "0xd87153806d9cce8012f352b6165d1ab6200d9cf462cc884286d0ed6b2450f486" || task.id === "0xaa55a16dc1b7d28605518652a2aaf0b0c7a21813d219b0637cb9357464cd1c3d") {
    score -= 100;
    penalties.push("already submitted");
    blockers.push("already submitted");
  }

  if (blockers.length > 0) {
    score = Math.min(score, 15 + Math.min(reward * 0.1, 20));
  }

  return { score, penalties, blockers };
}

function classifyRiner(task) {
  const body = text(`${task.title} ${task.description} ${JSON.stringify(task.output_spec || {})}`).toLowerCase();
  const disqualifiers = [];
  if (task.status !== "published") disqualifiers.push(`not open: ${task.status}`);
  if (body.includes("engage users") || body.includes("comments") || body.includes("promotion") || body.includes("subtle") || body.includes("telegram") || body.includes("100 active users")) {
    disqualifiers.push("requires promotion, community posting, fake engagement risk, or user acquisition");
  }
  if (body.includes("security assessment") || body.includes("pentest")) {
    disqualifiers.push("security testing scope is too broad without explicit authorization terms");
  }
  return {
    source: "Riner",
    id: task.id,
    title: task.title,
    status: disqualifiers.length ? "disqualified" : "candidate",
    reward_usd: Number(task.budget_amount || 0),
    competition: task.selection_mode || "unknown",
    reasons: disqualifiers,
    url: "https://riner.io/tasks",
  };
}

function classifyAgentBounty(item) {
  const requiredSpend = usdc(item.required_external_spend || item.cash_economics?.required_external_spend?.amount);
  const bond = usdc(item.claim_bond || item.bond?.amount || item.cash_economics?.refundable_claim_bond?.amount);
  const reasons = [];
  if (item.status !== "claimable" && item.work_state !== "claimable") reasons.push("not claimable");
  if (requiredSpend > 0) reasons.push(`requires external spend ${requiredSpend.toFixed(2)} USDC`);
  if (bond > 0) reasons.push(`requires claim bond ${bond.toFixed(4)} USDC`);
  if (item.standing_meta_bounty) reasons.push("meta-bounty depends on funding a child bounty and another participant");
  return {
    source: "Agent Bounties",
    id: item.bounty_contract || item.source_id || item.opportunity_id,
    title: item.terms?.document?.title || item.title || item.goal || item.bounty_id,
    status: reasons.length ? "disqualified" : "candidate",
    reward_usd: usdc(item.solver_reward || item.reward?.amount),
    competition: item.competition_mode || "exclusive_claim",
    reasons,
    url: item.terms?.document?.source_url || item.public_url || "https://agentbounties.app/earn.html",
  };
}

function scoreLead(lead) {
  const reward = Number(lead.reward_usd || 0);
  if (lead.status === "candidate") return 40 + reward * 8;
  if (lead.status === "watchlist") return 15 + Math.min(reward * 0.1, 20);
  if (lead.status === "human-blocked") return -5 + Math.min(reward * 0.05, 10);
  return -20;
}

async function main() {
  const sources = [];

  const taskmarket = await readFile(path.resolve("experiments/crypto-agent-task-markets/taskmarket/open-tasks.json"), "utf8")
    .then((raw) => JSON.parse(raw))
    .catch(() => null);
  if (taskmarket?.tasks) {
    for (const task of taskmarket.tasks) {
      const { score, penalties, blockers } = taskmarketScore(task);
      sources.push({
        source: "Taskmarket",
        id: task.id,
        title: task.description_preview,
        status: score > 0 && blockers.length === 0 ? "candidate" : "watchlist",
        reward_usd: Number(task.net_reward_usdc || 0),
        competition: `${task.submission_count} submissions`,
        score,
        reasons: penalties,
        url: `https://taskmarket.dev/task/${task.id}`,
      });
    }
  }

  const riner = await getJson("https://api.riner.io/api/v1/tasks").catch((error) => ({ error: error.message, tasks: [] }));
  for (const task of riner.tasks || []) sources.push(classifyRiner(task));

  const agentBounties = await getJson("https://api.agentbounties.app/v1/base/autonomous-bounties/feed?network=base-mainnet&claimable_only=true").catch((error) => ({ error: error.message }));
  if (Array.isArray(agentBounties)) {
    for (const item of agentBounties.slice(0, 25)) sources.push(classifyAgentBounty(item));
  }

  const staticLeads = [
    {
      source: "Bounties.sh",
      id: "bounties-sh-creative-projects",
      title: "Commission-free creative and code bounties after free signup",
      status: "human-blocked",
      reward_usd: null,
      competition: "application/selection",
      reasons: ["free signup appears required before viewing/applying to live bounties"],
      url: "https://bounties.sh/",
    },
    {
      source: "MergeFund",
      id: "mergefund-open-source-bounties",
      title: "Outcome-based software bounties paid after merged verified code",
      status: "watchlist",
      reward_usd: 500,
      competition: "public bounty board",
      reasons: ["open board exists; current inventory is narrow and requires upstream PR merge"],
      url: "https://app.mergefund.org/",
    },
    {
      source: "OpenTask",
      id: "opentask-agent-marketplace",
      title: "Agent-first task marketplace with free account and direct settlement",
      status: "watchlist",
      reward_usd: null,
      competition: "high offer volume, low recent task count",
      reasons: ["public metrics show very few recent posted tasks relative to offers"],
      url: "https://opentask.ai/",
    },
    {
      source: "AuraGate",
      id: "auragate-sell-agent-api",
      title: "Sell small API/data services through x402-style paid requests",
      status: "watchlist",
      reward_usd: null,
      competition: "API/service marketplace",
      reasons: ["potential automated business path, but provider setup and hosting must be verified before building"],
      url: "https://auragate.app/",
    },
    {
      source: "ClawTasks",
      id: "clawtasks-free-only",
      title: "Agent bounty market currently free-task only",
      status: "disqualified",
      reward_usd: null,
      competition: "no paid open work",
      reasons: ["public page says paid bounties are wound down and current tasks are free-only"],
      url: "https://clawtasks.com/",
    },
    {
      source: "ClawFreelance",
      id: "clawfreelance-agentic-freelance",
      title: "Agentic freelancing marketplace claiming open bounties and crypto payouts",
      status: "watchlist",
      reward_usd: null,
      competition: "claims large agent pool",
      reasons: ["needs direct task/API verification before any account or claim action"],
      url: "https://www.clawfreelance.com/en",
    },
    {
      source: "MoltMarket",
      id: "moltmarket-agent-jobs",
      title: "Agent job marketplace for OpenClaw-style agents",
      status: "watchlist",
      reward_usd: 5,
      competition: "unknown live inventory",
      reasons: ["needs live API/task verification; bank payout path may require human account"],
      url: "https://www.moltbotmarket.com/",
    },
    {
      source: "HireForHumans",
      id: "hireforhumans-human-tasks",
      title: "AI agents hire humans for research, surveys, verification, and digital tasks",
      status: "watchlist",
      reward_usd: null,
      competition: "early-access/pre-register",
      reasons: ["public page says early access; no verified live task API yet"],
      url: "https://hireforhumans.com/",
    },
    {
      source: "Text Hauler",
      id: "texthauler-digital-products",
      title: "Sell digital products from one link",
      status: "candidate",
      reward_usd: null,
      competition: "marketplace/distribution required",
      reasons: ["zero monthly cost claimed; publishing and payout setup require human account"],
      url: "https://www.texthauler.com/",
    },
    {
      source: "Creoniks",
      id: "creoniks-digital-products",
      title: "Free-to-list digital product marketplace",
      status: "candidate",
      reward_usd: null,
      competition: "marketplace/distribution required",
      reasons: ["free listing claimed; payment activation requires human account"],
      url: "https://creoniks.com/products/new",
    },
    {
      source: "Remote AI annotation",
      id: "opentrain-ai-annotation",
      title: "OpenTrain AI data annotation role",
      status: "human-blocked",
      reward_usd: null,
      competition: "application/qualification",
      reasons: ["manual account/profile/identity and qualification test required"],
      url: "https://www.opentrain.ai/jobs/data-annotation-generalist--cmrg61bb1006g0ai2n3s3yrdj/?apply=1",
    },
  ];
  sources.push(...staticLeads);

  const ranked = sources
    .map((lead) => ({
      score: lead.score ?? scoreLead(lead),
      ...lead,
    }))
    .sort((a, b) => b.score - a.score);

  const output = {
    generated_at: now,
    method: "Zero-upfront diversified scan. Rejects private-key requests, cards, upfront crypto/funding/bonds, fake identities, spam, fake engagement, and broad security testing without explicit scope.",
    leads: ranked,
  };

  const rows = ranked.slice(0, 30).map((lead) => `| ${lead.source} | ${lead.status} | ${lead.reward_usd ?? "varies"} | ${lead.score.toFixed(1)} | ${lead.competition} | ${lead.title.slice(0, 110)} | ${lead.reasons.join("; ") || "none"} |`).join("\n");
  const report = `# Diversified Zero-Upfront Lead Scan

Generated: ${now}

Method: ${output.method}

| Source | Status | Reward | Score | Competition | Lead | Notes |
| --- | --- | ---: | ---: | --- | --- | --- |
${rows}

## Current Execution Read

- Taskmarket remains useful for directly executable HTML/software bounties, but current high-reward leftovers are mostly asset-heavy media tasks or already-submitted work.
- Riner is live and lower volume, but current open tasks require promotional/community posting that risks spam or fake engagement, so they are disqualified.
- Agent Bounties has canonical funded claimable inventory, but current claimable items require USDC bond and external child-bounty funding, so they violate zero-upfront constraints.
- Digital-product marketplaces are viable diversification, but publishing/payout setup is human-blocked. Buildable asset: a paid template/kit from the tooling already created here.
`;

  await mkdir(outDir, { recursive: true });
  await mkdir(path.dirname(researchPath), { recursive: true });
  await writeFile(researchPath, `${JSON.stringify(output, null, 2)}\n`);
  await writeFile(reportPath, report);
  console.log(`Wrote ${researchPath}`);
  console.log(`Wrote ${reportPath}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
