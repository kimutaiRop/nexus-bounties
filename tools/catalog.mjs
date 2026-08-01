export const activeStatuses = new Set(["active", "candidate", "watchlist"]);

export function isEligible(item) {
  return item.cost_usd === 0 && item.requires_card === false && item.status !== "disqualified";
}

export function isActionable(item) {
  return isEligible(item) && (item.status === "active" || item.status === "candidate");
}

export function validateOpportunity(item) {
  const errors = [];
  const required = [
    "id",
    "name",
    "category",
    "source",
    "status",
    "last_checked",
    "cost_usd",
    "requires_card",
    "identity_verification",
    "expected_earnings_usd",
    "automation_potential",
    "scalability",
    "technical_difficulty",
    "legal_tos_risk",
    "time_to_first_signal_days",
    "notes",
  ];

  for (const field of required) {
    if (!(field in item)) {
      errors.push(`missing ${field}`);
    }
  }

  if (item.cost_usd !== 0) {
    errors.push("startup cost is not zero");
  }

  if (item.requires_card !== false) {
    errors.push("requires a credit card");
  }

  for (const field of ["automation_potential", "scalability", "technical_difficulty", "legal_tos_risk"]) {
    if (!Number.isInteger(item[field]) || item[field] < 0 || item[field] > 5) {
      errors.push(`${field} must be an integer from 0 to 5`);
    }
  }

  if (!Number.isInteger(item.time_to_first_signal_days) || item.time_to_first_signal_days < 0) {
    errors.push("time_to_first_signal_days must be a non-negative integer");
  }

  if (typeof item.last_checked === "string" && !/^\d{4}-\d{2}-\d{2}$/.test(item.last_checked)) {
    errors.push("last_checked must use YYYY-MM-DD");
  }

  return errors;
}
