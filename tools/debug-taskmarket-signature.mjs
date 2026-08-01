import { spawnSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import path from "node:path";

const [taskId, walletLabel] = process.argv.slice(2);
if (!taskId || !walletLabel) {
  console.error("Usage: node tools/debug-taskmarket-signature.mjs <taskId> <walletLabel>");
  process.exit(1);
}

const wallet = JSON.parse(await readFile(path.resolve("wallets/private", `${walletLabel}.json`), "utf8"));
const message = `taskmarket:submit:${taskId}`;
const sign = spawnSync("cast", ["wallet", "sign", "--private-key", wallet.privateKey, message], {
  encoding: "utf8",
});
const signature = (sign.stdout || "").match(/0x[a-fA-F0-9]{130}/)?.[0];

if (!signature) {
  console.error("no signature");
  process.exit(1);
}

const verify = spawnSync("cast", ["wallet", "verify", "--address", wallet.address, message, signature], {
  encoding: "utf8",
});

console.log(JSON.stringify({
  address: wallet.address,
  message,
  signature_length: signature.length,
  signature_v: signature.slice(-2),
  cast_verify_stdout: verify.stdout.trim(),
  cast_verify_stderr: verify.stderr.trim(),
  cast_verify_status: verify.status,
}, null, 2));
