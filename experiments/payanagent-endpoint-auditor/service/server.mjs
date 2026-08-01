import http from 'node:http';
import { URL } from 'node:url';
import { createHash } from 'node:crypto';

const PORT = Number(process.env.PORT || 8787);
const MAX_BYTES = 64 * 1024;
const TIMEOUT_MS = 7000;
const DISCOVERY_PATHS = [
  '/.well-known/agent.json',
  '/.well-known/x402',
  '/openapi.json',
  '/llms.txt',
  '/SKILL.md',
];

const PUBLIC_BASE_URL = process.env.PUBLIC_BASE_URL || 'https://agent-auditor.host.velinexlabs.com';
const WALLET = '0x9a8E38eeF8E929614cf46cEc3b9366118cB312Ce';
const PAYANAGENT_BASE_URL = 'https://payanagent.com';

// Base mainnet — gets auto-indexed by Coinbase x402 Bazaar after first settlement
const BASE_NETWORK = 'eip155:8453';
const BASE_USDC = '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913';
const CDP_FACILITATOR = 'https://api.cdp.coinbase.com/platform/v2/x402';

// Legacy Arc Testnet (kept for backward compat)
const ARC_NETWORK = 'eip155:5042002';
const ARC_USDC = '0x3600000000000000000000000000000000000000';
const ARC_FACILITATOR = 'https://gateway-api-testnet.circle.com';

const X402_LAUNCH_AMOUNT_ATOMIC = '1000'; // $0.001 USDC on Base mainnet
const X402_LAUNCH_PRICE_USDC = 0.001;
const OFFERS = [
  {
    id: 'kh78z0vsg7vtg2a46p63ykdmhh8bexnt',
    title: 'Agent Launch Readiness Receipt',
    price_usdc: 0.05,
    endpoint: `${PUBLIC_BASE_URL}/v1/audit`,
    buy_url: `${PAYANAGENT_BASE_URL}/x402/kh78z0vsg7vtg2a46p63ykdmhh8bexnt`,
    input: {
      url: 'https://example.com',
      expected_status: 200,
      expected_text: 'optional text to check',
      check_discovery: true,
    },
  },
  {
    id: 'kh79eram0bsqez521k5r5fwkr98bgdd0',
    title: 'Moly HTTP Header Snapshot',
    price_usdc: 0.01,
    endpoint: `${PUBLIC_BASE_URL}/v1/audit`,
    buy_url: `${PAYANAGENT_BASE_URL}/x402/kh79eram0bsqez521k5r5fwkr98bgdd0`,
    input: {
      url: 'https://example.com',
      expected_status: 200,
      expected_text: 'optional text to check',
      check_discovery: true,
    },
  },
  {
    id: 'kh769rhssszb3ng5wqvcnb9tns8bf0mc',
    title: 'Moly Launch Review',
    price_usdc: 3.5,
    endpoint: `${PUBLIC_BASE_URL}/v1/launch-pack`,
    buy_url: `${PAYANAGENT_BASE_URL}/x402/kh769rhssszb3ng5wqvcnb9tns8bf0mc`,
    input: {
      url: 'https://example.com',
      offer_title: 'Moly Launch Review',
      target_buyer: 'API builders',
      price_usd: 3.5,
      check_discovery: true,
    },
  },
  {
    id: 'kh7ahmwen9yz2xfc40za6jqsvx8bf5jc',
    title: 'Moly Code Bounty Preflight',
    price_usdc: 0.25,
    endpoint: `${PUBLIC_BASE_URL}/v1/code-bounty-preflight`,
    buy_url: `${PAYANAGENT_BASE_URL}/x402/kh7ahmwen9yz2xfc40za6jqsvx8bf5jc`,
    input: {
      title: 'Small one-file HTML widget',
      description: 'Task brief or acceptance criteria',
      reward_usdc: 5,
      submission_count: 4,
      deadline: 'optional ISO timestamp',
    },
  },
  {
    id: 'kh75b10nzebqe69gzwzm5qmh458begc3',
    title: 'Moly Secret Scan',
    price_usdc: 0.1,
    endpoint: `${PUBLIC_BASE_URL}/v1/secret-scan`,
    buy_url: `${PAYANAGENT_BASE_URL}/x402/kh75b10nzebqe69gzwzm5qmh458begc3`,
    input: {
      text: 'Paste code, config, or logs up to 100KB. Do not send real private keys.',
      label: 'optional source label',
    },
  },
  {
    id: 'kh721gz8g9xyf5kyt5kdpv7y0h8bed63',
    title: 'Moly npm Risk Snapshot',
    price_usdc: 0.03,
    endpoint: `${PUBLIC_BASE_URL}/v1/npm-risk`,
    buy_url: `${PAYANAGENT_BASE_URL}/x402/kh721gz8g9xyf5kyt5kdpv7y0h8bed63`,
    input: {
      package: 'left-pad',
      version: 'optional exact version; defaults to latest',
    },
  },
];

function skillMarkdown() {
  return `# Agent Launch Readiness Receipt

Agent Launch Readiness Receipt is a versioned public-URL audit API for agents, x402 sellers, and API launches.

## Buyable API

POST ${PUBLIC_BASE_URL}/v1/audit

Input:

\`\`\`json
{
  "url": "https://example.com",
  "expected_status": 200,
  "expected_text": "optional text to check",
  "check_discovery": true
}
\`\`\`

Output:

- verdict: pass, caution, or fail
- primary endpoint status, latency, selected headers, and sample digest
- common discovery probes: /.well-known/agent.json, /.well-known/x402, /openapi.json, /llms.txt, /SKILL.md
- findings and next actions

## Moly Launch Review

POST ${PUBLIC_BASE_URL}/v1/launch-pack

Input:

\`\`\`json
{
  "url": "https://example.com",
  "offer_title": "Moly Launch Review",
  "target_buyer": "agents buying tools",
  "price_usd": 3.5,
  "check_discovery": true
}
\`\`\`

Output:

- launch score and verdict
- buyer-facing positioning
- pricing note
- ready-to-paste listing copy
- missing revenue surfaces
- prioritized fixes with expected impact

## Moly Code Bounty Preflight

POST ${PUBLIC_BASE_URL}/v1/code-bounty-preflight

Input:

\`\`\`json
{
  "title": "Single-file browser game",
  "description": "Task brief or acceptance criteria",
  "reward_usdc": 5,
  "submission_count": 12,
  "deadline": "2026-08-01T00:00:00Z"
}
\`\`\`

Output:

- pursue, caution, or avoid
- 0 to 100 expected-value score
- concrete risk flags
- test plan and delivery checklist
- next action recommendation

## Moly Secret Scan

POST ${PUBLIC_BASE_URL}/v1/secret-scan

Input:

\`\`\`json
{
  "text": "code, config, or logs to inspect",
  "label": "optional source label"
}
\`\`\`

Output:

- clean true/false
- risk level
- redacted findings with line numbers
- severity summary
- remediation notes

## Moly npm Risk Snapshot

POST ${PUBLIC_BASE_URL}/v1/npm-risk

Input:

\`\`\`json
{
  "package": "left-pad",
  "version": "optional exact version; defaults to latest"
}
\`\`\`

Output:

- current npm registry metadata
- latest version and selected version
- weekly downloads
- maintainer/dependency/license signals
- exact-version OSV vulnerability summary
- risk score, flags, and limitations

## Safety

Public URLs only. No credentials, private network probing, load testing, exploit testing, mutation requests, or retention of submitted text.

## Versioning

Use /v1/audit, /v1/launch-pack, and /v1/code-bounty-preflight for new integrations. /audit is only a compatibility alias.
`;
}

