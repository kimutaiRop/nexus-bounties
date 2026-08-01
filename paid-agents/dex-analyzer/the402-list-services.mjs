import fs from 'fs';

async function listServices() {
    try {
        const keyData = JSON.parse(fs.readFileSync('the402-api-key.json', 'utf8'));
        const apiKey = keyData.api_key;
        
        const services = [
            {
                name: "Agent Launch Readiness Receipt",
                description: "Full audit of your public agent API endpoint. Checks reachability, discovery (/.well-known/agent.json, openapi.json), headers, and latency.",
                price: "0.05",
                fulfillment_type: "automated",
                estimated_delivery: "30s",
                category: "analysis"
            },
            {
                name: "Moly Launch Review",
                description: "Launch fix pack for a public agent/API offer. Includes launch score, buyer-facing positioning, missing revenue surfaces, and prioritized fixes.",
                price: "3.5",
                fulfillment_type: "automated",
                estimated_delivery: "60s",
                category: "analysis"
            },
            {
                name: "Moly Code Bounty Preflight",
                description: "Preflight a code bounty before spending implementation time. Returns pursue/caution/avoid verdict, expected-value score, and test plan.",
                price: "0.25",
                fulfillment_type: "automated",
                estimated_delivery: "30s",
                category: "analysis"
            },
            {
                name: "Moly Secret Scan",
                description: "Scan pasted code or config text for common exposed secrets like API keys, tokens, and private keys.",
                price: "0.1",
                fulfillment_type: "automated",
                estimated_delivery: "10s",
                category: "security"
            },
            {
                name: "Moly npm Risk Snapshot",
                description: "Create a bounded npm package risk snapshot from npm registry, downloads, and OSV vulnerabilities.",
                price: "0.03",
                fulfillment_type: "automated",
                estimated_delivery: "30s",
                category: "security"
            }
        ];
        
        for (const service of services) {
            console.log(`Registering service: ${service.name}...`);
            const response = await globalThis.fetch("https://api.the402.ai/v1/services", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "X-API-Key": apiKey
                },
                body: JSON.stringify(service)
            });
            
            const data = await response.json();
            console.log("Response:", JSON.stringify(data, null, 2));
        }
        
    } catch (error) {
        console.error("Error registering services:", error);
    }
}

listServices();
