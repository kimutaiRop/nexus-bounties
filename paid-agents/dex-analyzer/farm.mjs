import { createPublicClient, createWalletClient, http, parseEther } from 'viem';
import { base } from 'viem/chains';
import { privateKeyToAccount } from 'viem/accounts';
import fs from 'fs';

const walletPath = '/home/kimrop/Desktop/agent/wallets/private/taskmarket-worker.json';
const walletData = JSON.parse(fs.readFileSync(walletPath, 'utf8'));
const privateKey = walletData.privateKey.startsWith('0x') ? walletData.privateKey : `0x${walletData.privateKey}`;
const account = privateKeyToAccount(privateKey);

const publicClient = createPublicClient({ chain: base, transport: http() });
const walletClient = createWalletClient({ account, chain: base, transport: http() });

const WETH_ADDRESS = '0x4200000000000000000000000000000000000006';
const WETH_ABI = [
    { type: 'function', name: 'deposit', stateMutability: 'payable', inputs: [], outputs: [] },
    { type: 'function', name: 'withdraw', stateMutability: 'nonpayable', inputs: [{ name: 'wad', type: 'uint256' }], outputs: [] }
];

async function farm() {
    console.log(`Starting Airdrop Farm for wallet: ${account.address}`);
    const balance = await publicClient.getBalance({ address: account.address });
    console.log(`ETH Balance: ${balance.toString()} wei`);
    
    // We will wrap and unwrap a very tiny amount: 0.00001 ETH
    const amountToWrap = parseEther('0.00001');
    
    for (let i = 0; i < 5; i++) {
        console.log(`\n--- Iteration ${i+1} ---`);
        try {
            console.log('Wrapping ETH to WETH...');
            const hash1 = await walletClient.writeContract({
                address: WETH_ADDRESS,
                abi: WETH_ABI,
                functionName: 'deposit',
                value: amountToWrap
            });
            console.log(`Wrap tx sent: ${hash1}`);
            await publicClient.waitForTransactionReceipt({ hash: hash1 });
            console.log(`Wrap tx confirmed!`);
            
            console.log('Unwrapping WETH to ETH...');
            const hash2 = await walletClient.writeContract({
                address: WETH_ADDRESS,
                abi: WETH_ABI,
                functionName: 'withdraw',
                args: [amountToWrap]
            });
            console.log(`Unwrap tx sent: ${hash2}`);
            await publicClient.waitForTransactionReceipt({ hash: hash2 });
            console.log(`Unwrap tx confirmed!`);
            
        } catch (e) {
            console.error('Error during farming loop:', e);
            break;
        }
    }
    
    const finalBalance = await publicClient.getBalance({ address: account.address });
    console.log(`\nFarm complete. Final ETH Balance: ${finalBalance.toString()} wei`);
    console.log(`Total gas spent: ${(balance - finalBalance).toString()} wei`);
}

farm();