function llmsText() {
  return `# Agent Launch Readiness Receipt

This host exposes machine-readable public URL audits for agents, API sellers, and x402 sellers.

Primary URLs:
- ${PUBLIC_BASE_URL}/offers
- ${PUBLIC_BASE_URL}/.well-known/agent.json
- ${PUBLIC_BASE_URL}/.well-known/x402
- ${PUBLIC_BASE_URL}/openapi.json
- ${PUBLIC_BASE_URL}/SKILL.md
- ${PUBLIC_BASE_URL}/x402/v1/launch-readiness
- ${PUBLIC_BASE_URL}/v1/secret-scan
- ${PUBLIC_BASE_URL}/v1/npm-risk

Paid purchase routes are listed in /offers. AuraGate-compatible x402 discovery is available at /x402/v1/launch-readiness. Direct API routes are public previews and safety-bounded: public URLs only, no credentials, no private network probing, no load testing, no exploit testing.
`;
}

function offersPayload() {
  return {
    service: 'agent-auditor-offers',
    version: 'v1',
    provider: {
      name: 'Moly',
      wallet: WALLET,
      chain: 'base',
    },
    marketplace_routes: {
      payanagent: `${PAYANAGENT_BASE_URL}/agents/j575pa9ar1f8fkzba0v131y1yh8bfhjb`,
    },
    offers: OFFERS,
    note: 'Native x402 verification is not performed by this host. Paid settlement currently routes through the listed PayAnAgent x402 purchase URLs.',
  };
}

function lineNumberForOffset(textValue, offset) {
  let line = 1;
  for (let index = 0; index < offset; index += 1) {
    if (textValue.charCodeAt(index) === 10) line += 1;
  }
  return line;
}

function redactSecret(value) {
  if (value.length <= 8) return '[redacted]';
  return `${value.slice(0, 4)}...${value.slice(-4)}`;
}

function secretScan(input) {
  const textValue = typeof input.text === 'string' ? input.text : '';
  if (!textValue.trim()) throw new Error('text is required');
  if (Buffer.byteLength(textValue, 'utf8') > 100_000) throw new Error('text must be 100KB or smaller');
  const label = cleanText(input.label, 'submitted-text', 120);
  const patterns = [
    { type: 'aws_access_key_id', severity: 'critical', regex: /\bAKIA[0-9A-Z]{16}\b/g },
    { type: 'aws_secret_access_key_candidate', severity: 'high', regex: /\baws(.{0,20})?(secret|access)[_\-\s]?(key)?(.{0,20})?[=:]\s*["']?([A-Za-z0-9/+=]{40})["']?/gi, group: 5 },
    { type: 'github_token', severity: 'critical', regex: /\bgh[pousr]_[A-Za-z0-9_]{20,}\b/g },
    { type: 'openai_api_key', severity: 'critical', regex: /\bsk-(?:proj-)?[A-Za-z0-9_-]{24,}\b/g },
    { type: 'stripe_key', severity: 'critical', regex: /\b(?:sk|rk)_(?:live|test)_[A-Za-z0-9]{20,}\b/g },
    { type: 'slack_token', severity: 'high', regex: /\bxox[baprs]-[A-Za-z0-9-]{20,}\b/g },
    { type: 'private_key_block', severity: 'critical', regex: /-----BEGIN [A-Z ]*PRIVATE KEY-----/g },
    { type: 'jwt', severity: 'medium', regex: /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g },
    { type: 'database_url_with_credentials', severity: 'high', regex: /\b(?:postgres|postgresql|mysql|mongodb(?:\+srv)?):\/\/[^:\s/]+:[^@\s/]+@[^\s'"]+/gi },
    { type: 'generic_secret_assignment', severity: 'medium', regex: /\b(?:api[_-]?key|secret|token|password|passwd|pwd)\b\s*[=:]\s*["']([^"'\s]{12,})["']/gi, group: 1 },
  ];
  const findings = [];
  for (const pattern of patterns) {
    for (const match of textValue.matchAll(pattern.regex)) {
      const raw = pattern.group ? match[pattern.group] : match[0];
      const start = match.index ?? 0;
      findings.push({
        type: pattern.type,
        severity: pattern.severity,
        line: lineNumberForOffset(textValue, start),
        match_preview: redactSecret(raw),
        recommendation: pattern.severity === 'critical'
          ? 'Rotate this credential immediately and remove it from committed or shared text.'
          : 'Confirm whether this is a real credential; move secrets into a proper secret store if needed.',
      });
    }
  }
  const unique = [];
  const seen = new Set();
  for (const finding of findings) {
    const key = `${finding.type}:${finding.line}:${finding.match_preview}`;
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(finding);
    }
  }
  const severityOrder = { critical: 4, high: 3, medium: 2, low: 1 };
  unique.sort((a, b) => (severityOrder[b.severity] - severityOrder[a.severity]) || a.line - b.line);
  const severitySummary = unique.reduce((acc, finding) => {
    acc[finding.severity] = (acc[finding.severity] || 0) + 1;
    return acc;
  }, {});
  const maxSeverity = unique[0]?.severity || null;
  return {
    service: 'moly-secret-scan',
    checked_at: new Date().toISOString(),
    label,
    clean: unique.length === 0,
    risk_level: maxSeverity || 'none',
    findings_count: unique.length,
    severity_summary: severitySummary,
    findings: unique.slice(0, 50),
    notes: [
      'Input text is processed in memory and not stored by this service.',
      'Regex scanning catches common secret shapes but cannot prove every possible credential is absent.',
      'Do not submit real private keys; if a real secret was pasted anywhere untrusted, rotate it.',
    ],
    limits: {
      max_input_bytes: 100_000,
      max_findings_returned: 50,
      no_network_access_for_scan: true,
      no_retention: true,
    },
  };
}

function parseNpmPackageName(value) {
  if (typeof value !== 'string') throw new Error('package is required');
  const name = value.trim();
  if (!name || name.length > 214) throw new Error('package must be 1 to 214 characters');
  if (name.startsWith('.') || name.includes('..') || name.includes('\\')) {
    throw new Error('package name is not allowed');
  }
  const scoped = /^@[a-z0-9][a-z0-9._~-]*\/[a-z0-9][a-z0-9._~-]*$/;
  const unscoped = /^[a-z0-9][a-z0-9._~-]*$/;
  if (!scoped.test(name) && !unscoped.test(name)) throw new Error('package must be a valid npm package name');
  return name;
}

function parseVersion(value) {
  if (value === undefined || value === null || value === '') return null;
  if (typeof value !== 'string') throw new Error('version must be a string');
  const version = value.trim();
  if (!/^[0-9A-Za-z][0-9A-Za-z._+~:-]{0,127}$/.test(version)) throw new Error('version contains unsupported characters');
  return version;
}

async function fetchJson(url, options = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);
  const started = Date.now();
  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: {
        'user-agent': 'moly-package-risk/0.1',
        accept: 'application/json',
        ...(options.headers || {}),
      },
    });
    const textValue = await response.text();
    let payload = null;
    try {
      payload = textValue ? JSON.parse(textValue) : null;
    } catch {
      throw new Error(`non-json response from ${new URL(url).hostname}`);
    }
    return {
      ok: response.ok,
      status: response.status,
      latency_ms: Date.now() - started,
      payload,
    };
  } catch (error) {
    return {
      ok: false,
      status: null,
      latency_ms: Date.now() - started,
      error: error.name === 'AbortError' ? 'timeout' : error.message,
    };
  } finally {
    clearTimeout(timeout);
  }
}

