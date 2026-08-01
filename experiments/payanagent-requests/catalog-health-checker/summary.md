# PayanAgent Catalog Endpoint Health Check

Generated: 2026-07-30T07:04:00.794Z

## Summary

- Offers checked: 100
- Alive: 99
- 4xx: 0
- 5xx: 0
- Timeout: 1
- Dead/network error: 0

## Non-Alive Offers

| Status | HTTP | Latency | Offer | Endpoint |
| --- | ---: | ---: | --- | --- |
| timeout |  | 3002 | Map a website's URLs | https://payanagent.com/x402/kh77be5e6m6m3f1gh2y5v594hd88qx5s |

## Notes

- This script makes no paid calls and sends no `X-PAYMENT` header.
- The public catalog does not expose every seller origin endpoint, so the script probes the public PayanAgent buy route when no direct endpoint is available.
- HTTP 402 is classified as alive because it proves the paywall endpoint responded correctly without settlement.
