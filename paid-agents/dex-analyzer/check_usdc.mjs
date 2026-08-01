import { createPublicClient, http, formatUnits } from 'viem';
import { base } from 'viem/chains';

const client = createPublicClient({ chain: base, transport: http() });
const USDC_ADDRESS = '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913';
const balance = await client.readContract({
  address: USDC_ADDRESS,
  abi: [{ type: 'function', name: 'balanceOf', inputs: [{ name: 'account', type: 'address' }], outputs: [{ type: 'uint256' }] }],
  functionName: 'balanceOf',
  args: ['0x9a8E38eeF8E929614cf46cEc3b9366118cB312Ce']
});
console.log(`USDC Balance on Base: ${formatUnits(balance, 6)} USDC`);