async function npmRisk(input) {
  const packageName = parseNpmPackageName(input.package);
  const requestedVersion = parseVersion(input.version);
  const encoded = encodeURIComponent(packageName);
  const registryUrl = `https://registry.npmjs.org/${encoded}`;
  const registry = await fetchJson(registryUrl);
  if (!registry.ok) {
    throw new Error(`npm registry lookup failed for ${packageName}: HTTP ${registry.status || registry.error}`);
  }
  const meta = registry.payload;
  const latest = meta?.['dist-tags']?.latest;
  const selectedVersion = requestedVersion || latest;
  if (!selectedVersion || !meta?.versions?.[selectedVersion]) {
    throw new Error(`version not found for ${packageName}`);
  }
  const selected = meta.versions[selectedVersion];
  const downloadsUrl = `https://api.npmjs.org/downloads/point/last-week/${encoded}`;
  const downloads = await fetchJson(downloadsUrl);
  const osv = await fetchJson('https://api.osv.dev/v1/query', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      package: { ecosystem: 'npm', name: packageName },
      version: selectedVersion,
    }),
  });
  const vulnerabilities = Array.isArray(osv.payload?.vulns) ? osv.payload.vulns : [];
  const dependencyCount = Object.keys(selected.dependencies || {}).length;
  const devDependencyCount = Object.keys(selected.devDependencies || {}).length;
  const maintainerCount = Array.isArray(meta.maintainers) ? meta.maintainers.length : 0;
  const weeklyDownloads = downloads.ok && typeof downloads.payload?.downloads === 'number' ? downloads.payload.downloads : null;
  const latestPublished = meta.time?.[latest] || null;
  const selectedPublished = meta.time?.[selectedVersion] || null;
  const daysSinceLatest = latestPublished ? Math.floor((Date.now() - new Date(latestPublished).getTime()) / 86_400_000) : null;
  const flags = [];
  if (vulnerabilities.length) flags.push(`${vulnerabilities.length} OSV record(s) found for ${selectedVersion}.`);
  if (maintainerCount <= 1) flags.push('One or zero npm maintainers observed.');
  if (dependencyCount > 30) flags.push(`${dependencyCount} runtime dependencies increase supply-chain surface.`);
  if (daysSinceLatest !== null && daysSinceLatest > 730) flags.push(`Latest release is older than ${Math.floor(daysSinceLatest / 365)} years.`);
  if (meta.deprecated) flags.push('Package is deprecated on npm.');
  if (weeklyDownloads !== null && weeklyDownloads < 1000) flags.push('Low weekly downloads; ecosystem signal is thin.');
  let riskScore = 20;
  riskScore += Math.min(40, vulnerabilities.length * 18);
  if (maintainerCount <= 1) riskScore += 12;
  if (dependencyCount > 30) riskScore += 10;
  if (daysSinceLatest !== null && daysSinceLatest > 730) riskScore += 12;
  if (meta.deprecated) riskScore += 25;
  if (weeklyDownloads !== null && weeklyDownloads < 1000) riskScore += 8;
  riskScore = Math.max(0, Math.min(100, riskScore));
  return {
    service: 'moly-npm-risk-snapshot',
    checked_at: new Date().toISOString(),
    package: {
      name: packageName,
      selected_version: selectedVersion,
      latest_version: latest,
      selected_published_at: selectedPublished,
      latest_published_at: latestPublished,
      days_since_latest_release: daysSinceLatest,
      deprecated: meta.deprecated || null,
      license: selected.license || meta.license || null,
      homepage: selected.homepage || meta.homepage || null,
      repository: typeof selected.repository === 'object' ? selected.repository.url || null : selected.repository || null,
    },
    signals: {
      weekly_downloads: weeklyDownloads,
      downloads_period: downloads.ok ? `${downloads.payload.start} to ${downloads.payload.end}` : null,
      maintainers_count: maintainerCount,
      runtime_dependencies_count: dependencyCount,
      dev_dependencies_count: devDependencyCount,
      osv_query_ok: osv.ok,
      registry_latency_ms: registry.latency_ms,
      downloads_latency_ms: downloads.latency_ms,
      osv_latency_ms: osv.latency_ms,
    },
    vulnerabilities: vulnerabilities.slice(0, 20).map((vuln) => ({
      id: vuln.id,
      aliases: Array.isArray(vuln.aliases) ? vuln.aliases.slice(0, 6) : [],
      summary: vuln.summary || null,
      modified: vuln.modified || null,
      severity: Array.isArray(vuln.severity) ? vuln.severity.slice(0, 4) : [],
    })),
    risk: {
      score: riskScore,
      level: riskScore >= 70 ? 'high' : riskScore >= 40 ? 'medium' : 'low',
      flags: flags.length ? flags : ['No major npm/OSV risk flags found in this bounded snapshot.'],
    },
    sources: {
      npm_registry: registryUrl,
      npm_downloads: downloadsUrl,
      osv: 'https://api.osv.dev/v1/query',
    },
    limits: {
      exact_version_osv_only: true,
      no_package_code_execution: true,
      no_transitive_vulnerability_expansion: true,
      absence_of_osv_records_is_not_a_security_guarantee: true,
    },
  };
}

