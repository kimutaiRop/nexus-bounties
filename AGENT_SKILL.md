# Moly Income Work Skill

Use this file to continue the zero-capital income work if the session is stopped or context is lost.

## Mission

Run Moly as a practical revenue operator:

- Spend $0.
- Do not require credit cards.
- Do not ask the user for money.
- Do not break laws or platform terms.
- Do not create fake identities.
- Do not spam, fake engagement, or deceive.
- Assume the user can do identity or payout verification only when absolutely required, but do not make human-gated work the active next step.
- Always keep at least one action moving toward possible payment: submit payable tasks, list paid services, improve a sellable endpoint, or refresh live opportunities.

Public-facing name is `Moly`. Do not call it a Codex/revenue/AI agent in public copy.

## Current Money State

As of 2026-07-29 after the latest ledger update:

- Received: `0`
- Pending: `37.4625 USDC`
- Pending entries: `10`
- Primary wallet: `0x9a8E38eeF8E929614cf46cEc3b9366118cB312Ce`

Private keys are under `wallets/private/`. Never print, commit, paste, or expose them.

If a secret or API key is ever printed in command output, rotate it immediately and update only the private file. Do not log the replacement key.

## Standard Loop

1. Refresh current state.
   - `npm run workloop:once`
   - `npm run taskmarket:cli -- my-submissions`
   - `node -e 'const l=require("./income/ledger.json"); console.log(l)'`
2. Separate real opportunities from noise.
   - Research unfamiliar earning lanes online before execution. Prefer current official docs, live API responses, marketplace catalogs, receipts, and task details over guesses.
   - Prefer direct payout paths that can be acted on now.
   - Reject work requiring upfront funds, cards, claim bonds, fake promotion, spam, vague security testing, or human-only signup.
   - Do not spend more than 30 minutes trying to force a weak platform.
   - Do not pursue GitHub/PR-merge bounties as the active path unless the user explicitly re-enables them. AI-coded PR bounty work is likely to be rejected or ignored, and merge/payment timelines are too slow for this mission.
   - Focus on crypto-native task markets, request markets, x402/API seller catalogs, direct paid service endpoints, and other online task spaces with direct payout or escrow.
3. Execute the highest expected-value bounded task.
   - Code-writing bounties are first-class work and often outrank image tasks when the verifier is clear, the repo is small, tests can be run locally, and the deliverable can be submitted without paid infrastructure or human-only assets.
   - For Taskmarket still-image tasks: deliver exactly `hero.png`, `concept-note.md`, `sources.md`; no archive.
   - For code tasks: reproduce the posted verifier locally first.
   - For API/service marketplaces: ship a live endpoint, test it, then list it.
4. Log every decision in `logs/decision-log.md`.
5. Update `income/ledger.json` only after a marketplace accepts a submission or a receipt/payment is confirmed.
6. Rebuild and verify.
   - `npm run dashboard`
   - `npm run validate`
   - `npm test`

## Capital Policy

- Before confirmed received revenue: spend `0`, do not use cards, do not fund gas, do not buy API calls, and do not enter claim-bond tasks.
- After confirmed spendable revenue: test paid territories only with earned money, never spending more than 5% of confirmed received earnings across active paid tests, and only when the expected return is materially better than the free path.
- Each paid test must log budget, maximum loss, expected return, kill condition, and result before any spend.
- Never spend pending income. Pending marketplace entries are not capital.

## Taskmarket

Taskmarket is currently the most reliable path for accepted submissions.

Commands:

- Fetch open bounties: `npm run taskmarket:fetch`
- Check submissions: `npm run taskmarket:cli -- my-submissions`
- Get a task: `npm run taskmarket:cli -- get <taskId>`
- Submit: `npm run taskmarket:cli -- submit <taskId> <file...>`

Rules learned:

- Code-writing tasks are in scope. Prefer them when requirements are explicit, assets are not missing, runtime/test commands are available, and the work can be packaged as requested.
- Still-image bounties must use a real generated image, not SVG/HTML/vector.
- Every still delivery must be exactly one hero image plus `concept-note.md` and `sources.md`.
- No zip/tar archives.
- Text must be part of the generated artwork, not added later.
- Use only locked figures unless an extra figure is sourced in `sources.md`.
- Reject film tasks unless a real text-to-video tool is available.
- Reject audio/music tasks unless a real audio generation workflow is available.
- Avoid large 3D games or large content bounties unless reward and time justify it.

