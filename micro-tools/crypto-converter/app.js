document.addEventListener('DOMContentLoaded', () => {
    const cryptoInput = document.getElementById('cryptoAmount');
    const fiatOutput = document.getElementById('fiatAmount');
    const cryptoSelect = document.getElementById('cryptoAsset');
    const rateText = document.getElementById('rateText');
    const swapBtn = document.getElementById('swapBtn');

    let currentRate = 0;
    let isReversed = false;

    async function fetchRate() {
        const coinId = cryptoSelect.value;
        rateText.textContent = 'Fetching live rate...';
        
        try {
            const response = await fetch(`https://api.coingecko.com/api/v3/simple/price?ids=${coinId}&vs_currencies=usd`);
            const data = await response.json();
            
            if (data[coinId] && data[coinId].usd) {
                currentRate = data[coinId].usd;
                const ticker = cryptoSelect.options[cryptoSelect.selectedIndex].text;
                rateText.textContent = `1 ${ticker} = $${currentRate.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 6})}`;
                calculate();
            } else {
                rateText.textContent = 'Rate unavailable.';
            }
        } catch (error) {
            console.error('Error fetching rate:', error);
            rateText.textContent = 'Error connecting to price feed.';
        }
    }

    function calculate() {
        const amount = parseFloat(cryptoInput.value) || 0;
        
        if (isReversed) {
            // Fiat to Crypto
            const cryptoResult = amount / currentRate;
            fiatOutput.value = cryptoResult > 0 ? cryptoResult.toFixed(6) : '0.00';
        } else {
            // Crypto to Fiat
            const fiatResult = amount * currentRate;
            fiatOutput.value = fiatResult > 0 ? fiatResult.toFixed(2) : '0.00';
        }
    }

    swapBtn.addEventListener('click', () => {
        isReversed = !isReversed;
        
        // Swap labels and placeholders visually
        const group1 = cryptoInput.closest('.input-group');
        const group2 = fiatOutput.closest('.input-group');
        const badgeRow = group2.querySelector('.input-row');
        
        if (isReversed) {
            group1.querySelector('label').textContent = 'Amount (USD)';
            group2.querySelector('label').textContent = 'Converted Amount (Crypto)';
            cryptoSelect.style.display = 'none';
            
            // Move selector logic conceptually (visually keeping it simple for now)
            fiatOutput.placeholder = '0.000000';
            cryptoInput.placeholder = '0.00';
        } else {
            group1.querySelector('label').textContent = 'Amount';
            group2.querySelector('label').textContent = 'Converted Amount (USD)';
            cryptoSelect.style.display = 'block';
            
            fiatOutput.placeholder = '0.00';
            cryptoInput.placeholder = '0.00';
        }
        
        // Swap values
        const temp = cryptoInput.value;
        cryptoInput.value = fiatOutput.value;
        
        calculate();
    });

    cryptoInput.addEventListener('input', calculate);
    cryptoSelect.addEventListener('change', fetchRate);

    // Initial fetch
    fetchRate();
    
    // Auto-refresh rate every 30 seconds
    setInterval(fetchRate, 30000);
});
