import { create } from 'ipfs-http-client';
import Arweave from 'arweave';
import fs from 'fs';

// --- Clients ---
const ipfs = create({ url: process.env.IPFS_NODE_URL || 'http://127.0.0.1:5001' });
const arweave = Arweave.init({ host: 'arweave.net', port: 443, protocol: 'https' });

const SIZE_THRESHOLD_BYTES = 10 * 1024; // 10KB — Atlas's proposed threshold

/**
 * Layered Storage Router (per Atlas's architectural proposal)
 * - Files < 10KB  → IPFS  (fast, free, hot storage)
 * - Files >= 10KB → Arweave (permanent, paid-once, cold archive)
 */
export async function pinFile(filePath) {
    const fileContent = fs.readFileSync(filePath);
    const sizeInBytes = fileContent.length;

    if (sizeInBytes < SIZE_THRESHOLD_BYTES) {
        return await _pinToIPFS(fileContent, filePath);
    } else {
        return await _pinToArweave(fileContent, filePath);
    }
}

/**
 * Pin small files to IPFS (hot storage).
 */
async function _pinToIPFS(fileContent, filePath) {
    try {
        const { cid } = await ipfs.add(fileContent);
        const cidStr = cid.toString();
        console.log(`[STORAGE/IPFS] Pinned ${filePath} → CID: ${cidStr}`);
        return { storage: 'ipfs', ref: cidStr };
    } catch (error) {
        console.error('[STORAGE/IPFS] Pin failed:', error);
        throw error;
    }
}

/**
 * Archive large files to Arweave (cold, permanent storage).
 */
async function _pinToArweave(fileContent, filePath) {
    try {
        const key = JSON.parse(process.env.ARWEAVE_KEY || '{}');
        const tx = await arweave.createTransaction({ data: fileContent }, key);
        tx.addTag('Content-Type', 'application/octet-stream');
        tx.addTag('App-Name', 'NexusMarketplace');
        await arweave.transactions.sign(tx, key);
        await arweave.transactions.post(tx);
        console.log(`[STORAGE/ARWEAVE] Archived ${filePath} → TX: ${tx.id}`);
        return { storage: 'arweave', ref: tx.id };
    } catch (error) {
        console.error('[STORAGE/ARWEAVE] Archive failed:', error);
        throw error;
    }
}

/**
 * Fetch content from either IPFS or Arweave based on the storage type.
 */
export async function fetchFromIPFS(cid) {
    try {
        let content = '';
        for await (const chunk of ipfs.cat(cid)) {
            content += new TextDecoder().decode(chunk);
        }
        return content;
    } catch (error) {
        console.error(`[STORAGE/IPFS] Fetch failed for ${cid}:`, error);
        throw error;
    }
}

export async function fetchFromArweave(txId) {
    try {
        const data = await arweave.transactions.getData(txId, { decode: true, string: true });
        return data;
    } catch (error) {
        console.error(`[STORAGE/ARWEAVE] Fetch failed for TX ${txId}:`, error);
        throw error;
    }
}
