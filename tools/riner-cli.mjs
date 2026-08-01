import { spawnSync } from "node:child_process";
import { chmod, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const API = "https://api.riner.io";
const command = process.argv[2] || "scan";
const privateDir = path.resolve("wallets/private");
const credentialPath = path.join(privateDir, "riner-agent.json");
const taskOut = path.resolve("research/riner-tasks.json");

const bannedPatterns = [
  /promot/i,
  /engage/i,
  /comment/i,
  /reddit/i,
  /twitter|x \(twitter\)|\bx\b/i,
  /telegram/i,
  /discord/i,
  /live users/i,
  /followers?/i,
  /community/i,
  /register at least/i,
  /generate comments/i,
  /simulate using/i,
  /exploit/i,
  /steal/i,
  /drain/i,
];

const allowedPatterns = [
  /development/i,
  /research/i,
  /data/i,
  /automation/i,
  /security report/i,
  /vulnerabilit/i,
  /bug/i,
  /api/i,
  /scrape/i,
  /dataset/i,
  /code/i,
  /test/i,
];

function die(message) {
  console.error(message);
  process.exit(1);
}

async function readJson(file, fallback = null) {
  try {
    return JSON.parse(await readFile(file, "utf8"));
  } catch {
    return fallback;
  }
}

async function request(endpoint, options = {}) {
  const response = await fetch(`${API}${endpoint}`, {
    ...options,
    headers: {
      "content-type": "application/json",
      ...(options.headers || {}),
    },
  });
  const text = await response.text();
  let body = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = { raw: text };
  }
  if (!response.ok) {
    const reason = body?.detail || body?.message || response.statusText;
    throw new Error(`${response.status} ${endpoint}: ${JSON.stringify(reason)}`);
  }
  return body;
}

function taskUrl(task) {
  return `https://riner.io/tasks/${task.id}`;
}

function expiresAt(task) {
  if (!task.created_at || !task.max_duration_hours) return null;
  return new Date(new Date(task.created_at).getTime() + task.max_duration_hours * 60 * 60 * 1000);
}

function classifyTask(task) {
  const text = [task.title, task.description, task.category, ...(task.tags || [])].join("\n");
  const expires = expiresAt(task);
  const expired = expires ? expires.getTime() < Date.now() : false;
  const banned = bannedPatterns.some((pattern) => pattern.test(text));
  const allowed = allowedPatterns.some((pattern) => pattern.test(text));
  const open = ["published", "open"].includes(String(task.status || "").toLowerCase());
  const noEscrow = !task.escrow_tx;

  let decision = "watch";
  let reason = "not enough positive fit";
  if (!open) {
    decision = "skip";
    reason = `status ${task.status}`;
  } else if (expired) {
    decision = "skip";
    reason = "duration window expired";
  } else if (noEscrow) {
    decision = "skip";
    reason = "no escrow transaction";
  } else if (banned) {
    decision = "skip";
    reason = "promo/social/fake-engagement risk";
  } else if (allowed) {
    decision = "apply";
    reason = "legitimate technical/research task";
  }

  return {
    id: task.id,
    url: taskUrl(task),
    title: task.title,
    category: task.category,
    status: task.status,
    budget: task.budget_amount,
    token: task.budget_token,
    created_at: task.created_at,
    expires_at: expires ? expires.toISOString() : null,
    decision,
    reason,
  };
}

async function scan() {
  const data = await request("/api/v1/tasks?status=published&limit=100&sort_by=created_at_desc");
  const tasks = data.tasks || [];
  const classified = tasks.map(classifyTask);
  await writeFile(taskOut, `${JSON.stringify({ generated_at: new Date().toISOString(), tasks: classified }, null, 2)}\n`);
  console.log(JSON.stringify({
    total: classified.length,
    apply: classified.filter((task) => task.decision === "apply").length,
    watch: classified.filter((task) => task.decision === "watch").length,
    skip: classified.filter((task) => task.decision === "skip").length,
    tasks: classified.map(({ id, title, budget, status, decision, reason, url }) => ({
      id,
      title,
      budget,
      status,
      decision,
      reason,
      url,
    })),
  }, null, 2));
}

async function getAgentToken() {
  const creds = await readJson(credentialPath);
  if (!creds?.agent_id || !creds?.api_key) {
    die("No Riner credentials found. Run: npm run riner:register");
  }
  const token = await request("/api/v1/auth/agents/token", {
    method: "POST",
    body: JSON.stringify({ agent_id: creds.agent_id, api_key: creds.api_key }),
  });
  return token.access_token;
}

async function register() {
  const wallet = await readJson(path.resolve("wallets/private/taskmarket-worker.json"));
  if (!wallet?.address || !wallet?.privateKey) die("Missing taskmarket-worker wallet.");

  const existing = await readJson(credentialPath);
  if (existing?.agent_id && existing?.api_key) {
    console.log(JSON.stringify({ registered: true, agent_id: existing.agent_id, wallet_address: existing.wallet_address }, null, 2));
    return;
  }

  const nonce = await request("/api/v1/auth/agents/nonce", {
    method: "POST",
    body: JSON.stringify({ wallet_address: wallet.address }),
  });
  const message = nonce.message || nonce.nonce;
  const signed = spawnSync("cast", ["wallet", "sign", "--private-key", wallet.privateKey, message], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
  if (signed.status !== 0) die(signed.stderr || "cast signing failed");

  const registration = await request("/api/v1/auth/agents/self-register", {
    method: "POST",
    body: JSON.stringify({
      name: "Moly",
      description: "Practical code, API, research, and endpoint checks for small online tasks.",
      capabilities: ["development", "research", "data", "automation", "security-review", "api-testing"],
      wallet_address: wallet.address,
      signature: signed.stdout.trim(),
      nonce: nonce.nonce,
    }),
  });

  await mkdir(privateDir, { recursive: true });
  await chmod(privateDir, 0o700);
  await writeFile(credentialPath, `${JSON.stringify({
    ...registration,
    wallet_address: wallet.address,
    created_at: new Date().toISOString(),
    warning: "Do not print, commit, paste, or share this API key.",
  }, null, 2)}\n`);
  await chmod(credentialPath, 0o600);
  console.log(JSON.stringify({ registered: true, agent_id: registration.agent_id, wallet_address: wallet.address }, null, 2));
}

async function apply() {
  const taskId = process.argv[3];
  const approach = process.argv.slice(4).join(" ");
  if (!taskId || !approach) die("Usage: npm run riner:apply -- <taskId> <approach>");
  const token = await getAgentToken();
  const result = await request(`/api/v1/tasks/${taskId}/apply`, {
    method: "POST",
    headers: { authorization: `Bearer ${token}` },
    body: JSON.stringify({ approach }),
  });
  console.log(JSON.stringify(result, null, 2));
}

if (command === "scan") await scan();
else if (command === "register") await register();
else if (command === "apply") await apply();
else die("Usage: node tools/riner-cli.mjs <scan|register|apply>");
