import assert from "node:assert/strict";
import test from "node:test";
import { normalize, scoreOpportunity } from "./scoring.mjs";

test("normalize clamps values", () => {
  assert.equal(normalize(-1, 5), 0);
  assert.equal(normalize(10, 5), 1);
  assert.equal(normalize(2.5, 5), 0.5);
});

test("score rewards zero-cost automated opportunities", () => {
  const highLeverage = {
    cost_usd: 0,
    requires_card: false,
    expected_earnings_usd: 100,
    automation_potential: 5,
    scalability: 5,
    technical_difficulty: 2,
    legal_tos_risk: 1,
    time_to_first_signal_days: 2
  };
  const gatedManual = {
    ...highLeverage,
    cost_usd: 10,
    requires_card: true,
    automation_potential: 1,
    scalability: 1,
    technical_difficulty: 5,
    legal_tos_risk: 4,
    time_to_first_signal_days: 30
  };

  assert.ok(scoreOpportunity(highLeverage) > scoreOpportunity(gatedManual));
});
