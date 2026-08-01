import { scoreOpportunity } from "./scoring.mjs";
import { isActionable, isEligible } from "./catalog.mjs";

export function rankedOpportunities(catalog) {
  return catalog
    .filter(isEligible)
    .map((item) => ({ ...item, score: scoreOpportunity(item) }))
    .sort((a, b) => b.score - a.score);
}

export function selectedOpportunity(catalog) {
  return rankedOpportunities(catalog).find(isActionable);
}

export function markdownTable(items) {
  const rows = items.map((item, index) =>
    [
      index + 1,
      item.name,
      item.category,
      item.status,
      item.last_checked,
      item.score,
      `$${item.cost_usd}`,
      item.requires_card ? "yes" : "no",
      `$${item.expected_earnings_usd}`,
      item.automation_potential,
      item.scalability,
      item.technical_difficulty,
      item.time_to_first_signal_days,
      item.source,
    ].join(" | "),
  );

  return [
    "| Rank | Opportunity | Category | Status | Checked | Score | Cost | Card | EV | Automation | Scale | Difficulty | Signal days | Source |",
    "| ---: | --- | --- | --- | --- | ---: | ---: | --- | ---: | ---: | ---: | ---: | ---: | --- |",
    ...rows.map((row) => `| ${row} |`),
  ].join("\n");
}