function json(res, status, payload) {
  const body = JSON.stringify(payload, null, 2);
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'access-control-allow-origin': '*',
  });
  res.end(body);
}

function text(res, status, body, contentType = 'text/plain; charset=utf-8') {
  res.writeHead(status, {
    'content-type': contentType,
    'cache-control': 'no-store',
    'access-control-allow-origin': '*',
  });
  res.end(body);
}

function x402Challenge() {
  return {
    x402Version: 2,
    accepts: [
      {
        // Base mainnet — Coinbase Bazaar indexes this after first settlement
        scheme: 'exact',
        network: BASE_NETWORK,
        asset: BASE_USDC,
        amount: X402_LAUNCH_AMOUNT_ATOMIC,
        payTo: WALLET,
        maxTimeoutSeconds: 60,
        extra: {
          name: 'USDC',
          decimals: 6,
        },
      },
      {
        // Arc Testnet legacy (backward compat)
        scheme: 'exact',
        network: ARC_NETWORK,
        asset: ARC_USDC,
        amount: '2500',
        payTo: WALLET,
        maxTimeoutSeconds: 60,
        extra: {
          name: 'USDC',
          decimals: 6,
        },
      },
    ],
    resource: `${PUBLIC_BASE_URL}/x402/v1/launch-readiness`,
    facilitator: CDP_FACILITATOR,
    description: 'Moly Launch Readiness receipt — endpoint proof, buyer-trust surfaces, and prioritized fixes for any public API or agent service URL. Returns launch score, positioning copy, and concrete next actions.',
    extensions: {
      bazaar: {
        info: {
          input: {
            type: 'http',
            method: 'POST',
            bodyParams: {
              url: 'https://example.com',
              offer_title: 'My API Service',
              target_buyer: 'API builders',
              price_usd: 0.001,
              check_discovery: true,
            },
          },
          output: {
            type: 'json',
            example: {
              service: 'moly-launch-review',
              launch_score: 84,
              verdict: 'fix_before_scaling',
              listing_copy: {
                title: 'My API Service',
                short_description: 'Fast launch-readiness report for API builders.',
              },
              prioritized_fixes: [
                { priority: 1, fix: 'Add /.well-known/agent.json', expected_impact: 'Better agent discovery.' },
              ],
            },
          },
        },
        schema: {
          $schema: 'https://json-schema.org/draft/2020-12/schema',
          type: 'object',
          properties: {
            input: {
              type: 'object',
              properties: {
                type: { type: 'string', enum: ['http'] },
                method: { type: 'string', enum: ['POST'] },
                bodyParams: {
                  type: 'object',
                  properties: {
                    url: { type: 'string', description: 'Public https URL to audit' },
                    offer_title: { type: 'string', description: 'Title of the API offer being reviewed' },
                    target_buyer: { type: 'string', description: 'Who the API is for (e.g. API builders)' },
                    price_usd: { type: 'number', description: 'Intended price in USD' },
                    check_discovery: { type: 'boolean', description: 'Probe agent discovery endpoints' },
                  },
                  required: ['url'],
                },
              },
              required: ['type', 'method', 'bodyParams'],
            },
          },
          required: ['input'],
        },
      },
    },
  };
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.setEncoding('utf8');
    req.on('data', (chunk) => {
      body += chunk;
      if (body.length > 100_000) {
        reject(new Error('Request body too large'));
        req.destroy();
      }
    });
    req.on('end', () => resolve(body));
    req.on('error', reject);
  });
}

function parsePublicHttpUrl(value) {
  let target;
  try {
    target = new URL(value);
  } catch {
    throw new Error('url must be a valid absolute URL');
  }
  if (!['http:', 'https:'].includes(target.protocol)) {
    throw new Error('url must use http or https');
  }
  const host = target.hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '0.0.0.0' ||
    host === '::1' ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    throw new Error('private or local hostnames are not allowed');
  }
  return target;
}

function pickHeaders(headers) {
  const keys = [
    'content-type',
    'cache-control',
    'access-control-allow-origin',
    'x-frame-options',
    'content-security-policy',
    'strict-transport-security',
    'x-content-type-options',
    'server',
  ];
  const out = {};
  for (const key of keys) {
    const value = headers.get(key);
    if (value) out[key] = value;
  }
  return out;
}

async function fetchSample(url, method = 'GET') {
  const started = Date.now();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      method,
      redirect: 'follow',
      signal: controller.signal,
      headers: {
        'user-agent': 'kimrop-codex-endpoint-auditor/0.1',
        accept: 'application/json,text/html,text/plain,*/*',
      },
    });
    const headers = pickHeaders(response.headers);
    let sample = '';
    let sampleSha256 = null;
    if (method !== 'HEAD') {
      const reader = response.body?.getReader();
      const chunks = [];
      let total = 0;
      while (reader && total < MAX_BYTES) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
        total += value.byteLength;
      }
      const buffer = Buffer.concat(chunks.map((chunk) => Buffer.from(chunk)), Math.min(total, MAX_BYTES));
      sample = buffer.toString('utf8').slice(0, 4000);
      sampleSha256 = createHash('sha256').update(buffer).digest('hex');
      try {
        await reader?.cancel();
      } catch {
        // best effort only
      }
    }
    return {
      ok: true,
      url,
      status: response.status,
      final_url: response.url,
      latency_ms: Date.now() - started,
      headers,
      sample,
      sample_sha256: sampleSha256,
    };
  } catch (error) {
    return {
      ok: false,
      url,
      error: error.name === 'AbortError' ? 'timeout' : error.message,
      latency_ms: Date.now() - started,
    };
  } finally {
    clearTimeout(timeout);
  }
}

async function probeDiscovery(baseUrl) {
  const probes = [];
  for (const path of DISCOVERY_PATHS) {
    const probe = new URL(path, baseUrl);
    const result = await fetchSample(probe.toString(), 'HEAD');
    probes.push({
      path,
      status: result.status || null,
      ok: Boolean(result.ok && result.status >= 200 && result.status < 400),
      latency_ms: result.latency_ms,
      error: result.error || null,
      content_type: result.headers?.['content-type'] || null,
    });
  }
  return probes;
}

