# Income Diversification Map
_Updated: 2026-07-31_

## What's running now

| Asset | Status | Earns |
|---|---|---|
| gas.host.velinexlabs.com | LIVE | BTC via A-Ads (impressions) |
| ChangeNOW widget (link_id: 84ce7268103a6c) | LIVE on index | 0.4% per completed swap |
| Taskmarket submissions | ~$89 pending | crypto on acceptance |

---

## Immediate actions (no new accounts needed)

### 1. ChangeNOW widget — also add to chain pages
The widget is only on the main index right now. Add it to each chain page too.
Each page is a separate entry point from search — person lands on "Polygon gas fees",
sees the swap widget, does a swap = 0.4% earned. Takes 10 minutes.

### 2. Crypto donation address on every page
Already on index. Add to all chain pages.
Zero cost, passive. Even $2 donations matter at this stage.

### 3. Submit to crypto tool directories (requires you to visit, no account usually)
- https://www.alchemy.com/dapps — free dapp submission
- https://dappradar.com/submit-dapp — free listing
- https://www.coingecko.com/en/categories/gas-tools — suggest listing via their form
- https://cryptorank.io/tools — submit your tool
- https://www.producthunt.com — free launch (gets initial traffic spike)
- https://alternativeto.net — list as alternative to ethgasstation.info
- https://www.capterra.com/blockchain-software — broader but free

### 4. Reddit / community posts (non-spam, utility-first)
Post the tool in:
- r/ethdev — dev audience, will embed in projects
- r/defi — traders check gas before swapping
- r/0xpolygon, r/binance — chain-specific
Don't post "check out my site." Post: "built a multi-chain gas tracker that also shows swap cost estimates, free to embed" — that's a useful contribution.

---

## New site ideas (same zero-cost pattern)

These follow the exact same A-Ads + ChangeNOW model, targeting different high-search-volume queries:

| Site idea | Target query | Notes |
|---|---|---|
| crypto-converter.host.velinexlabs.com | "convert ETH to USD" | massive search volume, simple JS |
| wallet-checker.host.velinexlabs.com | "check wallet balance" | reads public RPC, no API key |
| nft-floor.host.velinexlabs.com | "NFT floor price checker" | OpenSea public API |
| rpc-status.host.velinexlabs.com | "is [chain] RPC down" | pings RPCs, very embeddable |
| tx-decoder.host.velinexlabs.com | "decode ethereum transaction" | ethers.js, pure frontend |

Each one: static HTML, A-Ads unit, ChangeNOW swap widget, IndexNow submission.
Build time per site: ~2 hours. All on the same server, same domain pattern.

---

## x402 API paywall (bigger lift but recurring)

Add a `/api/gas` JSON endpoint to gas.host.velinexlabs.com:
```
GET https://gas.host.velinexlabs.com/api/gas
→ { eth: { gwei: 12.4, transfer_usd: 0.52 }, base: {...}, ... }
```
Paywall it with x402 middleware ($0.001 USDC on Base per call).
Devs building wallets/bots need this. They'll pay $0.001 rather than manage their own RPCs.
No KYC. Settles on Base.

To implement:
1. Set up a small Node.js server on the same EC2 behind a new nginx location block
2. Add `x402-express` middleware
3. Set payout wallet to the existing EVM wallet

---

## Taskmarket — keep submitting

Current pending: ~$89
The creative tasks ($4–$16 each) are the highest hit rate.
Keep the scheduler running. Every accepted submission is real crypto income.

---

## What NOT to do

- Don't spend time on platforms that require identity verification until the above are generating
- Don't build 10 sites at once — finish each one properly (live, indexed, with affiliate links)
- Don't add more explanatory content to pages — keep them tool-first, data-first