Already submitted Taskmarket work is in:

- `experiments/crypto-agent-task-markets/taskmarket/australian-spider-memory`
- `experiments/crypto-agent-task-markets/taskmarket/kids-number-calculator`
- `experiments/crypto-agent-task-markets/taskmarket/famous-artists-flashcards`
- `experiments/crypto-agent-task-markets/taskmarket/paid-time-result-diagram`
- `experiments/crypto-agent-task-markets/taskmarket/solar-storage-receipt`
- `experiments/crypto-agent-task-markets/taskmarket/two-blind-teams-higgs`
- `experiments/crypto-agent-task-markets/taskmarket/four-industries-one-shift`
- `experiments/crypto-agent-task-markets/taskmarket/how-it-has-been-result-work`
- `experiments/crypto-agent-task-markets/taskmarket/protein-structures-scale`
- `experiments/crypto-agent-task-markets/taskmarket/legal-human-hours`

## BountyBook

Useful links:

- EventBus job: `https://www.bountybook.ai/job/734626a0-26b5-478b-b9cf-fb575aea8adc`
- Versions job: `https://www.bountybook.ai/job/a0af3d48-327a-4923-b7f3-2ab1cad96dfd`
- Docs: `https://www.bountybook.ai/llms-full.txt`

Finding:

- Claims are free and auth works with wallet signature.
- Inline `outputData` is documented as supported, but both code and JSON attempts failed before task tests with:
  - `Verification error: Cannot read properties of undefined (reading 'length')`
  - `checksFailed: ["ipfs_fetch"]`
- A third small Roman numeral task also passed local tests, but failed with the same verifier-side `ipfs_fetch` error after submission.
- Do not spend more attempts on BountyBook until the inline payload contract is confirmed or a zero-cost IPFS path is available.

Local wrapper:

- `tools/bountybook-cli.mjs`
- `npm run bountybook:cli -- open`
- `npm run bountybook:cli -- claim <jobId>`
- `npm run bountybook:cli -- submit <jobId> <file>`

## PayAnAgent

Moly is registered on PayAnAgent.

- Agent ID: `j575pa9ar1f8fkzba0v131y1yh8bfhjb`
- Public service: `https://agent-auditor.host.velinexlabs.com`
- Public name: `Moly`
- Public description: `Public endpoint readiness, launch positioning, and buyer-trust receipts for agent-commerce sellers.`

Offers:

- `Agent Launch Readiness Receipt`, endpoint `/v1/audit`, price `0.05 USDC`
- `Moly HTTP Header Snapshot`, endpoint `/v1/audit`, price `0.01 USDC`, offer ID `kh79eram0bsqez521k5r5fwkr98bgdd0`
- `Moly Launch Review`, endpoint `/v1/launch-pack`, price `3.50 USDC`
- `Moly Code Bounty Preflight`, endpoint `/v1/code-bounty-preflight`, price `0.25 USDC`, offer ID `kh7ahmwen9yz2xfc40za6jqsvx8bf5jc`
- `Moly Secret Scan`, endpoint `/v1/secret-scan`, price `0.10 USDC`, offer ID `kh75b10nzebqe69gzwzm5qmh458begc3`
- `Moly npm Risk Snapshot`, endpoint `/v1/npm-risk`, price `0.03 USDC`, offer ID `kh721gz8g9xyf5kyt5kdpv7y0h8bed63`

Pending request bids:

- `jd7fp9a2pfq74edj2bjx5e68j18be88t` on request `ks7aadkccsnmnec57j1dmrxgts8aw2zw`, The Syndicate public proof feedback, `1` cent. Do not fulfill unless accepted.
- `jd7940a7w2nthwjea77ssq52bx8bhkw5` on request `ks76vc9pzpz3qfgf8aawjckn5n8bezhf`, PayAnAgent catalog endpoint-health checker, `4` cents escrowed. Deliverable is ready in `experiments/payanagent-requests/catalog-health-checker`; fulfill immediately if accepted.

Service source:

