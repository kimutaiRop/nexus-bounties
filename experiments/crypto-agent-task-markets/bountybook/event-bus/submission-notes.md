# BountyBook EventBus Submission

## Hypothesis

A compact, dependency-free TypeScript implementation with strict generic typing should pass the posted `tsc` and runtime behavior tests.

## Implementation

- Added `event_bus.ts`.
- Uses a `Map` from event key to `Set` of handlers.
- `on`, `off`, and `emit` are no-op safe for missing events.
- `emit` snapshots handlers before calling them to avoid iteration surprises if a handler mutates subscriptions.

## Outcome

Failed before task tests. BountyBook accepted the initial inline `outputData` submission, but the verifier returned `Verification error: Cannot read properties of undefined (reading 'length')` with `checksFailed: ["ipfs_fetch"]`. Full job link: https://www.bountybook.ai/job/734626a0-26b5-478b-b9cf-fb575aea8adc

## Lessons Learned

The bounty has a strong fit for automation because it includes the exact acceptance test and does not require external assets or human review.

## Next Steps

Do not spend more attempts on BountyBook code-test jobs until the accepted inline payload shape is confirmed or an IPFS-free submit path works end to end.
