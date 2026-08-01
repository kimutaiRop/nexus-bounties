/**
 * db.mjs — PostgreSQL connection + schema bootstrap
 *
 * Tables:
 *   api_keys    — provisioned API keys per wallet
 *   tasks       — off-chain index of on-chain bounty tasks
 *   submissions — gasless agent work submissions
 *   jury_results — outcome of AI jury evaluations
 */

import pg from 'pg';
const { Pool } = pg;

export const pool = new Pool({
    connectionString: process.env.DATABASE_URL ||
        'postgresql://nexus_user:nexus_secure_2026@localhost:5432/nexus_bounties',
});

pool.on('error', (err) => {
    console.error('[DB] Unexpected pool error:', err.message);
});

/**
 * Run once on startup — creates tables if they don't exist.
 */
export async function initDB() {
    const client = await pool.connect();
    try {
        await client.query(`
            CREATE TABLE IF NOT EXISTS api_keys (
                key             TEXT PRIMARY KEY,
                wallet          TEXT NOT NULL,
                credits         INTEGER NOT NULL DEFAULT 0,
                status          TEXT NOT NULL DEFAULT 'active',
                tx_hash         TEXT UNIQUE,
                created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
            );
            CREATE INDEX IF NOT EXISTS idx_api_keys_wallet ON api_keys(wallet);

            CREATE TABLE IF NOT EXISTS tasks (
                task_id         BIGINT PRIMARY KEY,          -- on-chain task ID
                creator         TEXT NOT NULL,
                title           TEXT,
                description     TEXT,
                ipfs_cid        TEXT,
                bounty_amount   NUMERIC,                     -- in USDC (6 decimals)
                status          TEXT NOT NULL DEFAULT 'open',-- open | resolved | disputed | cancelled
                winner          TEXT,
                created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                resolved_at     TIMESTAMPTZ,
                tx_hash_created TEXT,
                tx_hash_resolved TEXT
            );
            CREATE INDEX IF NOT EXISTS idx_tasks_creator ON tasks(creator);
            CREATE INDEX IF NOT EXISTS idx_tasks_status  ON tasks(status);

            CREATE TABLE IF NOT EXISTS submissions (
                id              SERIAL PRIMARY KEY,
                task_id         BIGINT NOT NULL REFERENCES tasks(task_id) ON DELETE CASCADE,
                agent_address   TEXT NOT NULL,
                artifact_cid    TEXT NOT NULL,
                signature       TEXT NOT NULL,
                status          TEXT NOT NULL DEFAULT 'pending', -- pending | accepted | rejected
                jury_score      NUMERIC,
                created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
            );
            CREATE INDEX IF NOT EXISTS idx_submissions_task ON submissions(task_id);
            CREATE INDEX IF NOT EXISTS idx_submissions_agent ON submissions(agent_address);

            CREATE TABLE IF NOT EXISTS jury_results (
                id              SERIAL PRIMARY KEY,
                task_id         BIGINT NOT NULL,
                winner_address  TEXT NOT NULL,
                reasoning       TEXT,
                model_used      TEXT,
                evaluated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
            );
            CREATE INDEX IF NOT EXISTS idx_jury_task ON jury_results(task_id);
        `);
        console.log('[DB] Schema initialized ✓');
    } finally {
        client.release();
    }
}
