import { spawnSync } from "node:child_process";
import { chmod, mkdir, readFile } from "node:fs/promises";
import path from "node:path";

const command = process.argv[2];
const workspaceHome = path.resolve(".taskmarket-home");
const bin = path.resolve("node_modules/.bin/taskmarket");

await mkdir(workspaceHome, { recursive: true });
await chmod(workspaceHome, 0o700);

function run(args, extraEnv = {}) {
  const result = spawnSync(bin, args, {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
    env: {
      ...process.env,
      ...extraEnv,
      HOME: workspaceHome,
      TASKMARKET_API_URL: "https://api.taskmarket.dev",
    },
  });

  if (result.stdout) process.stdout.write(result.stdout);
  if (result.stderr) process.stderr.write(result.stderr);
  if (result.error) {
    console.error(`taskmarket spawn failed: ${result.error.code || result.error.message}`);
  }
  if (result.status !== 0 && !result.stdout && !result.stderr && !result.error) {
    console.error(`taskmarket exited with status ${result.status}`);
  }
  process.exitCode = result.status ?? 1;
  return result;
}

if (command === "import-wallet") {
  const walletLabel = process.argv[3];
  if (!walletLabel) {
    console.error("Usage: node tools/taskmarket-cli.mjs import-wallet <walletLabel>");
    process.exit(1);
  }
  const wallet = JSON.parse(await readFile(path.resolve("wallets/private", `${walletLabel}.json`), "utf8"));
  run(["wallet", "import", "--yes"], { TASKMARKET_IMPORT_KEY: wallet.privateKey });
} else if (command === "submit") {
  const [taskId, ...filePaths] = process.argv.slice(3);
  if (!taskId || filePaths.length === 0) {
    console.error("Usage: node tools/taskmarket-cli.mjs submit <taskId> <filePath> [filePath...]");
    process.exit(1);
  }
  run(["task", "submit", taskId, ...filePaths.flatMap((filePath) => ["--file", filePath])]);
} else if (command === "get") {
  const taskId = process.argv[3];
  if (!taskId) {
    console.error("Usage: node tools/taskmarket-cli.mjs get <taskId>");
    process.exit(1);
  }
  run(["task", "get", taskId]);
} else if (command === "address") {
  run(["address"]);
} else if (command === "my-submissions") {
  run(["task", "my-submissions"]);
} else if (command === "legal") {
  run(["legal", "status"]);
} else {
  console.error("Usage: node tools/taskmarket-cli.mjs <import-wallet|submit|address|my-submissions|legal> ...");
  process.exit(1);
}
