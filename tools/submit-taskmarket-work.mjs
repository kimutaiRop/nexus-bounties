import { spawnSync } from "node:child_process";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";

const [taskId, artifactPath, walletLabel] = process.argv.slice(2);
const messageFormat = process.env.TASKMARKET_MESSAGE_FORMAT || "with-0x";

if (!taskId || !artifactPath || !walletLabel) {
  console.error("Usage: npm run taskmarket:submit -- <taskId> <artifactPath> <walletLabel>");
  process.exit(1);
}

const walletPath = path.resolve("wallets/private", `${walletLabel}.json`);
const wallet = JSON.parse(await readFile(walletPath, "utf8"));
const fileBuffer = await readFile(path.resolve(artifactPath));
const taskIdForMessage = messageFormat === "without-0x" ? taskId.replace(/^0x/i, "") : taskId;
const message = `taskmarket:submit:${taskIdForMessage}`;

const sign = spawnSync("cast", ["wallet", "sign", "--private-key", wallet.privateKey, message], {
  encoding: "utf8",
});

const signature = (sign.stdout || "").match(/0x[a-fA-F0-9]{130}/)?.[0];
if (!signature) {
  console.error("Could not sign Taskmarket submission message.");
  process.exit(1);
}

function paritySignature(sig) {
  const v = sig.slice(-2).toLowerCase();
  if (v === "1b") return `${sig.slice(0, -2)}00`;
  if (v === "1c") return `${sig.slice(0, -2)}01`;
  return sig;
}

function requestBody(sig) {
  return {
    taskId,
    workerAddress: wallet.address,
    artifacts: [
      {
        fileName: path.basename(artifactPath),
        mimeType: "text/html",
        role: "final",
        file: fileBuffer.toString("base64"),
      },
    ],
    signature: sig,
  };
}

async function submit(sig, signatureFormat) {
  const response = await fetch(`https://api.taskmarket.dev/api/tasks/${taskId}/submissions`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(requestBody(sig)),
  });
  const text = await response.text();
  let payload;
  try {
    payload = JSON.parse(text);
  } catch {
    payload = { raw: text };
  }
  return { response, payload, signatureFormat };
}

let result = await submit(signature, "eip191-v27");
if (
  result.response.status === 401 &&
  result.payload?.message === "Signature does not match worker address" &&
  paritySignature(signature) !== signature
) {
  result = await submit(paritySignature(signature), "eip191-v-parity");
}

const outDir = path.resolve("experiments/crypto-agent-task-markets/taskmarket/submissions");
await mkdir(outDir, { recursive: true });
const outPath = path.join(outDir, `${taskId}.json`);
await writeFile(outPath, `${JSON.stringify({
  submitted_at: new Date().toISOString(),
  task_id: taskId,
  artifact: artifactPath,
  wallet_label: walletLabel,
  worker_address: wallet.address,
  message_format: messageFormat,
  signature_format: result.signatureFormat,
  http_status: result.response.status,
  response: result.payload,
}, null, 2)}\n`);

if (!result.response.ok) {
  console.error(`Taskmarket submission failed: ${result.response.status}`);
  console.error(`Wrote ${outPath}`);
  process.exit(1);
}

console.log(`Submitted ${taskId}`);
console.log(`Wrote ${outPath}`);
