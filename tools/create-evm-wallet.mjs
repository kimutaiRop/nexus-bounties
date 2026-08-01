import { spawnSync } from "node:child_process";
import { chmod, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const label = process.argv[2];
const purpose = process.argv[3] || "crypto task-market worker";

if (!label || !/^[a-z0-9][a-z0-9-]{1,48}$/i.test(label)) {
  console.error("Usage: npm run wallet:create -- <label> [purpose]");
  console.error("Label must be 2-49 letters, numbers, or hyphens.");
  process.exit(1);
}

const privateDir = path.resolve("wallets/private");
const publicPath = path.resolve("wallets/public-wallets.json");
const secretPath = path.join(privateDir, `${label}.json`);

await mkdir(privateDir, { recursive: true });
await chmod(privateDir, 0o700);

let publicWallets = [];
try {
  publicWallets = JSON.parse(await readFile(publicPath, "utf8"));
} catch {
  publicWallets = [];
}

if (publicWallets.some((wallet) => wallet.label === label)) {
  console.error(`Wallet label already exists: ${label}`);
  process.exit(1);
}

const result = spawnSync("cast", ["wallet", "new"], { encoding: "utf8" });
const output = result.stdout || "";
const address = output.match(/Address:\s*(0x[a-fA-F0-9]{40})/)?.[1];
const privateKey = output.match(/Private key:\s*(0x[a-fA-F0-9]{64})/)?.[1];

if (!address || !privateKey) {
  console.error("Could not create an EVM wallet with cast.");
  process.exit(1);
}

const generatedAt = new Date().toISOString();
const secretRecord = {
  label,
  chain: "Base/EVM",
  address,
  privateKey,
  purpose,
  generated_at: generatedAt,
  warning: "Do not commit, print, paste, or share this private key. Never fund this wallet from user money.",
};

await writeFile(secretPath, JSON.stringify(secretRecord, null, 2));
await chmod(secretPath, 0o600);

publicWallets.push({
  label,
  chain: "Base/EVM",
  address,
  purpose,
  balance: "not checked",
  last_checked: generatedAt.slice(0, 10),
  secret_path: `wallets/private/${label}.json`,
});

await writeFile(publicPath, `${JSON.stringify(publicWallets, null, 2)}\n`);

console.log(`Created ${label}: ${address}`);
