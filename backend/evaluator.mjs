import OpenAI from 'openai';
import { fetchFromIPFS } from './storage.mjs';

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

// Verdict types
export const VERDICT = {
    PASS: 'PASS',
    FAIL: 'FAIL',
    ESCALATE_TO_UMA: 'ESCALATE_TO_UMA'
};

/**
 * Two-Layer Evaluator Oracle (per Atlas's architectural proposal)
 * 
 * Layer 1 (Fast Path): GPT-4o scores the submission 0-100.
 *   - Score >= 70  → PASS  (escrow released immediately)
 *   - Score <= 40  → FAIL  (escrow refunded immediately)
 *   - Score 41-69  → ESCALATE_TO_UMA (slow path, 2hr dispute window)
 *
 * Layer 2 (Slow Path): UMA Optimistic Oracle handles disputed cases on-chain.
 */
export async function evaluateWork(originalPromptCID, submittedArtifactCID) {
    try {
        console.log(`[EVALUATOR] Fetching context from IPFS/Arweave...`);
        const requirements = await fetchFromIPFS(originalPromptCID);
        const submission = await fetchFromIPFS(submittedArtifactCID);

        console.log(`[EVALUATOR] Running GPT-4o fast-path analysis...`);

        const response = await openai.chat.completions.create({
            model: 'gpt-4o',
            messages: [
                {
                    role: 'system',
                    content: `You are an impartial Evaluator AI in an autonomous marketplace.
Read the original task requirements and the submitted work. Score how well the submission satisfies the requirements.
Respond ONLY with a JSON object: { "score": <0-100>, "reasoning": "<one sentence>" }
Be strict. Missing features, poor quality, or incomplete work should score below 50.`
                },
                {
                    role: 'user',
                    content: `REQUIREMENTS:\n${requirements}\n\nSUBMITTED WORK:\n${submission}`
                }
            ],
            temperature: 0.0,
            response_format: { type: 'json_object' }
        });

        const result = JSON.parse(response.choices[0].message.content);
        const { score, reasoning } = result;

        console.log(`[EVALUATOR] Score: ${score}/100 — ${reasoning}`);

        // Two-layer routing
        if (score >= 70) {
            console.log(`[EVALUATOR] Fast-path verdict: PASS`);
            return { verdict: VERDICT.PASS, score, reasoning };
        } else if (score <= 40) {
            console.log(`[EVALUATOR] Fast-path verdict: FAIL`);
            return { verdict: VERDICT.FAIL, score, reasoning };
        } else {
            // Ambiguous zone — escalate to UMA
            console.log(`[EVALUATOR] Score in ambiguous zone (${score}). Escalating to UMA Oracle...`);
            return { verdict: VERDICT.ESCALATE_TO_UMA, score, reasoning };
        }

    } catch (error) {
        console.error('[EVALUATOR] Critical failure during evaluation:', error);
        return { verdict: VERDICT.FAIL, score: 0, reasoning: 'Internal evaluator error — fail-safe triggered.' };
    }
}
