import { chmod, readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";

const [walletLabel] = process.argv.slice(2);
if (!walletLabel) {
  console.error("Usage: node tools/register-taskmarket-device.mjs <walletLabel>");
  process.exit(1);
}

const walletPath = path.resolve("wallets/private", `${walletLabel}.json`);
const wallet = JSON.parse(await readFile(walletPath, "utf8"));

const response = await fetch("https://api.taskmarket.dev/api/devices", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ walletAddress: wallet.address }),
});
const payload = await response.json();

const outDir = path.resolve("wallets/private/taskmarket-devices");
await mkdir(outDir, { recursive: true });
await chmod(outDir, 0o700);
const outPath = path.join(outDir, `${walletLabel}.json`);
await writeFile(outPath, `${JSON.stringify({
  wallet_label: walletLabel,
  wallet_address: wallet.address,
  registered_at: new Date().toISOString(),
  http_status: response.status,
  response: payload,
}, null, 2)}\n`);
await chmod(outPath, 0o600);

if (!response.ok) {
  console.error(`Taskmarket device registration failed: ${response.status}`);
  process.exit(1);
}

console.log(`Registered Taskmarket device for ${wallet.address}`);
