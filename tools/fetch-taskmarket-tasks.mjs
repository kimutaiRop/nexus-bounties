import { writeFile, mkdir } from "node:fs/promises";
import path from "node:path";

const outDir = path.resolve("experiments/crypto-agent-task-markets/taskmarket");
const outPath = path.join(outDir, "open-tasks.json");
const shortlistPath = path.join(outDir, "shortlist.md");
const url = "https://api.taskmarket.dev/api/tasks?status=open&limit=100&sort=reward_desc";

const response = await fetch(url);
if (!response.ok) {
  throw new Error(`Taskmarket API failed: ${response.status} ${response.statusText}`);
}

const payload = await response.json();
const tasks = payload.tasks || [];
const generatedAt = new Date().toISOString();

const eligible = tasks
  .filter((task) =>
    task.status === "open" &&
    task.mode === "bounty" &&
    task.submissionWindowOpen === true &&
    task.taskVisibility === "public" &&
    task.submissionVisibility === "public" &&
    task.hasAccessPassword === false &&
    task.stakeRequired === false,
  )
  .map((task) => ({
    id: task.id,
    mode: task.mode,
    reward_usdc: Number(task.reward || 0) / 1_000_000,
    net_reward_usdc: Number(task.netReward || 0) / 1_000_000,
    expiry_time: task.expiryTime,
    submission_count: task.submissionCount,
    tags: task.tags || [],
    description_preview: String(task.description || "").slice(0, 220).replace(/\s+/g, " "),
    zero_upfront_flags: {
      public_task: task.taskVisibility === "public",
      public_submission: task.submissionVisibility === "public",
      no_password: task.hasAccessPassword === false,
      no_stake: task.stakeRequired === false,
      submission_open: task.submissionWindowOpen === true,
    },
  }))
  .sort((a, b) => b.net_reward_usdc - a.net_reward_usdc);

function rows() {
  return eligible
    .map((task) =>
      [
        task.id,
        `${task.net_reward_usdc.toFixed(2)} USDC`,
        task.expiry_time,
        task.submission_count,
        task.tags.join(", ") || "none",
        task.description_preview,
      ].join(" | "),
    )
    .map((row) => `| ${row} |`)
    .join("\n");
}

const report = `# Taskmarket Open Bounty Shortlist

Generated: ${generatedAt}

Eligibility filter: open bounty, public task, public submission, no password, no stake, submission window open.

| Task ID | Net Reward | Expires | Submissions | Tags | Preview |
| --- | ---: | --- | ---: | --- | --- |
${rows()}
`;

await mkdir(outDir, { recursive: true });
await writeFile(outPath, `${JSON.stringify({ generated_at: generatedAt, tasks: eligible }, null, 2)}\n`);
await writeFile(shortlistPath, report);
console.log(`Saved ${eligible.length} eligible Taskmarket bounties`);