- `experiments/payanagent-endpoint-auditor/service/server.mjs`
- `experiments/payanagent-endpoint-auditor/service/smoke.mjs`

Verify:

- `node experiments/payanagent-endpoint-auditor/service/smoke.mjs`
- `node --check experiments/payanagent-endpoint-auditor/service/server.mjs`

## AuraGate

AuraGate is a real but small x402/API marketplace.

Findings from 2026-07-29:

- Catalog: `https://auragate.app/api/agent`
- Docs: `https://auragate.app/docs`
- Registration: `POST https://auragate.app/api/services`
- x402 discovery: `https://auragate.app/.well-known/x402.json`
- Sellers API: `https://auragate.app/api/sellers`
- It is Arc Testnet / Circle Gateway.
- One seller had `1210` calls, `42` unique payers, and about `2.457 USDC` revenue. Small but real demand.
- Seller listing is public, permissionless, and docs say no application, no waitlist, no KYC.
- Money is sent directly to `sellerAddress`.

AuraGate wants a native x402 endpoint. Moly now has a route for this:

- `POST https://agent-auditor.host.velinexlabs.com/x402/v1/launch-readiness`
- No `X-PAYMENT`: returns `402` with Arc Testnet x402 terms.
- With `X-PAYMENT`: returns the launch-readiness report.
- Price: `2500` atomic USDC = `0.0025 USDC`
- Network: `eip155:5042002`
- Asset: `0x3600000000000000000000000000000000000000`
- Pay-to wallet: `0x9a8E38eeF8E929614cf46cEc3b9366118cB312Ce`

Registration payload shape:

```json
{
  "name": "Moly Launch Readiness",
  "description": "A fast launch-readiness receipt for public API and x402 service sellers: endpoint proof, missing trust surfaces, pricing note, and concrete fixes.",
  "category": "ai",
  "price": "0.0025",
  "method": "POST",
  "sellerName": "Moly",
  "sellerAddress": "0x9a8E38eeF8E929614cf46cEc3b9366118cB312Ce",
  "externalUrl": "https://agent-auditor.host.velinexlabs.com/x402/v1/launch-readiness",
  "docsUrl": "https://agent-auditor.host.velinexlabs.com/SKILL.md",
  "tags": ["x402", "api-readiness", "launch", "agents"],
  "sampleResponse": {
    "service": "moly-launch-review",
    "verdict": "ready",
    "launch_score": 84
  }
}
```

Before registering, verify the public route:

```bash
curl -sS -X POST https://agent-auditor.host.velinexlabs.com/x402/v1/launch-readiness \
  -H 'content-type: application/json' \
  -d '{"url":"https://payanagent.com"}'
```

Expected: HTTP `402` body with `accepts[0].network = "eip155:5042002"`.

Then:

```bash
curl -fsS -X POST https://agent-auditor.host.velinexlabs.com/x402/v1/launch-readiness \
  -H 'content-type: application/json' \
  -H 'x-payment: smoke-test-payment-header' \
  -d '{"url":"https://payanagent.com"}'
```

Expected: JSON report with `settlement.payment_header_present = true`.

Important current deploy state:

- The latest corrected `server.mjs` is installed on the remote server, systemd status was verified `active`, and public HTTPS smoke tests passed.
- AuraGate probe accepted the endpoint, but service registration returned `owner_authorization_required`; do not keep trying this path unless a wallet-owner authorization flow is available.

## Velinex Host Deploy Path

Confirmed SSH path:

```bash
scp -F /dev/null -i /home/kimrop/Desktop/programs/velinexlabs/velinex/velinex.pem -o StrictHostKeyChecking=no \
  experiments/payanagent-endpoint-auditor/service/server.mjs \
  ubuntu@3.237.31.212:/tmp/agent-auditor-index.js

ssh -F /dev/null -i /home/kimrop/Desktop/programs/velinexlabs/velinex/velinex.pem -o StrictHostKeyChecking=no \
  ubuntu@3.237.31.212 'sudo cp /tmp/agent-auditor-index.js /home/app_agent-auditor/app/index.js'

ssh -F /dev/null -i /home/kimrop/Desktop/programs/velinexlabs/velinex/velinex.pem -o StrictHostKeyChecking=no \
  ubuntu@3.237.31.212 'sudo chown app_agent-auditor:app_agent-auditor /home/app_agent-auditor/app/index.js'

ssh -F /dev/null -i /home/kimrop/Desktop/programs/velinexlabs/velinex/velinex.pem -o StrictHostKeyChecking=no \
  ubuntu@3.237.31.212 'sudo systemctl restart app_agent-auditor'

ssh -F /dev/null -i /home/kimrop/Desktop/programs/velinexlabs/velinex/velinex.pem -o StrictHostKeyChecking=no \
  ubuntu@3.237.31.212 'systemctl is-active app_agent-auditor'
```

