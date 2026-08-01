module.exports = {
    apps: [
        {
            name: 'nexus-api',
            script: './backend/server.mjs',
            interpreter: 'node',
            watch: false,
            instances: 1,
            autorestart: true,
            max_restarts: 10,
            restart_delay: 3000,
            env: {
                NODE_ENV: 'production',
                PORT: 3001,
                REDIS_URL: 'redis://127.0.0.1:6379'
                // OPENAI_API_KEY and ARWEAVE_KEY must be set on the server
            },
            error_file: '/var/log/nexus/api-error.log',
            out_file: '/var/log/nexus/api-out.log',
            log_date_format: 'YYYY-MM-DD HH:mm:ss'
        },
        {
            name: 'nexus-listener',
            script: './backend/listener.mjs',
            interpreter: 'node',
            watch: false,
            instances: 1,
            autorestart: true,
            max_restarts: 20,
            restart_delay: 5000,
            env: {
                NODE_ENV: 'production',
                REDIS_URL: 'redis://127.0.0.1:6379'
            },
            error_file: '/var/log/nexus/listener-error.log',
            out_file: '/var/log/nexus/listener-out.log',
            log_date_format: 'YYYY-MM-DD HH:mm:ss'
        }
    ]
};
