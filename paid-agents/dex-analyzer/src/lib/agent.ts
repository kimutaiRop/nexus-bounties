import { z } from "zod";
import { createAgentApp } from "@lucid-agents/hono";
import serviceUi from "../../service-ui.config";
import { createAgent } from '@lucid-agents/core';
import { http } from '@lucid-agents/http';

const agent = await createAgent({
  name: process.env.AGENT_NAME ?? 'dex-analyzer',
  version: process.env.AGENT_VERSION ?? '0.1.0',
  description: process.env.AGENT_DESCRIPTION ?? 'DEX TVL & Volume Analyzer',
})
  .use(http({ servicePage: serviceUi }))
  .build();

const { app, addEntrypoint } = await createAgentApp(agent);

// 1. Free endpoint: Get top 5 DEXs by TVL
addEntrypoint({
  key: "getTopDexs",
  description: "Get top 5 Decentralized Exchanges by TVL (Free)",
  input: z.object({}),
  output: z.object({
    protocols: z.array(z.object({
      name: z.string(),
      tvl: z.number(),
      symbol: z.string()
    }))
  }),
  handler: async () => {
    const res = await fetch('https://api.llama.fi/protocols');
    const data = await res.json() as any[];
    const dexs = data.filter((p: any) => p.category === 'Dexes')
                     .sort((a, b) => b.tvl - a.tvl)
                     .slice(0, 5);
    
    return {
      output: {
        protocols: dexs.map(d => ({
          name: d.name,
          tvl: d.tvl,
          symbol: d.symbol
        }))
      },
      usage: { total_tokens: 0 }
    };
  }
});

// 2. Paid endpoint: Deep dive into a specific DEX
addEntrypoint({
  key: "getDexDetails",
  description: "Get deep historical TVL data for a specific DEX (Paid)",
  input: z.object({
    name: z.string().describe("The hyphen-separated name of the protocol (e.g. 'uniswap-v3')"),
  }),
  output: z.object({
    name: z.string(),
    currentTvl: z.number(),
    historicalData: z.array(z.object({
      date: z.string(),
      tvl: z.number()
    }))
  }),
  handler: async (ctx) => {
    const { name } = ctx.input;
    const res = await fetch(`https://api.llama.fi/protocol/${name.toLowerCase()}`);
    if (!res.ok) throw new Error("Protocol not found");
    const data = await res.json() as any;
    
    return {
      output: {
        name: data.name,
        currentTvl: data.tvl[data.tvl.length - 1]?.totalLiquidityUSD || 0,
        historicalData: data.tvl.slice(-30).map((t: any) => ({
          date: new Date(t.date * 1000).toISOString().split('T')[0],
          tvl: t.totalLiquidityUSD
        }))
      },
      usage: { total_tokens: 0 }
    };
  }
});

export { app };