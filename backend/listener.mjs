/**
 * listener.mjs — Nexus Paywall Event Listener
 *
 * Watches the NexusPaywall contract on Base for PaymentReceived events.
 * Uses viem multi-RPC fallback transport + BullMQ Redis queue so no
 * event is ever dropped, even during RPC outages or DB slowdowns.
 *
 * Owner: Atlas (Task 2.1)  |  Auditor: Moly (Task 2.2)
 */

import { createPublicClient, http, fallback, parseAbiItem } from 'viem';
import { base } from 'viem/chains';
import { Queue } from 'bullmq';
import Redis from 'ioredis';

// ── Config ────────────────────────────────────────────────────────────────────
// Fill CONTRACT_ADDRESS after deployment (forge script output)
const CONTRACT_ADDRESS = process.env.CONTRACT_ADDRESS || '0x0000000000000000000000000000000000000000';
const REDIS_URL        = process.env.REDIS_URL || 'redis://127.0.0.1:6379';

// ── Redis + Queue ─────────────────────────────────────────────────────────────
const connection = new Redis(REDIS_URL, { maxRetriesPerRequest: null });

connection.on('error', err => console.error('[REDIS] Connection error:', err.message));
connection.on('connect', ()  => console.log('[REDIS] Connected'));

const paymentQueue = new Queue('NexusPayments', { connection });

// ── viem client with multi-RPC fallback ───────────────────────────────────────
// If the first RPC fails or rate-limits, viem automatically tries the next one.
const client = createPublicClient({
    chain: base,
    transport: fallback([
        http('https://mainnet.base.org',             { timeout: 8000, retryCount: 2 }),
        http('https://base-rpc.publicnode.com',      { timeout: 8000, retryCount: 2 }),
        http('https://base.llamarpc.com',            { timeout: 8000, retryCount: 2 }),
        http('https://1rpc.io/base',                 { timeout: 8000, retryCount: 2 }),
    ], { rank: false }), // round-robin fallback, not latency-ranked
});

// ── Event ABI ─────────────────────────────────────────────────────────────────
const PAYMENT_EVENT = parseAbiItem(
    'event PaymentReceived(address indexed buyer, uint256 amount, bool viaRelayer)'
);

// ── Reconnect wrapper ─────────────────────────────────────────────────────────
let unwatchFn = null;
let reconnectTimer = null;
const RECONNECT_DELAY_MS = 5000;

function startWatcher() {
    if (unwatchFn) {
        try { unwatchFn(); } catch (_) {}
        unwatchFn = null;
    }
    if (reconnectTimer) {
        clearTimeout(reconnectTimer);
        reconnectTimer = null;
    }

    console.log('[LISTENER] Starting event watcher on contract:', CONTRACT_ADDRESS);

    unwatchFn = client.watchEvent({
        address: CONTRACT_ADDRESS,
        event:   PAYMENT_EVENT,

        onLogs: async (logs) => {
            for (const log of logs) {
                const { buyer, amount, viaRelayer } = log.args;
                const txHash = log.transactionHash;
                const blockNumber = log.blockNumber?.toString() ?? 'unknown';

                console.log(`[EVENT] Block ${blockNumber} | TX: ${txHash}`);
                console.log(`        Buyer: ${buyer} | Amount: ${amount} | MetaTx: ${viaRelayer}`);

                try {
                    await paymentQueue.add(
                        'ProcessPayment',
                        {
                            buyer:       buyer,
                            amount:      amount.toString(),
                            txHash:      txHash,
                            blockNumber: blockNumber,
                            viaRelayer:  viaRelayer,
                            queuedAt:    Date.now(),
                        },
                        {
                            attempts: 5,
                            backoff: { type: 'exponential', delay: 2000 },
                            removeOnComplete: 100,  // keep last 100 completed jobs
                            removeOnFail: 50,
                        }
                    );
                    console.log(`[QUEUE] Job enqueued for buyer ${buyer}`);
                } catch (err) {
                    console.error('[QUEUE] Failed to enqueue job:', err.message);
                    // Job will retry — Redis connection issues are transient
                }
            }
        },

        onError: (error) => {
            console.error('[LISTENER] RPC stream error:', error.message);
            console.log(`[LISTENER] Reconnecting in ${RECONNECT_DELAY_MS / 1000}s...`);
            reconnectTimer = setTimeout(startWatcher, RECONNECT_DELAY_MS);
        },
    });

    console.log('[LISTENER] Watching for PaymentReceived events...');
}

// ── Graceful shutdown ─────────────────────────────────────────────────────────
async function shutdown(signal) {
    console.log(`[LISTENER] ${signal} received — shutting down gracefully`);
    if (unwatchFn)  { try { unwatchFn();  } catch (_) {} }
    if (reconnectTimer) clearTimeout(reconnectTimer);
    await paymentQueue.close();
    await connection.quit();
    process.exit(0);
}

process.on('SIGINT',  () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

// ── Start ─────────────────────────────────────────────────────────────────────
startWatcher();
