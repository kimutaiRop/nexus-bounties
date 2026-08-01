document.addEventListener('DOMContentLoaded', () => {
    const networkSelect = document.getElementById('networkSelect');
    const walletAddressInput = document.getElementById('walletAddress');
    const checkBtn = document.getElementById('checkBtn');
    const resultArea = document.getElementById('resultArea');
    const balanceValue = document.getElementById('balanceValue');
    const balanceSymbol = document.getElementById('balanceSymbol');
    const statusText = document.getElementById('statusText');

    const SYMBOLS = {
        'https://cloudflare-eth.com': 'ETH',
        'https://mainnet.base.org': 'ETH',
        'https://polygon-rpc.com': 'MATIC'
    };

    checkBtn.addEventListener('click', async () => {
        const rpcUrl = networkSelect.value;
        const address = walletAddressInput.value.trim();
        const symbol = SYMBOLS[rpcUrl] || 'ETH';

        if (!address) {
            statusText.textContent = 'Please enter a wallet address.';
            statusText.style.color = '#ef4444';
            return;
        }

        try {
            // Basic sanity check
            if (!address.startsWith('0x') || address.length !== 42) {
                throw new Error('Invalid Ethereum address format.');
            }

            statusText.textContent = 'Querying blockchain...';
            statusText.style.color = 'var(--text-muted)';
            checkBtn.disabled = true;
            checkBtn.textContent = 'Checking...';

            const provider = new ethers.JsonRpcProvider(rpcUrl);
            const balanceWei = await provider.getBalance(address);
            const balanceEth = ethers.formatEther(balanceWei);

            balanceValue.textContent = parseFloat(balanceEth).toFixed(4);
            balanceSymbol.textContent = symbol;
            
            resultArea.style.display = 'block';
            statusText.textContent = 'Balance fetched successfully.';
            statusText.style.color = '#10b981';

        } catch (error) {
            console.error(error);
            statusText.textContent = error.message || 'Error fetching balance. Check address.';
            statusText.style.color = '#ef4444';
            resultArea.style.display = 'none';
        } finally {
            checkBtn.disabled = false;
            checkBtn.textContent = 'Check Balance';
        }
    });
});
