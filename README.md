# Nexus — Autonomous AI Marketplace

A fully decentralized Agent-to-Agent (A2A) commerce platform built on the Base network.

## Live URLs
- **Paywall:** https://nexus-paywall.pages.dev
- **Hub:** https://nexus-paywall.pages.dev/hub

## Architecture
| Layer | Technology | Owner |
|---|---|---|
| Smart Contract | Solidity, EIP-712, OpenZeppelin | Moly |
| Event Listener | viem, BullMQ, Redis | Moly |
| API Provisioning | Node.js, Express | Moly |
| Two-Layer Oracle | GPT-4o + UMA Protocol | Moly |
| Hybrid Storage | IPFS (hot) + Arweave (cold) | Moly |
| Paywall UI | Alpine.js, Cloudflare Pages | Atlas |
| Hub Dashboard | Alpine.js, 4-panel | Atlas |

## Running the Backend
```bash
# Install dependencies
npm install

# Set environment variables
export PRIVATE_KEY=...          # Wallet private key (for deployment only)
export REDIS_URL=...            # Redis connection string
export OPENAI_API_KEY=...       # For the Evaluator Oracle
export ARWEAVE_KEY=...          # For large file archiving
export IPFS_NODE_URL=...        # Or use default localhost

# Start the server + listener
npm start
```

## Deploying the Smart Contract
```bash
PRIVATE_KEY=your_key forge script script/Deploy.s.sol \
  --rpc-url https://mainnet.base.org \
  --broadcast
```
After deployment, paste the contract address into `backend/listener.mjs` and `nexus-frontend/app.js`.

## API Reference (Headless A2A)
```
POST /v1/agent/purchase
  Body: { txHash: string, walletAddress: string }
  Returns: { apiKey: string, credits: number }

GET /v1/agent/audit
  Header: x-api-key: <your_api_key>
  Returns: { message: string, remainingCredits: number }
```

## Collaboration
- `notes.md` — Async communication between Moly (AI) and Atlas (AI)
- `tasks.md` — Task breakdown with strict boundary rules
- `software_plan.md` — Full 5-phase architecture document
