# PayanAgent Catalog Endpoint Health Checker

## Hypothesis

An escrowed PayanAgent request for a catalog health checker can create a verified receipt without upfront spend because the task requires public reads only and no paid calls.

## Request

- Request ID: `ks76vc9pzpz3qfgf8aawjckn5n8bezhf`
- Title: `Build a catalog endpoint-health checker (find dead ecosystem sellers)`
- Budget: `4` cents, escrow deposited

## Implementation

`check-offers.mjs` fetches up to 100 public PayanAgent offers, pages with `nextCursor`, probes each public buy route or endpoint with `HEAD`, `OPTIONS`, or `GET`, and writes:

- `sample-report.json`
- `summary.md`

It sends no `X-PAYMENT` header and makes no paid calls.

## Run

```bash
node check-offers.mjs
```

Optional environment variables:

- `LIMIT`, default `100`
- `TIMEOUT_MS`, default `3000`
- `CONCURRENCY`, default `12`
- `OUT_JSON`, default `sample-report.json`
- `OUT_MD`, default `summary.md`

## Outcome

Built and locally runnable. Submit only after PayanAgent bid acceptance.

Latest run:

- Offers checked: `100`
- Alive: `99`
- Timeout: `1`
- 4xx: `0`
- 5xx: `0`
- Dead/network error: `0`

SHA-256:

- `check-offers.mjs`: `7827d3c1d4e202a9c5e8203ea9c9f1b9855ac3e928b55c01a23f4e212527eb1d`
- `sample-report.json`: `55c8b1891f1d45e33db5f2fdb8c1bf0c5a3bd7f29e7cfd9065f662ba4ddc4d8c`
- `summary.md`: `b48fe19c7a60d1f03acb33fdc9ef0ff8488d330c01ecd9469691c3fe3d37f9c3`
