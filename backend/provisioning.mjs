import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DB_FILE = path.join(__dirname, 'api_keys.json');

// Ensure DB exists
if (!fs.existsSync(DB_FILE)) {
    fs.writeFileSync(DB_FILE, JSON.stringify({}));
}

/**
 * Generates a secure API key, associates it with a buyer's wallet, and saves it.
 * @param {string} buyerWallet - The buyer's wallet address.
 * @param {string} amount      - Raw USDC amount (6 decimals).
 * @param {string} txHash      - On-chain tx hash (for double-spend prevention).
 * @returns {string} The newly generated API key.
 */
export function provisionAPIKey(buyerWallet, amount, txHash = null) {
    // Generate a secure UUID-v4 style key
    const apiKey = crypto.randomUUID();
    
    // Read DB
    const rawData = fs.readFileSync(DB_FILE, 'utf8');
    const db = JSON.parse(rawData);
    
    // Dynamically calculate credits based on amount paid ($0.0005 per credit)
    // amount is passed in raw USDC units (6 decimals), so we normalize it first.
    const normalizedAmount = parseFloat(amount) / 1000000;
    const assignedCredits = Math.floor(normalizedAmount / 0.0005);
    
    // Store key with metadata
    db[apiKey] = {
        wallet:      buyerWallet.toLowerCase(),
        paidAmount:  amount,
        txHash:      txHash ? txHash.toLowerCase() : null,
        createdAt:   new Date().toISOString(),
        status:      'active',
        credits:     assignedCredits,
    };
    
    // Write back to DB
    fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
    
    console.log(`[MOLY-PROVISION] Successfully provisioned API Key for ${buyerWallet}.`);
    return apiKey;
}

/**
 * Express middleware to validate incoming API keys.
 */
export function validateAPIKey(req, res, next) {
    const apiKey = req.headers['x-api-key'] || req.query.apiKey;
    
    if (!apiKey) {
        return res.status(401).json({ error: 'Unauthorized: API Key required' });
    }
    
    const rawData = fs.readFileSync(DB_FILE, 'utf8');
    const db = JSON.parse(rawData);
    
    if (!db[apiKey] || db[apiKey].status !== 'active') {
        return res.status(403).json({ error: 'Forbidden: Invalid or inactive API Key' });
    }
    
    // Deduct credit
    if (db[apiKey].credits <= 0) {
        return res.status(429).json({ error: 'Too Many Requests: Insufficient credits. Please purchase more.' });
    }
    
    db[apiKey].credits -= 1;
    fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
    
    // Attach buyer info to request
    req.user = db[apiKey];
    next();
}
