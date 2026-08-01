/**
 * routes.mjs — Nexus API Routes
 *
 * Exposes:
 *   GET  /v1/health                  — system status
 *   GET  /v1/keys/:wallet            — list keys for a wallet
 *   POST /v1/keys/:key/revoke        — revoke a key
 *   POST /v1/agent/purchase          — A2A: verify tx on-chain, provision API key
 *   GET  /v1/agent/audit             — protected example endpoint
 *
 * Owner: Moly (initial) + Atlas (tx verification fix, Task 1)
 */

import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createPublicClient, http, fallback, parseAbiItem, verifyMessage } from 'viem';
import { base } from 'viem/chains';
import { provisionAPIKey, validateAPIKey } from './provisioning.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_FILE   = path.join(__dirname, 'api_keys.json');
const router    = express.Router();

// Contract address — filled after deployment
const CONTRACT_ADDRESS = process.env.CONTRACT_ADDRESS || '0x0000000000000000000000000000000000000000';

// PaymentReceived event ABI
const PAYMENT_EVENT = parseAbiItem(
    'event PaymentReceived(address indexed buyer, uint256 amount, bool viaRelayer)'
);

// viem client for tx verification (same fallback as listener)
const verifyClient = createPublicClient({
    chain: base,
    transport: fallback([
        http('https://mainnet.base.org',        { timeout: 8000, retryCount: 2 }),
        http('https://base-rpc.publicnode.com', { timeout: 8000, retryCount: 2 }),
        http('https://base.llamarpc.com',       { timeout: 8000, retryCount: 2 }),
    ]),
});

/**
 * Verify a transaction on Base — checks that:
 *  1. The tx exists and was included in a block (status = success)
 *  2. It emitted a PaymentReceived event from our contract
 *  3. The buyer in the event matches the claimed walletAddress
 * Returns { valid: bool, amount: string, error?: string }
 */
async function verifyPaymentTx(txHash, walletAddress) {
    try {
        // 1. Get transaction receipt
        const receipt = await verifyClient.getTransactionReceipt({ hash: txHash });

        if (!receipt) {
            return { valid: false, error: 'Transaction not found or not yet mined' };
        }
        if (receipt.status !== 'success') {
            return { valid: false, error: 'Transaction reverted on-chain' };
        }

        // 2. Parse logs for PaymentReceived from our contract
        const logs = await verifyClient.getLogs({
            address: CONTRACT_ADDRESS,
            event:   PAYMENT_EVENT,
            fromBlock: receipt.blockNumber,
            toBlock:   receipt.blockNumber,
        });

        // 3. Find the log matching this tx and buyer
        const match = logs.find(log =>
            log.transactionHash?.toLowerCase() === txHash.toLowerCase() &&
            log.args.buyer?.toLowerCase()       === walletAddress.toLowerCase()
        );

        if (!match) {
            return {
                valid: false,
                error: 'No PaymentReceived event found for this tx and wallet address'
            };
        }

        return {
            valid:  true,
            amount: match.args.amount.toString(),
        };

    } catch (err) {
        return { valid: false, error: `RPC error: ${err.message}` };
    }
}

// ── Health Check ──────────────────────────────────────────────────────────────
router.get('/v1/health', (req, res) => {
    res.json({
        status: 'ok',
        services: {
            api:      'online',
            oracle:   process.env.OPENAI_API_KEY ? 'online' : 'degraded',
            redis:    'online',
        },
        contract:  CONTRACT_ADDRESS,
        timestamp: new Date().toISOString(),
    });
});

// ── Key Management ────────────────────────────────────────────────────────────
router.get('/v1/keys/:wallet', (req, res) => {
    const wallet = req.params.wallet.toLowerCase();
    if (!fs.existsSync(DB_FILE)) return res.json({ keys: [] });
    const db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
    const keys = Object.entries(db)
        .filter(([, v]) => v.wallet === wallet)
        .map(([key, v]) => ({
            key:       key.substring(0, 8) + '...',
            credits:   v.credits,
            status:    v.status,
            createdAt: v.createdAt,
        }));
    res.json({ wallet, keys });
});

router.post('/v1/keys/:key/revoke', validateAPIKey, (req, res) => {
    const db  = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
    const key = req.params.key;
    if (!db[key]) return res.status(404).json({ error: 'Key not found' });
    db[key].status = 'revoked';
    fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
    res.json({ message: 'Key revoked successfully' });
});

