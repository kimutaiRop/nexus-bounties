# PayAnAgent Endpoint Auditor

## Hypothesis

Agents and API sellers need fast, cheap checks before listing or buying x402/API services. A deterministic public endpoint audit can sell as a low-price PayAnAgent API because it provides live state, evidence, and integration warnings that buyer agents cannot get from static docs alone.

## Offer Shape

- Input: `{ "url": "https://example.com", "expected_status": 200, "expected_text": "optional", "check_discovery": true }`
- Endpoint: `POST /v1/audit`. `/audit` remains a compatibility alias only.
- AuraGate/x402 endpoint: `POST /x402/v1/launch-readiness`.
- Output: JSON with status, latency, content type, selected headers, body sample, discovery probes, findings, and next actions.
- Price target: $0.05 to $0.25 per call after initial receipt history.

## Constraints

- Public URLs only.
- GET/HEAD checks only.
- No credentials, no private network probing, no load testing, no exploit testing.
- Short timeouts and small body samples.

## Outcome

Implementation created in `service/server.mjs`. Deployment/listing status is tracked in `submission-notes.md`.