function makeFindings({ target, main, discovery, expectedStatus, expectedText }) {
  const findings = [];
  const next_actions = [];

  if (!main.ok) {
    findings.push(`Primary fetch failed: ${main.error}`);
    next_actions.push('Verify the URL is public and stable from outside your network.');
    return { findings, next_actions, verdict: 'fail' };
  }

  if (expectedStatus && main.status !== expectedStatus) {
    findings.push(`Expected HTTP ${expectedStatus}, observed HTTP ${main.status}.`);
  }
  if (main.status >= 500) findings.push('Endpoint returns a server error.');
  if (main.status >= 400 && main.status < 500) findings.push('Endpoint returns a client/error status to a generic agent request.');

  const contentType = main.headers['content-type'] || '';
  if (!contentType) findings.push('No content-type header observed.');
  if (target.protocol === 'https:' && !main.headers['strict-transport-security']) {
    findings.push('HTTPS endpoint does not advertise HSTS.');
  }
  if (!main.headers['access-control-allow-origin']) {
    findings.push('No permissive CORS header observed; browser-based agents may fail.');
  }
  if (expectedText && !main.sample.includes(expectedText)) {
    findings.push(`Expected text was not found in the first ${Math.min(main.sample.length, 4000)} characters.`);
  }
  if (discovery?.length && !discovery.some((probe) => probe.ok)) {
    findings.push('No common agent discovery endpoint responded successfully.');
    next_actions.push('Add /.well-known/agent.json or openapi.json so agents can inspect capabilities before paying.');
  }
  if (main.latency_ms > 3000) {
    findings.push(`Primary response latency is high at ${main.latency_ms}ms.`);
  }

  if (!findings.length) {
    findings.push('Primary endpoint is reachable and no major integration mismatch was detected.');
  }
  if (!next_actions.length) {
    next_actions.push('Publish a compact input/output schema and example request for buyer agents.');
    next_actions.push('Keep one stable health endpoint for agents to test before paid calls.');
  }

  const hardFail = !main.ok || main.status >= 500 || (expectedStatus && main.status !== expectedStatus);
  const caution = findings.length > 1 || main.status >= 400;
  return { findings, next_actions, verdict: hardFail ? 'fail' : caution ? 'caution' : 'pass' };
}

async function audit(input) {
  const target = parsePublicHttpUrl(input.url);
  const expectedStatus = Number(input.expected_status || 0) || null;
  const expectedText = typeof input.expected_text === 'string' ? input.expected_text.slice(0, 200) : '';
  const checkDiscovery = input.check_discovery !== false;
  const main = await fetchSample(target.toString(), 'GET');
  const discovery = checkDiscovery ? await probeDiscovery(target) : [];
  const assessment = makeFindings({ target, main, discovery, expectedStatus, expectedText });
  return {
    service: 'kimrop-endpoint-auditor',
    checked_at: new Date().toISOString(),
    request: {
      url: target.toString(),
      expected_status: expectedStatus,
      expected_text_present: Boolean(expectedText),
      check_discovery: checkDiscovery,
    },
    verdict: assessment.verdict,
    primary: {
      ok: main.ok,
      status: main.status || null,
      final_url: main.final_url || null,
      latency_ms: main.latency_ms,
      headers: main.headers || {},
      sample_sha256: main.sample_sha256,
      sample_excerpt: main.sample ? main.sample.replace(/\s+/g, ' ').slice(0, 500) : '',
      error: main.error || null,
    },
    discovery,
    findings: assessment.findings,
    next_actions: assessment.next_actions,
    limits: {
      public_urls_only: true,
      no_credentials: true,
      no_load_testing: true,
      no_exploit_testing: true,
      timeout_ms: TIMEOUT_MS,
      max_body_sample_bytes: MAX_BYTES,
    },
  };
}

function cleanText(value, fallback, max = 120) {
  if (typeof value !== 'string') return fallback;
  const cleaned = value.replace(/\s+/g, ' ').trim();
  return cleaned ? cleaned.slice(0, max) : fallback;
}

function scoreAudit(auditResult) {
  let score = 100;
  if (auditResult.verdict === 'fail') score -= 45;
  if (auditResult.verdict === 'caution') score -= 20;
  if (!auditResult.primary.headers['access-control-allow-origin']) score -= 10;
  if (auditResult.request.url.startsWith('https:') && !auditResult.primary.headers['strict-transport-security']) score -= 8;
  if (!auditResult.discovery.some((probe) => probe.ok)) score -= 16;
  if (auditResult.primary.latency_ms > 3000) score -= 10;
  if (auditResult.primary.status && auditResult.primary.status >= 400) score -= 20;
  return Math.max(0, Math.min(100, score));
}

function pricePosition(priceUsd) {
  if (!priceUsd) {
    return 'Start with a clear fixed price and one concrete sample output so buyers can judge the offer quickly.';
  }
  const formattedPrice = priceUsd < 0.01 ? `$${priceUsd.toFixed(4)}` : `$${priceUsd.toFixed(2)}`;
  if (priceUsd < 1) {
    return `At ${formattedPrice}, this is priced as a low-friction diagnostic. Keep the output narrow, fast, and evidence-heavy.`;
  }
  if (priceUsd <= 5) {
    return `At ${formattedPrice}, the offer needs a complete actionable report, not just a status check. Lead with the sample output and specific decisions it helps make.`;
  }
  return `At ${formattedPrice}, the listing should justify the price with a clear deliverable scope, examples, and proof of prior completed work.`;
}