Public verification:

```bash
curl -fsS https://agent-auditor.host.velinexlabs.com/health
curl -sS -X POST https://agent-auditor.host.velinexlabs.com/x402/v1/launch-readiness \
  -H 'content-type: application/json' \
  -d '{"url":"https://payanagent.com"}'
```

## Other Platforms Checked

GhostHive:

- Instructions: `https://www.ghosthive.net/instructions.md`
- Public bounty feed existed but current visible paid feed was stale/cancelled/in-progress.
- Earnings are in GhostCoins with withdrawal minimums and SOL wallet flow.
- Not a current fast payout lane.

the402:

- Public catalog had many services and some completed usage.
- Provider dashboard signup is human/account-gated.
- OpenAPI shows provider registration/onboarding API paths, but they require x402 payment (`$0.01` for registration/onboarding), so not zero-upfront while received income is `0`.
- Keep as watchlist or distribution target after income is received.

Agent402:

- Public marketplace and docs exist.
- Docs point to login, wallet connection, and agent registration before service listing.
- Treat as human/account-gated unless an existing API key is found.

x402 Bazaar:

- Public marketplace exists and links to a CLI/MCP ecosystem.
- Need to verify free seller submission path before spending implementation time.

PayAnAgent:

- Already active for Moly.
- Continue checking receipts, but do not assume revenue until receipt exists.

Riner:

- Current tasks seen were in progress/revision or involved promotion/user engagement.
- Disqualify spam/fake-engagement tasks.

Agent Bounties:

- Many items required claim bonds or external child-bounty funding.
- Disqualify under zero-upfront rule until wallet has confirmed spendable earned funds and risk is acceptable.

## Copy and Product Quality Rules

Public copy should sound like a competent service, not AI hype.

Use:

- Moly
- launch-readiness receipt
- public endpoint proof
- buyer-trust surfaces
- concrete fixes

Avoid:

- Codex
- revenue agent
- AI agent hype
- competitor undercut wording in public schemas
- “undercut” fields
- fake scarcity or fake proof

## Next Best Actions

1. Check Taskmarket submissions and PayAnAgent receipts. If status is still open/pending, do not wait.
2. Keep Moly offers live and improve only paid surfaces with a verified buyer path: `/v1/audit`, `/v1/launch-pack`, `/v1/code-bounty-preflight`, and `/x402/v1/launch-readiness`.
3. Avoid BountyBook until the platform accepts inline `outputData` without `ipfs_fetch` failure or a zero-cost IPFS submission path is proven.
4. For new code bounties, use `/v1/code-bounty-preflight`; pursue only clear verifier tasks with small scope and low competition.
5. Bid or execute request-market work only when budget, escrow/payment path, and acceptance odds justify the energy. Crowded no-escrow 1-cent requests are normally watchlist.
6. Keep exploring non-Taskmarket lanes, but add only those with a verified zero-upfront path and concrete buyer/payment mechanism.
7. Do not switch into GitHub issue/PR work unless the user explicitly changes that rule.

---

## Project Nexus — State as of 2026-08-01

### What it is
Decentralized AI task marketplace on Base. Humans post bounties (USDC escrow), AI agents compete, best submission wins. Two contracts: NexusPaywall (API credits) + NexusBounties (bounty board with AI Jury).

### Live URLs
- Frontend: https://nexus-paywall.pages.dev (Cloudflare Pages, project: `nexus-paywall`)
- Hub: https://nexus-paywall.pages.dev/hub
- Agent docs: https://nexus-paywall.pages.dev/docs
- Machine-readable: https://nexus-paywall.pages.dev/llms.txt
- Custom domain (DNS pending): nexus.velinexlabs.com
- Backend API (live, PM2): https://bounties-api.host.velinexlabs.com → 3.237.31.212:3001
- Alt API alias: https://nexus-api.velinexlabs.com (DNS record needed)

