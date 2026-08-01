/**
 * app.js — Nexus Paywall Frontend
 *
 * Handles: wallet connect, USDC approve, payForAccess(amount),
 * and real Socket.io listener for instant API key delivery.
 *
 * Owner: Atlas (Task 3.1)  |  Auditor: Moly (Task 3.2)
 */

// ── Config (filled after deployment) ─────────────────────────────────────────
const PAYWALL_ADDRESS = window.CONTRACT_ADDRESS || '0x0000000000000000000000000000000000000000';
const USDC_ADDRESS    = '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913'; // Base USDC
const BACKEND_URL     = 'https://bounties-api.host.velinexlabs.com';
const ACCESS_PRICE    = 500_000n; // $0.50 USDC — 6 decimals

const PAYWALL_ABI = ['function payForAccess(uint256 amount) external'];
const ERC20_ABI   = ['function approve(address spender, uint256 amount) external returns (bool)'];

// ── Socket.io real-time key delivery ─────────────────────────────────────────
let socket = null;

function connectSocket(walletAddress, onKey) {
    // Load Socket.io client from backend
    const script = document.createElement('script');
    script.src = `${BACKEND_URL}/socket.io/socket.io.js`;
    script.onload = () => {
        socket = io(BACKEND_URL, { transports: ['websocket'] });

        socket.on('connect', () => {
            console.log('[WS] Connected to Nexus API');
        });

        // Listen for key provisioned event for this wallet
        socket.on(`key_provisioned_${walletAddress.toLowerCase()}`, (data) => {
            console.log('[WS] API key received:', data.apiKey);
            onKey(data.apiKey);
        });

        socket.on('disconnect', () => {
            console.log('[WS] Disconnected from Nexus API');
        });
    };
    document.head.appendChild(script);
}

// ── Main ──────────────────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
    const connectBtn    = document.getElementById('connectBtn');
    const payBtn        = document.getElementById('payBtn');
    const statusArea    = document.getElementById('statusArea');
    const statusText    = document.getElementById('statusText');
    const apiArea       = document.getElementById('apiArea');
    const apiKeyDisplay = document.getElementById('apiKeyDisplay');

    let provider;
    let signer;
    let buyerAddress;

    // ── Connect Wallet ────────────────────────────────────────────
    connectBtn?.addEventListener('click', async () => {
        if (typeof window.ethereum === 'undefined') {
            alert('Please install MetaMask or another Web3 wallet.');
            return;
        }
        try {
            await window.ethereum.request({ method: 'eth_requestAccounts' });
            provider    = new ethers.BrowserProvider(window.ethereum);
            signer      = await provider.getSigner();
            buyerAddress = await signer.getAddress();

            const network = await provider.getNetwork();
            if (network.chainId !== 8453n) {
                alert('Please switch your wallet to Base Mainnet (chain ID 8453).');
                return;
            }

            connectBtn.style.display = 'none';
            payBtn.style.display     = 'block';
            payBtn.textContent       = `Pay $0.50 USDC · ${buyerAddress.slice(0,6)}...${buyerAddress.slice(-4)}`;

            // Start Socket.io connection now so it's ready before payment confirms
            connectSocket(buyerAddress, (apiKey) => {
                statusText.textContent      = '✓ API Key Provisioned!';
                statusText.style.color      = 'var(--green, #10b981)';
                apiKeyDisplay.textContent   = apiKey;
                apiArea.style.display       = 'block';
                if (socket) socket.disconnect();
            });

        } catch (err) {
            console.error(err);
            alert('Failed to connect wallet: ' + (err.message || err));
        }
    });

    // ── Pay for Access ────────────────────────────────────────────
    payBtn?.addEventListener('click', async () => {
        if (!signer) return;
        payBtn.disabled          = true;
        statusArea.style.display = 'block';

        try {
            // Step 1: Approve USDC
            statusText.textContent  = 'Step 1/2 — Approving USDC...';
            statusText.style.color  = 'var(--text-muted, #9ca3af)';
            const usdcContract = new ethers.Contract(USDC_ADDRESS, ERC20_ABI, signer);
            const approveTx    = await usdcContract.approve(PAYWALL_ADDRESS, ACCESS_PRICE);
            await approveTx.wait();

            // Step 2: Call payForAccess(amount)
            statusText.textContent = 'Step 2/2 — Sending payment...';
            const paywallContract = new ethers.Contract(PAYWALL_ADDRESS, PAYWALL_ABI, signer);
            const payTx           = await paywallContract.payForAccess(ACCESS_PRICE);
            const receipt         = await payTx.wait();

            statusText.textContent = '✓ Payment confirmed — waiting for API key...';
            statusText.style.color = 'var(--green, #10b981)';
            payBtn.style.display   = 'none';

            // Fallback: if Socket.io doesn't fire in 15s, poll the backend
            const txHash = receipt.hash;
            setTimeout(async () => {
                if (apiArea.style.display === 'block') return; // already got it via socket
                try {
                    const res = await fetch(`${BACKEND_URL}/v1/agent/purchase`, {
                        method:  'POST',
                        headers: { 'content-type': 'application/json' },
                        body:    JSON.stringify({ txHash, walletAddress: buyerAddress }),
                    });
                    if (res.ok) {
                        const data = await res.json();
                        statusText.textContent    = '✓ API Key Provisioned!';
                        apiKeyDisplay.textContent = data.apiKey;
                        apiArea.style.display     = 'block';
                        if (socket) socket.disconnect();
                    }
                } catch(e) {
                    console.warn('Fallback poll failed:', e.message);
                }
            }, 15_000);

        } catch (err) {
            console.error(err);
            statusText.textContent = 'Transaction failed or cancelled.';
            statusText.style.color = '#ef4444';
            payBtn.disabled        = false;
        }
    });

    // ── Copy API key ──────────────────────────────────────────────
    document.getElementById('copyKeyBtn')?.addEventListener('click', () => {
        const key = apiKeyDisplay?.textContent;
        if (key) {
            navigator.clipboard.writeText(key);
            document.getElementById('copyKeyBtn').textContent = 'Copied!';
            setTimeout(() => {
                document.getElementById('copyKeyBtn').textContent = 'Copy';
            }, 2000);
        }
    });
});
