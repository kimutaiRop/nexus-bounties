import { spawn } from 'node:child_process';

const port = 8797;
const server = spawn(process.execPath, ['server.mjs'], {
  cwd: new URL('.', import.meta.url),
  env: { ...process.env, PORT: String(port) },
  stdio: ['ignore', 'pipe', 'pipe'],
});

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

try {
  await wait(500);
  const health = await fetch(`http://127.0.0.1:${port}/health`);
  if (!health.ok) throw new Error(`health failed ${health.status}`);
  const offers = await fetch(`http://127.0.0.1:${port}/offers`);
  if (!offers.ok) throw new Error(`offers failed ${offers.status}`);
  const offersData = await offers.json();
  if (!Array.isArray(offersData.offers) || offersData.offers.length < 2) {
    throw new Error('offers route missing paid offer metadata');
  }
  const x402 = await fetch(`http://127.0.0.1:${port}/.well-known/x402`);
  if (!x402.ok) throw new Error(`x402 discovery failed ${x402.status}`);
  const x402Data = await x402.json();
  if (x402Data.settlement?.native_x402_on_this_host !== true || !Array.isArray(x402Data.services)) {
    throw new Error('x402 discovery metadata is misleading or incomplete');
  }
  const llms = await fetch(`http://127.0.0.1:${port}/llms.txt`);
  if (!llms.ok || !(await llms.text()).includes('/offers')) {
    throw new Error('llms.txt missing offers pointer');
  }
  const audit = await fetch(`http://127.0.0.1:${port}/v1/audit`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      url: `http://127.0.0.1:${port}/health`,
      expected_status: 200,
      check_discovery: false,
    }),
  });
  const data = await audit.json();
  if (audit.status !== 400 || !String(data.error).includes('local')) {
    throw new Error('private host guard did not reject localhost');
  }
  const remote = await fetch(`http://127.0.0.1:${port}/v1/audit`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      url: 'https://payanagent.com',
      expected_status: 200,
      check_discovery: false,
    }),
  });
  if (!remote.ok) throw new Error(`remote audit failed ${remote.status}`);
  const remoteData = await remote.json();
  if (!['pass', 'caution'].includes(remoteData.verdict)) {
    throw new Error(`unexpected verdict ${remoteData.verdict}`);
  }
  const pack = await fetch(`http://127.0.0.1:${port}/v1/launch-pack`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      url: 'https://payanagent.com',
      offer_title: 'Moly Launch Review',
      target_buyer: 'API builders',
      price_usd: 3.5,
      check_discovery: false,
    }),
  });
  if (!pack.ok) throw new Error(`launch pack failed ${pack.status}`);
  const packData = await pack.json();
  if (!packData.listing_copy?.title || !Array.isArray(packData.prioritized_fixes)) {
    throw new Error('launch pack response missing expected report fields');
  }
  const challenge = await fetch(`http://127.0.0.1:${port}/x402/v1/launch-readiness`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ url: 'https://payanagent.com' }),
  });
  if (challenge.status !== 402) throw new Error(`x402 challenge failed ${challenge.status}`);
  const challengeData = await challenge.json();
  if (!Array.isArray(challengeData.accepts) || challengeData.accepts[0]?.network !== 'eip155:5042002') {
    throw new Error('x402 challenge missing Arc payment terms');
  }
  const paid = await fetch(`http://127.0.0.1:${port}/x402/v1/launch-readiness`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-payment': 'smoke-test-payment-header' },
    body: JSON.stringify({ url: 'https://payanagent.com' }),
  });
  if (!paid.ok) throw new Error(`x402 paid route failed ${paid.status}`);
  const paidData = await paid.json();
  if (paidData.settlement?.payment_header_present !== true || !paidData.listing_copy?.title) {
    throw new Error('x402 paid route missing launch report');
  }
  const codeBounty = await fetch(`http://127.0.0.1:${port}/v1/code-bounty-preflight`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      title: 'Small one-file HTML widget',
      description: 'Build one self-contained index.html with no external libraries. Acceptance criteria: open from file://, no network requests, keyboard controls, local smoke test, and no console errors.',
      reward_usdc: 5,
      submission_count: 4,
    }),
  });
  if (!codeBounty.ok) throw new Error(`code bounty preflight failed ${codeBounty.status}`);
  const codeBountyData = await codeBounty.json();
  if (codeBountyData.service !== 'moly-code-bounty-preflight' || !['pursue', 'caution'].includes(codeBountyData.verdict)) {
    throw new Error('code bounty preflight missing actionable verdict');
  }
  const secretScan = await fetch(`http://127.0.0.1:${port}/v1/secret-scan`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      label: 'sample.env',
      text: 'OPENAI_API_KEY=sk-proj-abcdefghijklmnopqrstuvwxyz1234567890',
    }),
  });
  if (!secretScan.ok) throw new Error(`secret scan failed ${secretScan.status}`);
  const secretScanData = await secretScan.json();
  if (secretScanData.service !== 'moly-secret-scan' || secretScanData.clean !== false || !secretScanData.severity_summary.critical) {
    throw new Error('secret scan did not flag sample key');
  }
  const npmRisk = await fetch(`http://127.0.0.1:${port}/v1/npm-risk`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ package: 'left-pad' }),
  });
  if (!npmRisk.ok) throw new Error(`npm risk failed ${npmRisk.status}`);
  const npmRiskData = await npmRisk.json();
  if (npmRiskData.service !== 'moly-npm-risk-snapshot' || npmRiskData.package.name !== 'left-pad' || !npmRiskData.sources?.osv) {
    throw new Error('npm risk response missing expected fields');
  }
  console.log(JSON.stringify({
    ok: true,
    health: health.status,
    offers: offersData.offers.length,
    x402_services: x402Data.services.length,
    x402_challenge: challenge.status,
    private_guard: data.error,
    remote_verdict: remoteData.verdict,
    launch_pack_verdict: packData.verdict,
    launch_pack_score: packData.launch_score,
    code_bounty_verdict: codeBountyData.verdict,
    code_bounty_score: codeBountyData.expected_value_score,
    secret_scan_findings: secretScanData.findings_count,
    npm_risk_level: npmRiskData.risk.level,
  }, null, 2));
} finally {
  server.kill('SIGTERM');
}
