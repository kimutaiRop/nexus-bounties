# Wallet Tracking

Public wallet metadata can be tracked in `wallets/public-wallets.json`.

Never commit private keys, seed phrases, keystores, browser wallet exports, or recovery files. If a local wallet is generated for an experiment, store secrets only in `wallets/private/`, which is gitignored, and record only the public address here.

Create a local EVM/Base wallet:

```bash
npm run wallet:create -- taskmarket-worker "Taskmarket worker submissions"
```

The command prints only the public address. The private key is written under `wallets/private/` with file mode `600`.
