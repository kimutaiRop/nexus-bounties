# Experiment: Free-hosted developer tool or CLI utility

## Hypothesis
Free-hosted developer tool or CLI utility is the best immediate zero-capital experiment because it has the highest weighted score across cost, automation, expected earnings, scalability, technical difficulty, compliance risk, and time to first signal.

## Implementation
- Source catalog: `research/opportunity-catalog.json`
- Ranking tool: `tools/rank-opportunities.mjs`
- Catalog validation: `tools/validate-catalog.mjs`
- Candidate verification checklist: `tools/verification-checklist.mjs`
- Shared catalog rules: `tools/catalog.mjs`
- Scoring module: `tools/scoring.mjs`
- Test coverage: `tools/catalog.test.mjs` and `tools/scoring.test.mjs`
- First artifact: local CLI that ranks zero-capital opportunities and writes an auditable report.

## Outcome
Initial build completed. The CLI generated `results/opportunity-ranking.md` and selected this experiment with score 82.

Second iteration completed on 2026-07-29:
- Expanded the catalog from 7 to 13 opportunities.
- Added `last_checked` freshness metadata.
- Added explicit `watchlist` and `disqualified` handling.
- Added catalog validation and tests.
- Added candidate verification checklist generation.
- Verified `npm run validate`, `npm test`, and `npm run rank`.

Third iteration completed on 2026-07-29:
- Added static report generation with `npm run build`.
- Generated `dist/index.html` and `dist/opportunity-catalog.json`.
- Shared ranking logic through `tools/reporting.mjs`.
- Reached the first packaging checkpoint for this experiment.

## Lessons Learned
- A reusable opportunity radar is a better first asset than a one-off application to a single contest because it compounds across future experiments.
- Current catalog quality is the bottleneck; the next improvement should automate compliant source discovery without scraping prohibited pages.
- Hackathon search results can conflict on fees; preserve the ambiguity in notes and require direct rules verification before committing effort.
- U.S.-only opportunities should be disqualified for this environment unless the user later confirms eligibility.

## Next Steps
- Convert the CLI into a shareable public repo or static report once the catalog has enough verified sources.
- Continue improving public distribution after the next active experiment produces issue-selection data.
