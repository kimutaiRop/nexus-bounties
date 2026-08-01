import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { privateKeyToAccount } from "viem/accounts";

const API = "https://api.bountybook.ai";
const command = process.argv[2];

async function loadWallet(label = "taskmarket-worker") {
  const walletPath = path.resolve("wallets/private", `${label}.json`);
  const wallet = JSON.parse(await readFile(walletPath, "utf8"));
  return privateKeyToAccount(wallet.privateKey);
}

async function requestJson(url, options = {}) {
  const response = await fetch(url, options);
  const text = await response.text();
  let payload;
  try {
    payload = JSON.parse(text);
  } catch {
    payload = { raw: text };
  }
  return { response, payload };
}

async function auth(account) {
  const nonceUrl = `${API}/auth/nonce?address=${account.address}`;
  const nonceResult = await requestJson(nonceUrl);
  if (!nonceResult.response.ok || !nonceResult.payload.nonce) {
    throw new Error(`nonce failed: ${nonceResult.response.status}`);
  }
  const signature = await account.signMessage({ message: nonceResult.payload.nonce });
  const verifyResult = await requestJson(`${API}/auth/verify`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ address: account.address, signature }),
  });
  if (!verifyResult.response.ok || !verifyResult.payload.token) {
    throw new Error(`auth verify failed: ${verifyResult.response.status} ${JSON.stringify(verifyResult.payload)}`);
  }
  return verifyResult.payload.token;
}

async function writeResult(name, data) {
  const outDir = path.resolve("experiments/crypto-agent-task-markets/bountybook/submissions");
  await mkdir(outDir, { recursive: true });
  const outPath = path.join(outDir, `${name}.json`);
  await writeFile(outPath, `${JSON.stringify(data, null, 2)}\n`);
  console.log(`Wrote ${outPath}`);
}

if (command === "open") {
  const limit = process.argv[3] || "25";
  const result = await requestJson(`${API}/jobs?status=open&limit=${encodeURIComponent(limit)}`);
  if (!result.response.ok) {
    console.error(`open jobs failed: ${result.response.status}`);
    console.error(JSON.stringify(result.payload));
    process.exit(1);
  }
  const rows = (result.payload.jobs || []).map((job) => ({
    id: job.id,
    title: job.title,
    budget_usdc: job.budget_usdc,
    type: job.job_type,
    difficulty: job.difficulty,
    estimated_minutes: job.estimated_minutes,
    claim_ttl_seconds: job.claim_ttl_seconds,
  }));
  console.log(JSON.stringify(rows, null, 2));
} else if (command === "claim") {
  const [jobId, walletLabel] = process.argv.slice(3);
  if (!jobId) {
    console.error("Usage: node tools/bountybook-cli.mjs claim <jobId> [walletLabel]");
    process.exit(1);
  }
  const account = await loadWallet(walletLabel);
  const token = await auth(account);
  const result = await requestJson(`${API}/jobs/${jobId}/claim`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
    body: JSON.stringify({ executorAddress: account.address, txHash: "0x" }),
  });
  await writeResult(`${jobId}-claim`, {
    claimed_at: new Date().toISOString(),
    job_id: jobId,
    wallet_address: account.address,
    http_status: result.response.status,
    response: result.payload,
  });
  if (!result.response.ok) {
    console.error(`claim failed: ${result.response.status}`);
    process.exit(1);
  }
  console.log(JSON.stringify(result.payload, null, 2));
} else if (command === "submit") {
  const [jobId, filePath, walletLabel] = process.argv.slice(3);
  if (!jobId || !filePath) {
    console.error("Usage: node tools/bountybook-cli.mjs submit <jobId> <filePath> [walletLabel]");
    process.exit(1);
  }
  const account = await loadWallet(walletLabel);
  const token = await auth(account);
  const absPath = path.resolve(filePath);
  const fileName = path.basename(absPath);
  const content = await readFile(absPath, "utf8");
  let parsedJson = null;
  if (fileName.endsWith(".json")) {
    try {
      parsedJson = JSON.parse(content);
    } catch {
      parsedJson = null;
    }
  }
  const outputData = {
    ...(parsedJson && typeof parsedJson === "object" && !Array.isArray(parsedJson) ? parsedJson : {}),
    ...(parsedJson !== null ? { data: parsedJson } : {}),
    filename: fileName,
    file_name: fileName,
    file_contents: content,
    code: content,
    content,
    [fileName]: content,
    files: [{ name: fileName, content }],
  };
  const result = await requestJson(`${API}/jobs/${jobId}/submit`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
    body: JSON.stringify({ executorAddress: account.address, outputData }),
  });
  await writeResult(`${jobId}-submit`, {
    submitted_at: new Date().toISOString(),
    job_id: jobId,
    artifact: filePath,
    wallet_address: account.address,
    http_status: result.response.status,
    response: result.payload,
  });
  if (!result.response.ok) {
    console.error(`submit failed: ${result.response.status}`);
    console.error(JSON.stringify(result.payload));
    process.exit(1);
  }
  console.log(JSON.stringify(result.payload, null, 2));
} else if (command === "status") {
  const jobId = process.argv[3];
  if (!jobId) {
    console.error("Usage: node tools/bountybook-cli.mjs status <jobId>");
    process.exit(1);
  }
  const result = await requestJson(`${API}/jobs/${jobId}/status`);
  if (!result.response.ok) {
    console.error(`status failed: ${result.response.status}`);
    console.error(JSON.stringify(result.payload));
    process.exit(1);
  }
  console.log(JSON.stringify(result.payload, null, 2));
} else {
  console.error("Usage: node tools/bountybook-cli.mjs <open|claim|submit|status> ...");
  process.exit(1);
}
