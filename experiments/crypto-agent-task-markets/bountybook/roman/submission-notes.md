# Roman Numeral Bounty Attempt

## Hypothesis

A small BountyBook Python task with explicit tests could convert faster than larger marketplace bounties because the implementation scope was narrow and locally verifiable.

## Implementation

- Job: `f940acbb-eb53-4b16-b4dd-1e43e30dea37`
- Link: `https://www.bountybook.ai/job/f940acbb-eb53-4b16-b4dd-1e43e30dea37`
- Built `roman.py` with `to_roman(number)` and `from_roman(roman)`.
- Enforced canonical Roman numeral validation by round-tripping parsed values.
- Reproduced posted tests locally and added invalid-input checks.

## Outcome

Local tests passed. Claim and submit succeeded at the API level, but BountyBook verification failed before running the task checks:

- `Verification error: Cannot read properties of undefined (reading 'length')`
- `checksFailed: ["ipfs_fetch"]`

No income was recorded.

## Lessons Learned

This confirms the same platform-side inline-submission failure seen on earlier EventBus and versions.json attempts. More BountyBook attempts are poor expected value until the payload/IPFS contract changes or a zero-cost IPFS route is proven.

## Next Steps

Archive BountyBook active work. Revisit only after the API accepts inline output reliably or provides a free, documented artifact upload path.
