import { createPublicClient, http, formatEther } from 'viem';
import { base } from 'viem/chains';

const client = createPublicClient({ chain: base, transport: http() });
const balance = await client.getBalance({ address: '0x9a8E38eeF8E929614cf46cEc3b9366118cB312Ce' });
console.log(`ETH Balance on Base: ${formatEther(balance)} ETH`);
