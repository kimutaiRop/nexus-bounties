import { Worker } from 'bullmq';
import Redis from 'ioredis';
import { provisionAPIKey } from './provisioning.mjs';
import { Server as SocketIOServer } from 'socket.io';
import http from 'http';
import express from 'express';
import routes from './routes.mjs';
import { initDB } from './db.mjs';

// --- Bootstrap DB then start server ---
await initDB();

// --- Express + Socket.io Server ---
const app = express();

// CORS — allow all origins so the frontend can call the API
app.use((req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS,PUT,DELETE');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type,x-api-key,Authorization');
    if (req.method === 'OPTIONS') return res.sendStatus(204);
    next();
});

app.use(express.json());
app.use(routes);

const httpServer = http.createServer(app);
const io = new SocketIOServer(httpServer, { cors: { origin: '*' } });

io.on('connection', socket => {
    console.log(`[WS] Client connected: ${socket.id}`);
});

// --- BullMQ Worker: processes payment events from the queue ---
// Valkey/Redis connection — maxRetriesPerRequest must be null for BullMQ blocking commands
const connection = new Redis(process.env.REDIS_URL || 'redis://127.0.0.1:6379', {
    maxRetriesPerRequest: null,
    enableReadyCheck: false,
});

const worker = new Worker('NexusPayments', async job => {
    const { buyer, amount, txHash } = job.data;

    console.log(`[WORKER] Processing payment job | TX: ${txHash} | Buyer: ${buyer}`);

    // Provision the API key
    const apiKey = provisionAPIKey(buyer, amount);

    // Emit via WebSocket so the browser unlocks instantly (Atlas's proposal)
    io.emit(`key_provisioned_${buyer.toLowerCase()}`, { apiKey });

    console.log(`[WORKER] Key provisioned and emitted to buyer ${buyer}`);

    return { apiKey };
}, { connection, concurrency: 5 });

worker.on('completed', job => {
    console.log(`[WORKER] Job ${job.id} completed successfully.`);
});

worker.on('failed', (job, err) => {
    console.error(`[WORKER] Job ${job?.id} failed:`, err.message);
});

// --- Start Server ---
const PORT = process.env.PORT || 3001;
httpServer.listen(PORT, () => {
    console.log(`[NEXUS-SERVER] Running on port ${PORT}`);
    console.log(`[NEXUS-SERVER] Socket.io WebSocket active`);
    console.log(`[NEXUS-SERVER] BullMQ Worker listening for NexusPayments queue`);
});
