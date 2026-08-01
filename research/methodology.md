# Zero-Capital Online Income Methodology

## Constraints
- Spend $0.
- Require no credit card.
- Do not request user funds.
- Do not violate laws or terms.
- Do not create fake identities.
- Do not spam.
- Do not perform fraud or deception.
- Assume manual identity verification is possible only when required by a legitimate platform.
- Crypto payouts are allowed, including USDC/ETH/BTC or wallet-based settlement.
- Crypto requirements are not allowed when they require upfront purchase, staking, gas funded by the user, token holding, paid activation, or private-key disclosure.

## Ranking Model
Each opportunity is scored from the catalog fields:
- startup cost and card requirement
- expected earnings
- automation potential
- scalability
- technical difficulty
- time to first signal
- legal or terms risk
- payout friction, including wallet, KYC, sanctions, or minimum payout thresholds

The score is directional, not financial advice. It exists to force explicit tradeoffs and make iteration auditable.

## Experiment Record
Every experiment must include:
- hypothesis
- implementation
- outcome
- lessons learned
- next steps

When an experiment blocks on identity verification, publishing, or payout setup, keep the experiment open and start the next ranked opportunity.

## Status Values
- `active`: currently being worked.
- `candidate`: eligible and available for a future experiment.
- `watchlist`: potentially useful, but needs a future availability check.
- `blocked`: waiting on a human, platform review, or payout setup.
- `failed`: tested and not worth continuing now.
- `profitable`: produced confirmed income.
- `disqualified`: violates at least one current constraint or eligibility condition.
