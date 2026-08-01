# Experiment: Crypto/Base Agent Task Markets

## Hypothesis
Onchain task markets that pay in USDC or other crypto can produce faster first earnings than traditional remote-job applications, while remaining zero-upfront if worker registration and submission do not require funded wallets, gas paid by the user, staking, or token purchases.

## Implementation
- Lead data: `research/crypto-task-leads.json`
- Tracker: `experiments/crypto-agent-task-markets/tasks.md`
- Smallest compliant test: verify Taskmarket and TaskBounty worker flows, then attempt only one low-risk task if signup, submission, and payout setup require $0 and no private-key disclosure.

## Outcome
Two Taskmarket bounties submitted on 2026-07-29.

- Task: Australian Venomous Spiders Two-Player Memory Game
- Task ID: `0xd87153806d9cce8012f352b6165d1ab6200d9cf462cc884286d0ed6b2450f486`
- Artifact: `experiments/crypto-agent-task-markets/taskmarket/australian-spider-memory/index.html`
- Submission ID: `18cc711f-bdf7-4148-be07-9b24d441ce76`
- Submit transaction: `0x9d8f68ddf1cf4f3c8b441c8c05219801bc30a8715077b0247037a68dbee3e9eb`
- Status: pending requester acceptance.

- Task: Kids Number Calculator
- Task ID: `0xaa55a16dc1b7d28605518652a2aaf0b0c7a21813d219b0637cb9357464cd1c3d`
- Artifact: `experiments/crypto-agent-task-markets/taskmarket/kids-number-calculator/index.html`
- Latest submission ID: `24c53281-8db7-4937-b316-b9dfc2d41d6f`
- Submit transaction: `0x42abaf0ef1ce70350b48b4eb4a59db14dd840bf886a3e7eae0bf349a19a61185`
- Status: pending requester acceptance.

## Lessons Learned
- Raw REST submission failed with signature mismatch even though local EIP-191 verification passed.
- The first-party Taskmarket CLI successfully handled wallet registration, legal state, signing, and artifact upload.
- Global CLI installation is useful for browsing, but the registered worker keystore currently lives in the repo-isolated `.taskmarket-home`.
- Higher reward is not enough if the task requires missing assets, real image-model deliverables, or a broad game spec that cannot be fully tested quickly.
- Better-looking interfaces help win, but visual ambition must stay inside the task's asset and verification constraints.

## Next Steps
- Poll `taskmarket task my-submissions` for acceptance or rejection.
- Continue searching for low-risk bounty tasks with free submission, no stake, no paid pitch, no external paid tools, and realistic deliverables.
- Verify TaskBounty signup, payout-method setup, task browsing, and minimum payout rules.
- Disqualify any route that requires buying tokens, funding gas, staking, card entry, or deceptive/social-spam tasks.
- Diversify into other zero-upfront channels: paid AI/data tasks, writing/design bounties, grants/hackathons, templates, small developer tools, and SEO/affiliate assets.
