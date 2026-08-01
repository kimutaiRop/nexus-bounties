import assert from "node:assert/strict";
import test from "node:test";
import { isActionable, isEligible, validateOpportunity } from "./catalog.mjs";

const valid = {
  id: "example",
  name: "Example",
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
  technical_difficulty: 2,
  legal_tos_risk: 1,
  time_to_first_signal_days: 3,
  notes: "Test fixture"
};

test("validateOpportunity accepts complete zero-cost opportunities", () => {
  assert.deepEqual(validateOpportunity(valid), []);
});

test("validateOpportunity rejects card and paid requirements", () => {
  const errors = validateOpportunity({ ...valid, cost_usd: 20, requires_card: true });
  assert.ok(errors.includes("startup cost is not zero"));
  assert.ok(errors.includes("requires a credit card"));
});

test("isEligible excludes disqualified entries", () => {
  assert.equal(isEligible(valid), true);
  assert.equal(isEligible({ ...valid, status: "disqualified" }), false);
});

test("isActionable excludes watchlist entries", () => {
  assert.equal(isActionable(valid), true);
  assert.equal(isActionable({ ...valid, status: "watchlist" }), false);
});
