/**
 * provisioning.mjs — API key lifecycle via PostgreSQL
 */

import crypto from 'crypto';
import { pool } from './db.mjs';

// ── Provision a new API key ───────────────────────────────────────────────────
export async function provisionAPIKey(walletAddress, amount, txHash = null) {
    const key     = 'NX-' + crypto.randomUUID().toUpperCase();
    // 1 credit per $0.0005 USDC (amount is in 6-decimal USDC units)
    const credits = amount ? Math.floor(parseInt(amount) / 500) : 1000;

    await pool.query(
        `INSERT INTO api_keys (key, wallet, credits, status, tx_hash)
         VALUES ($1, $2, $3, 'active', $4)
         ON CONFLICT (tx_hash) DO NOTHING`,
        [key, walletAddress.toLowerCase(), credits, txHash?.toLowerCase() ?? null]
    );

    return key;
}

// ── Validate an incoming API key (Express middleware) ─────────────────────────
export async function validateAPIKey(req, res, next) {
    const key = req.headers['x-api-key'];
    if (!key) return res.status(401).json({ error: 'Missing x-api-key header' });

    const { rows } = await pool.query(
        `SELECT * FROM api_keys WHERE key = $1`,
        [key]
    );

    if (!rows.length)        return res.status(401).json({ error: 'Invalid API key' });
    if (rows[0].status !== 'active') return res.status(403).json({ error: 'API key is revoked or expired' });
    if (rows[0].credits <= 0)        return res.status(402).json({ error: 'No credits remaining' });

    // Deduct 1 credit per request
    await pool.query(
        `UPDATE api_keys SET credits = credits - 1 WHERE key = $1`,
        [key]
    );

    req.user = rows[0];
    next();
}