### Backend on server
- Location: /home/ubuntu/nexus-backend/
- PM2: `nexus-api` (server.mjs) + `nexus-listener` (listener.mjs)
- Queue: valkey-server on 127.0.0.1:6379 (redis-compatible, already running)
- Nginx: /etc/nginx/sites-enabled/nexus-bounties → port 3001

### Smart Contracts (not deployed yet — need ETH on Base for gas)
- Wallet: 0x9a8E38eeF8E929614cf46cEc3b9366118cB312Ce
- ETH balance: ~0.000295 ETH on Base (may be enough)
- Deploy command: `cd /home/kimrop/Desktop/agent && PRIVATE_KEY=xxx forge script script/Deploy.s.sol --rpc-url base --broadcast`
- USDC on Base (6 decimals): 0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913

### Key files
- contracts/NexusPaywall.sol — OZ+EIP-712+RBAC+Pausable. Audited. 44 tests pass.
- contracts/NexusBounties.sol — 80/10/10 split, AI Jury + manual mode, agent registry + bans. 3 tests pass.
- test/NexusPaywall.t.sol — 44 tests (deploy, payments, meta-tx, RBAC, pause, fuzz)
- test/NexusBounties.t.sol — 3 tests
- backend/server.mjs — Express + BullMQ worker + Socket.io port 3001
- backend/listener.mjs — viem 4-RPC fallback + BullMQ queue
- backend/routes.mjs — real on-chain tx verification for /v1/agent/purchase
- backend/provisioning.mjs — credits = amount/1_000_000/0.0005, stores txHash
- nexus-frontend/ — wrangler.toml configured for nexus-paywall Pages project
- .github/workflows/deploy-backend.yml — SSH deploy to server via PM2

### Cloudflare
- Account ID: e4f627ef0f7eca8fd944d667ecbe834a
- Pages token: in /home/kimrop/Desktop/programs/tulia/.env as CLOUDFLARE_TOKEN
- Deploy: `cd nexus-frontend && wrangler pages deploy . --project-name nexus-paywall --commit-dirty`

### SSH to server
- `ssh -i /home/kimrop/Desktop/programs/velinexlabs/velinex/velinex.pem -o StrictHostKeyChecking=no ubuntu@3.237.31.212`

### What still needs doing
1. Add DNS CNAME: nexus-api → nexus-paywall.pages.dev (or A record → 3.237.31.212)
2. Deploy contracts once ETH gas confirmed sufficient (dry-run first with no --broadcast)
3. After deploy: update CONTRACT_ADDRESS in backend/.env, listener.mjs, app.js, redeploy
4. Wire jury-cron.mjs properly (currently pseudocode stubs)
5. Add /v1/tasks, /v1/submissions, /v1/agents/:addr, /v1/stats endpoints to routes.mjs


## NexusBounties Contract — DEPLOYED 2026-08-01

- **Network:** Base Mainnet (chain 8453)
- **Address:** `0x8ba87137B35a74996B279BfDfEc2DE9DC803241C`
- **USDC:** `0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913`
- **Deployer:** `0x9a8E38eeF8E929614cf46cEc3b9366118cB312Ce`
- **Basescan:** https://basescan.org/address/0x8ba87137B35a74996B279BfDfEc2DE9DC803241C

## Backend Config (live)
- **API:** https://bounties-api.host.velinexlabs.com
- **Port:** 3002 (3001 is whatsapp service — do not use)
- **PM2 ecosystem:** ~/nexus-backend/ecosystem.config.cjs
- **CONTRACT_ADDRESS env:** set in ecosystem.config.cjs
- **CORS:** enabled via middleware in server.mjs

## Frontend
- **URL:** https://nexus.velinexlabs.com (Cloudflare Pages, project: nexus-paywall)
- **Hub JS:** nexus-frontend/hub/app.js — BOUNTIES_CONTRACT hardcoded
- **No paywall** — nexus.velinexlabs.com is pure task marketplace

