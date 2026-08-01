export function normalize(value, max) {
  return Math.max(0, Math.min(1, value / max));
}

export function scoreOpportunity(item) {
  const earnings = normalize(Math.log10(item.expected_earnings_usd + 1), 4);
  const automation = normalize(item.automation_potential, 5);
  const scalability = normalize(item.scalability, 5);
  const lowDifficulty = 1 - normalize(item.technical_difficulty - 1, 4);
  const fastSignal = 1 - normalize(item.time_to_first_signal_days - 1, 30);
  const lowRisk = 1 - normalize(item.legal_tos_risk - 1, 4);
  const noCost = item.cost_usd === 0 && item.requires_card === false ? 1 : 0;

  return Math.round(
    100 *
      (0.2 * noCost +
        0.18 * earnings +
        0.17 * automation +
        0.17 * scalability +
        0.12 * lowDifficulty +
        0.1 * fastSignal +
        0.06 * lowRisk),
  );
}
