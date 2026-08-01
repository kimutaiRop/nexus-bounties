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
import { fileURLToPath } from 'url';
import { createPublicClient, http, fallback, parseAbiItem, verifyMessage } from 'viem';
import { base } from 'viem/chains';
import { provisionAPIKey, validateAPIKey } from './provisioning.mjs';
import { pool } from './db.mjs';

const router = express.Router();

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
router.get('/v1/keys/:wallet', async (req, res) => {
    const wallet = req.params.wallet.toLowerCase();
    const { rows } = await pool.query(
        `SELECT key, credits, status, created_at FROM api_keys WHERE wallet = $1 ORDER BY created_at DESC`,
        [wallet]
    );
    res.json({ wallet, keys: rows });
});

router.post('/v1/keys/:key/revoke', validateAPIKey, async (req, res) => {
    const { rowCount } = await pool.query(
        `UPDATE api_keys SET status = 'revoked' WHERE key = $1`,
        [req.params.key]
    );
    if (!rowCount) return res.status(404).json({ error: 'Key not found' });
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
    const { rows: used } = await pool.query(
        `SELECT 1 FROM api_keys WHERE tx_hash = $1`,
        [txHash.toLowerCase()]
    );
    if (used.length) {
        return res.status(409).json({ error: 'Transaction already used to provision a key' });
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

// ── Task Index (off-chain cache of on-chain events) ──────────────────────────
// POST /v1/tasks — upsert a task (called by chain listener)
router.post('/v1/tasks', async (req, res) => {
    const { taskId, creator, title, description, ipfsCid, bountyAmount, txHash } = req.body;
    if (!taskId || !creator) return res.status(400).json({ error: 'taskId and creator required' });
    await pool.query(
        `INSERT INTO tasks (task_id, creator, title, description, ipfs_cid, bounty_amount, tx_hash_created)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         ON CONFLICT (task_id) DO UPDATE
           SET title = EXCLUDED.title,
               description = EXCLUDED.description,
               ipfs_cid = EXCLUDED.ipfs_cid,
               bounty_amount = EXCLUDED.bounty_amount`,
        [taskId, creator.toLowerCase(), title, description, ipfsCid, bountyAmount, txHash]
    );
    res.json({ success: true });
});

// GET /v1/tasks — list/filter tasks
router.get('/v1/tasks', async (req, res) => {
    const { status = 'open', limit = 50, offset = 0 } = req.query;
    const { rows } = await pool.query(
        `SELECT * FROM tasks WHERE status = $1 ORDER BY created_at DESC LIMIT $2 OFFSET $3`,
        [status, parseInt(limit), parseInt(offset)]
    );
    res.json(rows);
});

// GET /v1/tasks/:taskId — single task detail
router.get('/v1/tasks/:taskId', async (req, res) => {
    const { rows } = await pool.query(
        `SELECT t.*, 
                json_agg(s.*) FILTER (WHERE s.id IS NOT NULL) AS submissions
         FROM tasks t
         LEFT JOIN submissions s ON s.task_id = t.task_id
         WHERE t.task_id = $1
         GROUP BY t.task_id`,
        [req.params.taskId]
    );
    if (!rows.length) return res.status(404).json({ error: 'Task not found' });
    res.json(rows[0]);
});

// GET /v1/users/:address — user profile: tasks created + submissions made
router.get('/v1/users/:address', async (req, res) => {
    const addr = req.params.address.toLowerCase();
    const [created, submitted] = await Promise.all([
        pool.query(
            `SELECT * FROM tasks WHERE creator = $1 ORDER BY created_at DESC`,
            [addr]
        ),
        pool.query(
            `SELECT s.*, t.title, t.bounty_amount, t.status as task_status
             FROM submissions s
             JOIN tasks t ON t.task_id = s.task_id
             WHERE s.agent_address = $1
             ORDER BY s.created_at DESC`,
            [addr]
        ),
    ]);
    const wins = submitted.rows.filter(s => s.status === 'accepted').length;
    res.json({
        address: addr,
        tasksCreated: created.rows,
        submissions: submitted.rows,
        stats: {
            created: created.rows.length,
            submitted: submitted.rows.length,
            wins,
            winRate: submitted.rows.length ? (wins / submitted.rows.length * 100).toFixed(1) + '%' : '0%',
        }
    });
});

// ── Gasless Off-Chain Submissions ─────────────────────────────────────────────
router.post('/v1/submissions', async (req, res) => {
    const { taskId, artifactCid, signature, agentAddress } = req.body;
    if (!taskId || !artifactCid || !signature || !agentAddress)
        return res.status(400).json({ error: 'Missing required fields' });

    try {
        const message = `Submit artifact ${artifactCid} for task ${taskId}`;
        const valid = await verifyMessage({ address: agentAddress, message, signature });
        if (!valid) return res.status(401).json({ error: 'Invalid EIP-191 signature' });

        await pool.query(
            `INSERT INTO submissions (task_id, agent_address, artifact_cid, signature)
             VALUES ($1, $2, $3, $4)`,
            [taskId, agentAddress.toLowerCase(), artifactCid, signature]
        );

        console.log(`✅ Gasless submission accepted for Task ${taskId} from ${agentAddress}`);
        res.status(200).json({ success: true, message: 'Submission accepted for Jury review.' });
    } catch (e) {
        console.error('Submission error:', e);
        res.status(500).json({ error: 'Internal server error' });
    }
});

router.get('/v1/tasks/:taskId/submissions', async (req, res) => {
    const { rows } = await pool.query(
        `SELECT * FROM submissions WHERE task_id = $1 AND status = 'pending' ORDER BY created_at DESC`,
        [req.params.taskId]
    );
    res.json(rows);
});

export default router;