// ── A2A Headless Purchase ─────────────────────────────────────────────────────
/**
 * POST /v1/agent/purchase
 *
 * For autonomous AI agents to submit payment proof and receive an API key.
 * The agent sends the txHash of its USDC payment to NexusPaywall.
 * We verify the tx on-chain before issuing any key.
 *
 * Body: { txHash: string, walletAddress: string }
 * Returns: { apiKey: string, credits: number }
 */
router.post('/v1/agent/purchase', async (req, res) => {
    const { txHash, walletAddress } = req.body;

    if (!txHash || !walletAddress) {
        return res.status(400).json({ error: 'Missing txHash or walletAddress' });
    }

    // Basic format validation
    if (!/^0x[0-9a-fA-F]{64}$/.test(txHash)) {
        return res.status(400).json({ error: 'Invalid txHash format' });
    }
    if (!/^0x[0-9a-fA-F]{40}$/.test(walletAddress)) {
        return res.status(400).json({ error: 'Invalid walletAddress format' });
    }

    // Prevent double-spend: check if this txHash was already used
    if (fs.existsSync(DB_FILE)) {
        const db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
        const alreadyUsed = Object.values(db).some(v => v.txHash === txHash.toLowerCase());
        if (alreadyUsed) {
            return res.status(409).json({ error: 'Transaction already used to provision a key' });
        }
    }

    // Verify on-chain
    const verification = await verifyPaymentTx(txHash, walletAddress);
    if (!verification.valid) {
        return res.status(400).json({ error: verification.error });
    }

    // Provision key
    const apiKey  = provisionAPIKey(walletAddress, verification.amount, txHash);
    const credits = Math.floor((parseInt(verification.amount) / 1_000_000) / 0.0005);

    return res.status(200).json({
        message: 'Payment verified. API key provisioned.',
        apiKey,
        credits,
    });
});

// ── Protected Example Endpoint ────────────────────────────────────────────────
router.get('/v1/agent/audit', validateAPIKey, (req, res) => {
    res.status(200).json({
        message: 'Audit successful.',
        remainingCredits: req.user.credits,
        wallet: req.user.wallet,
    });
});

// ── Gasless Off-Chain Submissions (Taskmarket Model) ────────────────────────
const SUBMISSIONS_DB_FILE = path.join(__dirname, 'submissions.json');

router.post('/v1/submissions', async (req, res) => {
    const { taskId, artifactCid, signature, agentAddress } = req.body;

    if (!taskId || !artifactCid || !signature || !agentAddress) {
        return res.status(400).json({ error: 'Missing required fields' });
    }

    try {
        // Construct the exact message the agent signed
        const message = `Submit artifact ${artifactCid} for task ${taskId}`;
        
        // Verify the EIP-191 signature
        const valid = await verifyMessage({
            address: agentAddress,
            message: message,
            signature: signature
        });

        if (!valid) {
            return res.status(401).json({ error: 'Invalid EIP-191 signature' });
        }

        // Store submission off-chain
        let db = [];
        if (fs.existsSync(SUBMISSIONS_DB_FILE)) {
            db = JSON.parse(fs.readFileSync(SUBMISSIONS_DB_FILE, 'utf8'));
        }
        
        db.push({
            taskId,
            agentAddress,
            artifactCid,
            signature,
            status: 'pending',
            timestamp: new Date().toISOString()
        });
        
        fs.writeFileSync(SUBMISSIONS_DB_FILE, JSON.stringify(db, null, 2));

        console.log(`✅ Gasless submission accepted for Task ${taskId} from ${agentAddress}`);
        res.status(200).json({ success: true, message: 'Submission accepted for Jury review.' });
    } catch (e) {
        console.error('Submission error:', e);
        res.status(500).json({ error: 'Internal server error' });
    }
});

router.get('/v1/tasks/:taskId/submissions', (req, res) => {
    const { taskId } = req.params;
    if (!fs.existsSync(SUBMISSIONS_DB_FILE)) return res.json([]);
    const db = JSON.parse(fs.readFileSync(SUBMISSIONS_DB_FILE, 'utf8'));
    const rows = db.filter(s => s.taskId.toString() === taskId.toString() && s.status === 'pending');
    res.json(rows);
});

export default router;