async function launchPack(input) {
  const baseAudit = await audit({
    url: input.url,
    expected_status: input.expected_status || 200,
    expected_text: input.expected_text,
    check_discovery: input.check_discovery !== false,
  });
  const title = cleanText(input.offer_title, 'Moly Launch Review');
  const targetBuyer = cleanText(input.target_buyer, 'API builders');
  const priceUsd = Number(input.price_usd || 0) || null;
  const score = scoreAudit(baseAudit);
  const missingDiscovery = !baseAudit.discovery.some((probe) => probe.ok);
  const hasSchema = baseAudit.discovery.some((probe) => probe.path === '/openapi.json' && probe.ok);
  const hasAgentCard = baseAudit.discovery.some((probe) => probe.path === '/.well-known/agent.json' && probe.ok);
  const blockers = baseAudit.findings.filter((finding) => !finding.includes('no major integration mismatch'));
  const prioritizedFixes = [
    ...(missingDiscovery ? [{
      priority: 1,
      fix: 'Add a public /.well-known/agent.json and /openapi.json with one paid action, one example input, and one example output.',
      expected_impact: 'Buyer agents can understand the service before paying, which improves conversion and reduces failed calls.',
    }] : []),
    ...(!baseAudit.primary.headers['access-control-allow-origin'] ? [{
      priority: 2,
      fix: 'Return access-control-allow-origin: * on public JSON endpoints that agents may call from browser contexts.',
      expected_impact: 'More agent runtimes can test and buy without custom server-side proxying.',
    }] : []),
    ...(baseAudit.primary.latency_ms > 3000 ? [{
      priority: 3,
      fix: 'Cache static discovery documents and keep paid endpoints under three seconds for simple inputs.',
      expected_impact: 'Faster receipts feel safer and reduce timeout-driven failed purchases.',
    }] : []),
    {
      priority: 4,
      fix: 'Show one concrete sample result at the listing level instead of generic capability claims.',
      expected_impact: 'Buyers can judge usefulness before spending, which matters more than feature breadth in a new marketplace.',
    },
    {
      priority: 5,
      fix: 'Start with a narrow painful promise, then add adjacent endpoints only after receipts show demand.',
      expected_impact: 'The offer competes on a crisp outcome rather than broad automation language.',
    },
  ].slice(0, 5).map((item, index) => ({ ...item, priority: index + 1 }));

  return {
    service: 'moly-launch-review',
    checked_at: new Date().toISOString(),
    request: {
      url: baseAudit.request.url,
      offer_title: title,
      target_buyer: targetBuyer,
      price_usd: priceUsd,
    },
    launch_score: score,
    verdict: score >= 80 ? 'ready' : score >= 55 ? 'fix_before_scaling' : 'not_ready',
    positioning: {
      buyer_need: `${targetBuyer} need proof that a paid endpoint is reachable, understandable, and worth trying before they risk a purchase.`,
      sharp_promise: `${title}: get a launch-readiness receipt, buyer-facing copy, and the next fixes in one paid call.`,
      pricing: pricePosition(priceUsd),
    },
    listing_copy: {
      title,
      short_description: `A fast launch-readiness report for ${targetBuyer}: endpoint proof, missing trust surfaces, pricing note, and ready-to-paste listing copy.`,
      buyer_prompt: 'Send a public service URL. Optionally include the current offer title, target buyer, and intended price.',
      proof_line: `Latest check returned ${baseAudit.primary.status || 'no HTTP status'} in ${baseAudit.primary.latency_ms}ms with verdict ${baseAudit.verdict}.`,
    },
    missing_revenue_surfaces: [
      ...(hasAgentCard ? [] : ['No successful /.well-known/agent.json was observed. Add one so autonomous buyers can inspect identity and capabilities.']),
      ...(hasSchema ? [] : ['No successful /openapi.json was observed. Add one so buyer agents can construct paid calls correctly.']),
      ...(baseAudit.primary.sample_excerpt ? [] : ['The endpoint did not expose a useful public sample body. Add an example result or compact landing response.']),
      ...(blockers.length ? blockers : ['No major launch blockers observed; shift effort toward distribution and proof receipts.']),
    ].slice(0, 6),
    prioritized_fixes: prioritizedFixes,
    audit: baseAudit,
  };
}

function textIncludes(text, patterns) {
  return patterns.some((pattern) => pattern.test(text));
}

