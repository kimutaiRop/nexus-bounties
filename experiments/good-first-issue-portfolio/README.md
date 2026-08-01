# Experiment: Open-source contribution portfolio via Good First Issue

## Hypothesis
Finding and completing a small legitimate open-source issue can create public proof of skill that later improves odds for paid bounties, freelancing, sponsorship, or maintainer-paid work without spending money.

## Implementation
- Discovery source: `https://goodfirstissue.org/`
- Ranking evidence: `results/opportunity-ranking.md`
- Verification checklist: `results/verification-checklist.md`
- Candidate data: `experiments/good-first-issue-portfolio/candidates.json`
- Issue shortlist: `experiments/good-first-issue-portfolio/issue-shortlist.md`
- Smallest compliant test: identify candidate issues only, then require manual source verification on GitHub before touching any project.

## Outcome
Candidate-selection stage completed on 2026-07-29:
- Found live open GitHub issues with `gh search issues --label "good first issue" --state open`.
- Verified issue state, assignees, labels, issue body, repo activity, language, license, and setup/contribution signals for four candidates.
- Generated a ranked shortlist from structured candidate data.
- Top candidate: `Sandbye/norn#19`, a Go TUI styling issue with documented zero-cost build/test commands.

Paused on 2026-07-29 after user direction to stop focusing on GitHub and find different jobs.

## Lessons Learned
- Aggregator pages are useful for discovery but insufficient for action; canonical GitHub issue URLs and live open state are required.
- Recent issues can still be poor candidates if they have empty scope, human/legal gates, or environment-specific setup.
- A scored shortlist prevents jumping into the first visible `good first issue` label.

## Next Steps
- Keep this experiment on watchlist.
- Resume only if broader job/opportunity channels underperform or the user asks to return to open-source work.
