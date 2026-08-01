import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { existsSync } from "node:fs";

const experimentDir = path.resolve("experiments/good-first-issue-portfolio");
const shortlistPath = path.join(experimentDir, "issue-shortlist.md");
const candidatesPath = path.join(experimentDir, "candidates.json");
const generatedAt = new Date().toISOString();

function candidateRows(candidates) {
  if (candidates.length === 0) {
    return "| candidate |  |  |  | $0 |  |  |  |  |  |";
  }

  return candidates
    .sort((a, b) => b.score - a.score)
    .map((candidate) =>
      [
        candidate.status,
        candidate.repository,
        `[${candidate.title}](${candidate.issue})`,
        candidate.language,
        candidate.setup_cost,
        candidate.maintainer_activity,
        candidate.expected_effort,
        candidate.risk,
        candidate.score,
        candidate.notes,
      ].join(" | "),
    )
    .map((row) => `| ${row} |`)
    .join("\n");
}

const candidates = existsSync(candidatesPath)
  ? JSON.parse(await readFile(candidatesPath, "utf8"))
  : [];

const template = `# Good First Issue Shortlist

Generated: ${generatedAt}

Use this file to record candidate issues before any contribution work begins. Only add public GitHub issues that are open, legitimate, and inside the repository's contribution rules.

| Status | Repository | Issue | Language | Setup Cost | Maintainer Activity | Expected Effort | Risk | Score | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- | ---: | --- |
${candidateRows(candidates)}

## Verification Rules
- Confirm the issue is still open on GitHub.
- Confirm the repository has a contribution guide or clear maintainer instructions.
- Confirm local setup requires no paid service, credit card, private account, or unavailable hardware.
- Confirm the issue is small enough for a focused pull request.
- Confirm there is no indication that maintainers reject outside contributions.
- Do not claim work, ask for payment, or imply affiliation.

## Current Pick
${candidates.length > 0 ? "Start with the highest-scored candidate only after re-checking that the issue is still open and unassigned." : "No verified candidates yet."}
`;

await mkdir(experimentDir, { recursive: true });
await writeFile(shortlistPath, template);
console.log(`Wrote ${shortlistPath}`);