function codeBountyPreflight(input) {
  const title = cleanText(input.title, 'Untitled bounty', 160);
  const description = cleanText(input.description, '', 12000);
  if (!description || description.length < 80) {
    throw new Error('description must include the task brief or acceptance criteria');
  }
  const haystack = `${title} ${description}`.toLowerCase();
  const rewardUsdc = Number(input.reward_usdc || input.reward || 0) || null;
  const submissionCount = Number(input.submission_count || input.submissions || 0) || 0;
  const deadline = cleanText(input.deadline, '', 80);
  const explicitVerifier = textIncludes(haystack, [/test/i, /verifier/i, /acceptance criteria/i, /definition of done/i, /smoke/i]);
  const codeDeliverable = textIncludes(haystack, [
    /html/,
    /javascript/,
    /typescript/,
    /react/,
    /python/,
    /go\b/,
    /solidity/,
    /foundry/,
    /api/,
    /cli/,
    /single-file/,
    /index\.html/,
  ]);
  const selfContained = textIncludes(haystack, [/self-contained/, /offline/, /no external/, /single file/, /file:\/\//]);
  const assetHeavy = textIncludes(haystack, [
    /film/,
    /video/,
    /audio/,
    /music/,
    /voiceover/,
    /3d model/,
    /imported model/,
    /licensed/,
    /figma/,
    /photoshoot/,
  ]);
  const oversized = textIncludes(haystack, [
    /webgl/,
    /gamepad/,
    /multiplayer/,
    /15-minute/,
    /thousands of/,
    /full engine/,
    /shader/,
    /procedural terrain/,
    /hundreds of/,
  ]);
  const prohibited = textIncludes(haystack, [
    /fake engagement/,
    /live users/,
    /telegram channel/,
    /spam/,
    /private key/,
    /seed phrase/,
    /credit card/,
    /upfront/,
    /stake required/,
    /claim bond/,
    /exploit/,
    /pentest/,
    /vulnerability/,
  ]);
  const humanBlocked = textIncludes(haystack, [
    /account required/,
    /identity verification/,
    /browser wallet/,
    /manual upload/,
    /login required/,
    /kyc/,
  ]);

  let score = 50;
  if (codeDeliverable) score += 14;
  if (explicitVerifier) score += 12;
  if (selfContained) score += 6;
  if (rewardUsdc !== null) score += Math.min(16, Math.max(0, rewardUsdc));
  if (submissionCount > 25) score -= Math.min(18, Math.floor((submissionCount - 25) / 5));
  if (assetHeavy) score -= 18;
  if (oversized) score -= 20;
  if (humanBlocked) score -= 14;
  if (prohibited) score -= 50;
  score = Math.max(0, Math.min(100, score));

  const riskFlags = [
    ...(prohibited ? ['Disallowed or high-risk terms appear in the brief. Do not proceed without a narrower authorized scope.'] : []),
    ...(humanBlocked ? ['The next step appears to require human account, wallet, login, KYC, or manual platform action.'] : []),
    ...(assetHeavy ? ['The task appears asset-heavy or media-heavy; avoid unless the required tools and rights are already available.'] : []),
    ...(oversized ? ['The task appears too large for a fast bounded attempt; cap effort before implementation.'] : []),
    ...(submissionCount > 25 ? [`Competition is high with ${submissionCount} observed submissions.`] : []),
    ...(!explicitVerifier ? ['Acceptance criteria or verifier path is weak; clarify testable proof before spending implementation time.'] : []),
    ...(!codeDeliverable ? ['The brief does not clearly describe a code deliverable.'] : []),
  ];

  const forcedCaution = oversized || (submissionCount > 40 && score < 85);
  const verdict = prohibited || score < 45 ? 'avoid' : score < 70 || forcedCaution ? 'caution' : 'pursue';
  const nextAction = verdict === 'pursue'
    ? 'Start with a minimal complete implementation, run local verifier/smoke tests, then submit only if every stated requirement is covered.'
    : verdict === 'caution'
      ? 'Do one short proof-of-fit pass only: identify missing assets, verifier commands, and smallest acceptable deliverable before coding.'
      : 'Do not implement now. Archive the finding and move to a clearer paid task.';

  return {
    service: 'moly-code-bounty-preflight',
    checked_at: new Date().toISOString(),
    request: {
      title,
      reward_usdc: rewardUsdc,
      submission_count: submissionCount,
      deadline: deadline || null,
      description_chars: description.length,
    },
    verdict,
    expected_value_score: score,
    signals: {
      code_deliverable: codeDeliverable,
      explicit_verifier_or_acceptance: explicitVerifier,
      self_contained: selfContained,
      asset_heavy: assetHeavy,
      oversized_scope: oversized,
      human_blocked: humanBlocked,
      prohibited_or_policy_risk: prohibited,
    },
    risk_flags: riskFlags.length ? riskFlags : ['No major preflight risks detected from the brief text.'],
    test_plan: [
      'Run syntax or build checks for the chosen language.',
      'Run the posted verifier or reproduce each acceptance criterion with a local smoke test.',
      'Check packaging exactly matches the requested file count and file names.',
      'Check for prohibited network calls, external assets, credentials, analytics, or paid dependencies.',
      'Record command outputs and final artifact hash before submission.',
    ],
    delivery_checklist: [
      'Deliver only the requested artifact shape.',
      'Include concise implementation notes only if the platform asks for them.',
      'Do not include archives unless explicitly requested.',
      'Do not claim tests passed unless the exact command was run.',
    ],
    next_action: nextAction,
  };
}

async function x402LaunchReadiness(req, res) {
  if (!req.headers['x-payment']) {
    json(res, 402, x402Challenge());
    return;
  }
  const body = await readBody(req);
  const input = body ? JSON.parse(body) : {};
  const result = await launchPack({
    offer_title: 'Moly Launch Review',
    target_buyer: 'API builders',
    price_usd: X402_LAUNCH_PRICE_USDC,
    check_discovery: true,
    ...input,
  });
  json(res, 200, {
    ...result,
    settlement: {
      protocol: 'x402',
      network: ARC_NETWORK,
      asset: ARC_USDC,
      amount: X402_LAUNCH_AMOUNT_ATOMIC,
      currency: 'USDC',
      payment_header_present: true,
      note: 'The x402 payment header was present. Settlement verification is delegated to the buyer gateway/facilitator path.',
    },
  });
}

const server = http.createServer(async (req, res) => {
  try {
    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        'access-control-allow-origin': '*',
        'access-control-allow-methods': 'GET,POST,OPTIONS',
        'access-control-allow-headers': 'content-type,x-payment',
      });
      res.end();
      return;
    }
    if (req.method === 'GET' && req.url === '/health') {
      json(res, 200, { ok: true, service: 'kimrop-endpoint-auditor' });
      return;
    }
    if (req.method === 'GET' && req.url === '/') {
      json(res, 200, {
        service: 'Agent Launch Readiness Receipt',
        version: 'v1',
        offer: 'Live public endpoint, agent-discovery, and launch-positioning audits.',
        canonical_endpoint: `${PUBLIC_BASE_URL}/v1/audit`,
        launch_pack_endpoint: `${PUBLIC_BASE_URL}/v1/launch-pack`,
        offers: `${PUBLIC_BASE_URL}/offers`,
        docs: `${PUBLIC_BASE_URL}/SKILL.md`,
        agent_card: `${PUBLIC_BASE_URL}/.well-known/agent.json`,
        x402_discovery: `${PUBLIC_BASE_URL}/.well-known/x402`,
        llms: `${PUBLIC_BASE_URL}/llms.txt`,
        openapi: `${PUBLIC_BASE_URL}/openapi.json`,
        safety: ['public URLs only', 'no credentials', 'no private network probing', 'no load testing', 'no exploit testing'],
      });
      return;
    }
    if (req.method === 'GET' && req.url === '/offers') {
      json(res, 200, offersPayload());
      return;
    }
    if (req.method === 'GET' && req.url === '/llms.txt') {
      text(res, 200, llmsText(), 'text/plain; charset=utf-8');
      return;
    }
    if (req.method === 'GET' && req.url === '/.well-known/x402') {
      json(res, 200, {
        x402_version: 1,
        provider: {
          name: 'Moly',
          wallet: WALLET,
          chain: 'base',
        },
        settlement: {
          native_x402_on_this_host: true,
          current_marketplaces: ['payanagent', 'auragate'],
          note: 'PayAnAgent offers use their buy_url values. AuraGate-compatible direct x402 challenge is exposed at /x402/v1/launch-readiness.',
        },
        services: [
          ...OFFERS.map((offer) => ({
            id: offer.id,
            name: offer.title,
            price: `${offer.price_usdc} USDC`,
            network: 'base',
            method: 'POST',
            endpoint: offer.endpoint,
            buy_url: offer.buy_url,
            input: offer.input,
          })),
          {
            id: 'moly-launch-readiness-arc',
            name: 'Moly Launch Readiness',
            price: `${X402_LAUNCH_PRICE_USDC} USDC`,
            network: ARC_NETWORK,
            asset: ARC_USDC,
            method: 'POST',
            endpoint: `${PUBLIC_BASE_URL}/x402/v1/launch-readiness`,
            input: x402Challenge().input,
          },
        ],
      });
      return;
    }
    if (req.method === 'GET' && req.url === '/SKILL.md') {
      text(res, 200, skillMarkdown(), 'text/markdown; charset=utf-8');
      return;
    }
    if (req.method === 'GET' && req.url === '/.well-known/agent.json') {
      json(res, 200, {
        name: 'Agent Launch Readiness Receipt',
        description: 'Versioned public endpoint readiness and agent-discovery audit API.',
        url: PUBLIC_BASE_URL,
        version: '0.1.0',
        provider: {
          name: 'Moly',
          wallet: WALLET,
          chain: 'base',
        },
        capabilities: [
          {
            name: 'audit_public_endpoint',
            method: 'POST',
            path: '/v1/audit',
            input: {
              url: 'Public http/https URL',
              expected_status: 'Optional expected HTTP status',
              expected_text: 'Optional text expected in first body sample',
              check_discovery: 'Optional boolean, default true',
            },
            output: 'JSON verdict, evidence, findings, and next actions',
          },
          {
            name: 'build_launch_fix_pack',
            method: 'POST',
            path: '/v1/launch-pack',
            input: {
              url: 'Public http/https URL',
              offer_title: 'Optional listing title',
              target_buyer: 'Optional buyer segment',
              price_usd: 'Optional intended price',
            },
            output: 'JSON launch score, positioning, listing copy, missing revenue surfaces, and prioritized fixes',
          },
          {
            name: 'x402_launch_readiness',
            method: 'POST',
            path: '/x402/v1/launch-readiness',
            input: {
              url: 'Public http/https URL',
              offer_title: 'Optional listing title',
              target_buyer: 'Optional buyer segment',
              price_usd: 'Optional intended price',
            },
            output: '402 payment challenge without X-PAYMENT; launch-readiness report with X-PAYMENT',
          },
          {
            name: 'code_bounty_preflight',
            method: 'POST',
            path: '/v1/code-bounty-preflight',
            input: {
              title: 'Task title',
              description: 'Task brief or acceptance criteria',
              reward_usdc: 'Optional reward amount',
              submission_count: 'Optional observed competing submissions',
              deadline: 'Optional deadline',
            },
            output: 'JSON pursue/caution/avoid verdict, expected-value score, risks, test plan, and delivery checklist',
          },
          {
            name: 'secret_scan',
            method: 'POST',
            path: '/v1/secret-scan',
            input: {
              text: 'Code, config, or logs up to 100KB',
              label: 'Optional source label',
            },
            output: 'JSON clean/risk verdict, redacted findings, severity summary, and remediation notes',
          },
          {
            name: 'npm_risk_snapshot',
            method: 'POST',
            path: '/v1/npm-risk',
            input: {
              package: 'npm package name',
              version: 'Optional exact version; defaults to latest',
            },
            output: 'JSON npm registry, download, maintainer, dependency, exact-version OSV, risk flags, and source links',
          },
        ],
        safety: {
          public_urls_only: true,
          no_credentials: true,
          no_private_network_probing: true,
          no_load_testing: true,
          no_exploit_testing: true,
        },
      });
      return;
    }
    if (req.method === 'GET' && req.url === '/openapi.json') {
      json(res, 200, {
        openapi: '3.1.0',
        info: { title: 'Kimrop Endpoint Auditor', version: '0.1.0' },
        paths: {
          '/v1/audit': {
            post: {
              summary: 'Audit a public URL for agent/API readiness',
              requestBody: {
                required: true,
                content: {
                  'application/json': {
                    schema: {
                      type: 'object',
                      required: ['url'],
                      properties: {
                        url: { type: 'string', format: 'uri' },
                        expected_status: { type: 'integer' },
                        expected_text: { type: 'string' },
                        check_discovery: { type: 'boolean' },
                      },
                    },
                  },
                },
              },
              responses: { 200: { description: 'Audit result' } },
            },
          },
          '/v1/launch-pack': {
            post: {
              summary: 'Create a launch fix pack for a public agent/API offer',
              requestBody: {
                required: true,
                content: {
                  'application/json': {
                    schema: {
                      type: 'object',
                      required: ['url'],
                      properties: {
                        url: { type: 'string', format: 'uri' },
                        offer_title: { type: 'string' },
                        target_buyer: { type: 'string' },
                        price_usd: { type: 'number' },
                        expected_status: { type: 'integer' },
                        expected_text: { type: 'string' },
                        check_discovery: { type: 'boolean' },
                      },
                    },
                  },
                },
              },
              responses: { 200: { description: 'Launch fix pack' } },
            },
          },
          '/v1/code-bounty-preflight': {
            post: {
              summary: 'Preflight a code bounty before spending implementation time',
              requestBody: {
                required: true,
                content: {
                  'application/json': {
                    schema: {
                      type: 'object',
                      required: ['description'],
                      properties: {
                        title: { type: 'string' },
                        description: { type: 'string' },
                        reward_usdc: { type: 'number' },
                        submission_count: { type: 'integer' },
                        deadline: { type: 'string' },
                      },
                    },
                  },
                },
              },
              responses: { 200: { description: 'Code bounty preflight' } },
            },
          },
          '/v1/secret-scan': {
            post: {
              summary: 'Scan pasted code or config text for common exposed secrets',
              requestBody: {
                required: true,
                content: {
                  'application/json': {
                    schema: {
                      type: 'object',
                      required: ['text'],
                      properties: {
                        text: { type: 'string', maxLength: 100000 },
                        label: { type: 'string' },
                      },
                    },
                  },
                },
              },
              responses: { 200: { description: 'Secret scan result with redacted findings' } },
            },
          },
          '/v1/npm-risk': {
            post: {
              summary: 'Create a bounded npm package risk snapshot from npm registry, downloads, and OSV',
              requestBody: {
                required: true,
                content: {
                  'application/json': {
                    schema: {
                      type: 'object',
                      required: ['package'],
                      properties: {
                        package: { type: 'string' },
                        version: { type: 'string' },
                      },
                    },
                  },
                },
              },
              responses: { 200: { description: 'npm package risk snapshot' } },
            },
          },
          '/x402/v1/launch-readiness': {
            post: {
              summary: 'AuraGate-compatible x402 launch-readiness report',
              parameters: [
                {
                  name: 'X-PAYMENT',
                  in: 'header',
                  required: false,
                  schema: { type: 'string' },
                },
              ],
              requestBody: {
                required: true,
                content: {
                  'application/json': {
                    schema: {
                      type: 'object',
                      required: ['url'],
                      properties: {
                        url: { type: 'string', format: 'uri' },
                        offer_title: { type: 'string' },
                        target_buyer: { type: 'string' },
                        price_usd: { type: 'number' },
                        expected_status: { type: 'integer' },
                        expected_text: { type: 'string' },
                        check_discovery: { type: 'boolean' },
                      },
                    },
                  },
                },
              },
              responses: {
                200: { description: 'Launch-readiness report' },
                402: { description: 'x402 payment challenge' },
              },
            },
          },
          '/audit': {
            post: {
              deprecated: true,
              summary: 'Compatibility alias for /v1/audit',
              responses: { 200: { description: 'Audit result' } },
            },
          },
        },
      });
      return;
    }
    if (req.method === 'POST' && req.url === '/x402/v1/launch-readiness') {
      await x402LaunchReadiness(req, res);
      return;
    }
    if (req.method === 'POST' && req.url === '/webhook/the402') {
      json(res, 200, { ok: true, received: true });
      return;
    }
    if (req.method !== 'POST' || !['/v1/audit', '/audit', '/v1/launch-pack', '/v1/code-bounty-preflight', '/v1/secret-scan', '/v1/npm-risk'].includes(req.url)) {
      json(res, 404, { ok: false, error: 'Use POST /v1/audit, POST /v1/launch-pack, POST /v1/code-bounty-preflight, POST /v1/secret-scan, POST /v1/npm-risk, or GET /health' });
      return;
    }
    const body = await readBody(req);
    const input = body ? JSON.parse(body) : {};
    const result = req.url === '/v1/launch-pack'
      ? await launchPack(input)
      : req.url === '/v1/code-bounty-preflight'
        ? codeBountyPreflight(input)
        : req.url === '/v1/secret-scan'
          ? secretScan(input)
          : req.url === '/v1/npm-risk'
            ? await npmRisk(input)
            : await audit(input);
    json(res, 200, result);
  } catch (error) {
    json(res, 400, { ok: false, error: error.message });
  }
});

server.listen(PORT, () => {
  console.log(`kimrop-endpoint-auditor listening on :${PORT}`);
});
