import fs from 'fs';
import { ExactEvmSchemeV1 } from "@x402/evm/v1";
import { privateKeyToAccount } from "viem/accounts";

async function rotateKey() {
    try {
        const walletPath = '/home/kimrop/Desktop/agent/wallets/private/taskmarket-worker.json';
        const walletData = JSON.parse(fs.readFileSync(walletPath, 'utf8'));
        const privateKey = walletData.privateKey;
        const formattedKey = privateKey.startsWith('0x') ? privateKey : `0x${privateKey}`;
        const account = privateKeyToAccount(formattedKey);
        console.log(`Using wallet address: ${account.address}`);
        
        console.log("Calling POST https://api.the402.ai/v1/participants/rotate-key (initial)...");
        const initialResponse = await globalThis.fetch("https://api.the402.ai/v1/participants/rotate-key", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            }
        });
        
        const initialData = await initialResponse.json();
        if (initialResponse.status === 402) {
            console.log("Got 402, parsing requirement...");
            const requirement = initialData.accepts[0];
            
            const scheme = new ExactEvmSchemeV1(account);
            const x402Payload = await scheme.createPaymentPayload(1, requirement);
            
            const headerValue = Buffer.from(JSON.stringify(x402Payload)).toString("base64");
            
            console.log("Retrying with X-PAYMENT header...");
            const finalResponse = await globalThis.fetch("https://api.the402.ai/v1/participants/rotate-key", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "X-PAYMENT": headerValue
                }
            });
            
            const finalData = await finalResponse.json();
            console.log("Final Response:", JSON.stringify(finalData, null, 2));
            
            // Save API key
            if (finalData.api_key) {
               fs.writeFileSync('the402-api-key.json', JSON.stringify(finalData, null, 2));
               console.log("Saved API key to the402-api-key.json");
            }
        } else {
            console.log("Did not get 402. Response:", initialData);
        }
        
    } catch (error) {
        console.error("Error during rotate key:", error);
    }
}

rotateKey();
