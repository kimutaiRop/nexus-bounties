document.addEventListener('DOMContentLoaded', () => {
    const txHashInput = document.getElementById('txHash');
    const decodeBtn = document.getElementById('decodeBtn');
    const resultArea = document.getElementById('resultArea');
    const txData = document.getElementById('txData');
    const statusText = document.getElementById('statusText');

    decodeBtn.addEventListener('click', async () => {
        const hash = txHashInput.value.trim();

        if (!hash || !hash.startsWith('0x') || hash.length !== 66) {
            statusText.textContent = 'Invalid TX hash format.';
            statusText.style.color = '#ef4444';
            return;
        }

        try {
            statusText.textContent = 'Fetching from mainnet...';
            statusText.style.color = 'var(--text-muted)';
            decodeBtn.disabled = true;
            decodeBtn.textContent = 'Decoding...';

            const provider = new ethers.JsonRpcProvider('https://cloudflare-eth.com');
            const tx = await provider.getTransaction(hash);
            
            if (!tx) {
                throw new Error('Transaction not found on mainnet.');
            }

            const decodedObj = {
                hash: tx.hash,
                blockNumber: tx.blockNumber,
                from: tx.from,
                to: tx.to,
                value: ethers.formatEther(tx.value) + ' ETH',
                gasLimit: tx.gasLimit.toString(),
                gasPrice: tx.gasPrice ? ethers.formatUnits(tx.gasPrice, 'gwei') + ' gwei' : 'N/A',
                nonce: tx.nonce,
                chainId: tx.chainId.toString(),
                type: tx.type,
                dataLength: (tx.data.length - 2) / 2 + ' bytes'
            };

            txData.textContent = JSON.stringify(decodedObj, null, 2);
            resultArea.style.display = 'block';
            statusText.textContent = 'Decoded successfully.';
            statusText.style.color = '#f59e0b';

        } catch (error) {
            console.error(error);
            statusText.textContent = error.message || 'Error decoding transaction.';
            statusText.style.color = '#ef4444';
            resultArea.style.display = 'none';
        } finally {
            decodeBtn.disabled = false;
            decodeBtn.textContent = 'Decode Transaction';
        }
    });
});
