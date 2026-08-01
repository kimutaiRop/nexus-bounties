import assert from "node:assert/strict";
import test from "node:test";
import { markdownTable, rankedOpportunities, selectedOpportunity } from "./reporting.mjs";

const base = {
  category: "developer-tool",
  source: "https://example.com",
  status: "candidate",
  last_checked: "2026-07-29",
  cost_usd: 0,
  requires_card: false,
  identity_verification: "none",
  expected_earnings_usd: 10,
  automation_potential: 3,
  scalability: 3,
  technical_difficulty: 3,
  legal_tos_risk: 1,
  time_to_first_signal_days: 5,
  notes: "test"
};

test("rankedOpportunities excludes disqualified entries and orders by score", () => {
  const ranked = rankedOpportunities([
    { ...base, id: "low", name: "Low", automation_potential: 1, scalability: 1 },
    { ...base, id: "blocked", name: "Blocked", status: "disqualified", expected_earnings_usd: 1000 },
    { ...base, id: "high", name: "High", automation_potential: 5, scalability: 5 }
  ]);

  assert.deepEqual(ranked.map((item) => item.id), ["high", "low"]);
});

test("markdownTable includes freshness and source columns", () => {
  const table = markdownTable([{ ...base, id: "one", name: "One", score: 80 }]);

  assert.match(table, /Checked/);
  assert.match(table, /Source/);
  assert.match(table, /2026-07-29/);
});

test("selectedOpportunity skips watchlist items", () => {
  const selected = selectedOpportunity([
    { ...base, id: "watch", name: "Watch", status: "watchlist", automation_potential: 5, scalability: 5 },
    { ...base, id: "candidate", name: "Candidate", status: "candidate", automation_potential: 3, scalability: 3 }
  ]);

  assert.equal(selected.id, "candidate");
});
