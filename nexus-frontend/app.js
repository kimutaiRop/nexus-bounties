const PAYWALL_ADDRESS = "0x0000000000000000000000000000000000000000"; // Updated after deploy
const USDC_ADDRESS = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913"; // Base USDC
const BACKEND_URL = "https://nexus-api.velinexlabs.com"; // Backend server URL

const PAYWALL_ABI = ["function payForAccess(uint256 amount) external"];
const ERC20_ABI  = ["function approve(address spender, uint256 amount) external returns (bool)"];

document.addEventListener('DOMContentLoaded', () => {
    const connectBtn = document.getElementById('connectBtn');
    const payBtn = document.getElementById('payBtn');
    const statusArea = document.getElementById('statusArea');
    const statusText = document.getElementById('statusText');
    const apiArea = document.getElementById('apiArea');
    const apiKeyDisplay = document.getElementById('apiKeyDisplay');

    let provider;
    let signer;

    connectBtn.addEventListener('click', async () => {
        if (typeof window.ethereum !== 'undefined') {
            try {
                await window.ethereum.request({ method: 'eth_requestAccounts' });
                provider = new ethers.BrowserProvider(window.ethereum);
                signer = await provider.getSigner();
                
                const network = await provider.getNetwork();
                if (network.chainId !== 8453n) { // Base Mainnet
                    alert("Please switch your wallet to the Base Mainnet.");
                    return;
                }

                const address = await signer.getAddress();
                connectBtn.style.display = 'none';
                payBtn.style.display = 'block';
                payBtn.textContent = `Pay 0.50 USDC from ${address.substring(0,6)}...`;
            } catch (error) {
                console.error(error);
                alert('Failed to connect wallet.');
            }
        } else {
            alert('Please install MetaMask or another Web3 wallet.');
        }
    });

    payBtn.addEventListener('click', async () => {
        try {
            payBtn.disabled = true;
            statusArea.style.display = 'block';
            
            // Step 1: Approve USDC
            statusText.textContent = "Step 1: Requesting USDC Approval...";
            statusText.style.color = "var(--text-muted)";
            const usdcContract = new ethers.Contract(USDC_ADDRESS, ERC20_ABI, signer);
            const tx1 = await usdcContract.approve(PAYWALL_ADDRESS, ACCESS_PRICE);
            await tx1.wait();

            // Step 2: Pay for Access
            statusText.textContent = "Step 2: Processing Payment...";
            const paywallContract = new ethers.Contract(PAYWALL_ADDRESS, PAYWALL_ABI, signer);
            const tx2 = await paywallContract.payForAccess();
            await tx2.wait();

            // Success
            statusText.textContent = "Payment Confirmed! Waiting for API Engine...";
            statusText.style.color = "#10b981";
            payBtn.style.display = 'none';
            apiArea.style.display = 'block';

            // Simulate WebSocket response (Placeholder)
            setTimeout(() => {
                apiKeyDisplay.textContent = "NX-" + crypto.randomUUID().toUpperCase();
            }, 3000);

        } catch (error) {
            console.error(error);
            statusText.textContent = "Transaction Failed or Cancelled.";
            statusText.style.color = "#ef4444";
            payBtn.disabled = false;
        }
    });
});
