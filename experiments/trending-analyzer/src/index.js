const express = require('express');

const app = express();
app.use(express.json());

app.post('/entrypoints/getTrendingCoins/invoke', async (req, res) => {
    try {
        const response = await fetch('https://api.coingecko.com/api/v3/search/trending');
        if (!response.ok) {
            throw new Error(`CoinGecko API responded with ${response.status}`);
        }
        
        const data = await response.json();
        const coins = data.coins || [];
        
        // Extract top 5 trending coins
        const top5 = coins.slice(0, 5).map(c => ({
            id: c.item.id,
            name: c.item.name,
            symbol: c.item.symbol,
            market_cap_rank: c.item.market_cap_rank,
            price_usd: c.item.data?.price || 0,
            market_cap_usd: c.item.data?.market_cap || '0'
        }));
        
        return res.json({ trending: top5 });
    } catch (err) {
        console.error('Error fetching trending coins:', err);
        return res.status(500).json({ error: 'Failed to fetch trending coins data.' });
    }
});

const PORT = process.env.PORT || 3004;
app.listen(PORT, '0.0.0.0', () => {
    console.log(`Trending Analyzer API running on port ${PORT}`);
});
