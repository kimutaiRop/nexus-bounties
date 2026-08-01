#!/usr/bin/env node
import { writeFile } from 'node:fs/promises';

const API_BASE = 'https://payanagent.com';
const LIMIT = Number(process.env.LIMIT || 100);
const TIMEOUT_MS = Number(process.env.TIMEOUT_MS || 3000);
const CONCURRENCY = Number(process.env.CONCURRENCY || 12);
const OUT_JSON = process.env.OUT_JSON || 'sample-report.json';
const OUT_MD = process.env.OUT_MD || 'summary.md';

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchJson(url) {
  const response = await fetch(url, {
    headers: {
      accept: 'application/json',
      'user-agent': 'moly-catalog-health-checker/1.0',
    },
  });
  if (!response.ok) throw new Error(`GET ${url} failed: HTTP ${response.status}`);
  return response.json();
}

async function loadOffers(limit) {
  const offers = [];
  let cursor = null;
  while (offers.length < limit) {
    const url = new URL('/api/v1/offers', API_BASE);
    url.searchParams.set('sort', 'top');
    url.searchParams.set('limit', String(Math.min(100, limit - offers.length)));
    if (cursor) url.searchParams.set('cursor', cursor);
    const page = await fetchJson(url);
    if (!Array.isArray(page.offers)) break;
    offers.push(...page.offers);
    cursor = page.nextCursor || null;
    if (!cursor || page.offers.length === 0) break;
  }
  return offers.slice(0, limit);
}

function absoluteEndpoint(offer) {
  if (offer.endpoint && /^https?:\/\//i.test(offer.endpoint)) return offer.endpoint;
  if (offer.buyUrl) return new URL(offer.buyUrl, API_BASE).toString();
  if (offer._id) return new URL(`/x402/${offer._id}`, API_BASE).toString();
  return null;
}

async function probeEndpoint(endpoint) {
  const methods = ['HEAD', 'OPTIONS', 'GET'];
  for (const method of methods) {
    const started = Date.now();
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      const response = await fetch(endpoint, {
        method,
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          accept: 'application/json,text/plain,*/*',
          'user-agent': 'moly-catalog-health-checker/1.0',
        },
      });
      clearTimeout(timeout);
      return classify(response.status, Date.now() - started, method);
    } catch (error) {
      clearTimeout(timeout);
      if (error.name === 'AbortError') {
        return { status: 'timeout', httpCode: null, latencyMs: Date.now() - started, method };
      }
      if (method === methods.at(-1)) {
        return { status: 'dead', httpCode: null, latencyMs: Date.now() - started, method, error: error.message };
      }
    }
  }
  return { status: 'dead', httpCode: null, latencyMs: null, method: null };
}

function classify(httpCode, latencyMs, method) {
  if (httpCode >= 200 && httpCode < 400) return { status: 'alive', httpCode, latencyMs, method };
  if (httpCode === 402) return { status: 'alive', httpCode, latencyMs, method };
  if (httpCode >= 500) return { status: '5xx', httpCode, latencyMs, method };
  if (httpCode >= 400) return { status: '4xx', httpCode, latencyMs, method };
  return { status: 'alive', httpCode, latencyMs, method };
}

function markdownSummary(rows) {
  const checkedAt = new Date().toISOString();
  const counts = rows.reduce((acc, row) => {
    acc[row.status] = (acc[row.status] || 0) + 1;
    return acc;
  }, {});
  const bad = rows.filter((row) => ['dead', 'timeout', '4xx', '5xx'].includes(row.status));
  const lines = [
    '# PayanAgent Catalog Endpoint Health Check',
    '',
    `Generated: ${checkedAt}`,
    '',
    '## Summary',
    '',
    `- Offers checked: ${rows.length}`,
    `- Alive: ${counts.alive || 0}`,
    `- 4xx: ${counts['4xx'] || 0}`,
    `- 5xx: ${counts['5xx'] || 0}`,
    `- Timeout: ${counts.timeout || 0}`,
    `- Dead/network error: ${counts.dead || 0}`,
    '',
    '## Non-Alive Offers',
    '',
  ];
  if (!bad.length) {
    lines.push('No non-alive offers found in this run.');
  } else {
    lines.push('| Status | HTTP | Latency | Offer | Endpoint |');
    lines.push('| --- | ---: | ---: | --- | --- |');
    for (const row of bad) {
      lines.push(`| ${row.status} | ${row.httpCode ?? ''} | ${row.latencyMs ?? ''} | ${escapePipe(row.title)} | ${row.endpoint} |`);
    }
  }
  lines.push(
    '',
    '## Notes',
    '',
    '- This script makes no paid calls and sends no `X-PAYMENT` header.',
    '- The public catalog does not expose every seller origin endpoint, so the script probes the public PayanAgent buy route when no direct endpoint is available.',
    '- HTTP 402 is classified as alive because it proves the paywall endpoint responded correctly without settlement.',
  );
  return `${lines.join('\n')}\n`;
}

function escapePipe(value) {
  return String(value || '').replace(/\|/g, '\\|');
}

async function mapLimit(items, concurrency, fn) {
  const results = new Array(items.length);
  let next = 0;
  const workers = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (next < items.length) {
      const index = next;
      next += 1;
      results[index] = await fn(items[index], index);
    }
  });
  await Promise.all(workers);
  return results;
}

async function main() {
  const offers = await loadOffers(LIMIT);
  const rows = await mapLimit(offers, CONCURRENCY, async (offer) => {
    const endpoint = absoluteEndpoint(offer);
    if (!endpoint) {
      return {
        offerId: offer._id || offer.id || null,
        title: offer.title || '',
        endpoint: null,
        status: 'dead',
        httpCode: null,
        latencyMs: null,
        error: 'no endpoint or buyUrl in public catalog',
      };
    }
    const probe = await probeEndpoint(endpoint);
    await wait(10);
    return {
      offerId: offer._id || offer.id || null,
      title: offer.title || '',
      endpoint,
      status: probe.status,
      httpCode: probe.httpCode,
      latencyMs: probe.latencyMs,
      method: probe.method,
      ...(probe.error ? { error: probe.error } : {}),
    };
  });
  await writeFile(OUT_JSON, `${JSON.stringify(rows, null, 2)}\n`);
  await writeFile(OUT_MD, markdownSummary(rows));
  console.log(JSON.stringify({
    ok: true,
    offersChecked: rows.length,
    outJson: OUT_JSON,
    outMarkdown: OUT_MD,
    counts: rows.reduce((acc, row) => {
      acc[row.status] = (acc[row.status] || 0) + 1;
      return acc;
    }, {}),
  }, null, 2));
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
