#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';

function median(nums) {
  const a = nums.filter((n) => typeof n === 'number' && Number.isFinite(n)).sort((x, y) => x - y);
  if (!a.length) return null;
  const mid = Math.floor(a.length / 2);
  return a.length % 2 ? a[mid] : (a[mid - 1] + a[mid]) / 2;
}

const RUN_FILE = /^(home|service)-(mobile|desktop)-[123]\.json$/;
const REQUIRED_GROUPS = ['home-mobile', 'home-desktop', 'service-mobile', 'service-desktop'];
const RUNS_PER_GROUP = 3;
const LH_VERSION = '12.8.2';

const dir = process.argv[2] ?? 'DIN-519-DIN-520/phase-2-corrections/evidence/lighthouse';
const strict = process.argv.includes('--strict');

const files = fs
  .readdirSync(dir)
  .filter((f) => RUN_FILE.test(f))
  .sort();

if (files.length === 0) {
  console.error('[lighthouse-medians] FAIL: no run JSON files in', dir);
  process.exit(1);
}

const rows = [];
let fatal = false;

for (const name of files) {
  let data;
  try {
    data = JSON.parse(fs.readFileSync(path.join(dir, name), 'utf-8'));
  } catch {
    console.error('[lighthouse-medians] FAIL: invalid JSON', name);
    fatal = true;
    continue;
  }
  if (data.runtimeError) {
    console.error('[lighthouse-medians] FAIL: runtimeError in', name, data.runtimeError.message);
    fatal = true;
    continue;
  }
  const v = data.lighthouseVersion ?? data.userAgent?.match(/Lighthouse\/([\d.]+)/)?.[1];
  if (v && v !== LH_VERSION) {
    console.error('[lighthouse-medians] FAIL: expected Lighthouse', LH_VERSION, 'got', v, 'in', name);
    fatal = true;
  }
  const audits = data.audits ?? {};
  const perf = data.categories?.performance?.score;
  const row = {
    file: name,
    form: data.configSettings?.formFactor ?? (name.includes('desktop') ? 'desktop' : 'mobile'),
    slug: name.startsWith('home') ? 'home' : 'service',
    perf,
    fcp: audits['first-contentful-paint']?.numericValue,
    lcp: audits['largest-contentful-paint']?.numericValue,
    tbt: audits['total-blocking-time']?.numericValue,
    cls: audits['cumulative-layout-shift']?.numericValue,
    si: audits['speed-index']?.numericValue,
    ttfb: audits['server-response-time']?.numericValue,
  };
  for (const key of ['perf', 'fcp', 'lcp', 'tbt', 'cls']) {
    if (typeof row[key] !== 'number' || !Number.isFinite(row[key])) {
      console.error('[lighthouse-medians] FAIL: missing metric', key, 'in', name);
      fatal = true;
    }
  }
  rows.push(row);
}

const groups = new Map();
for (const row of rows) {
  const key = `${row.slug}-${row.form}`;
  if (!groups.has(key)) groups.set(key, []);
  groups.get(key).push(row);
}

for (const key of REQUIRED_GROUPS) {
  const rs = groups.get(key) ?? [];
  if (rs.length !== RUNS_PER_GROUP) {
    console.error(`[lighthouse-medians] FAIL: ${key} has ${rs.length} runs, need ${RUNS_PER_GROUP}`);
    fatal = true;
  }
}

const medians = {};
for (const [key, rs] of groups) {
  medians[key] = {
    n: rs.length,
    performance: median(rs.map((r) => r.perf)),
    fcp_ms: median(rs.map((r) => r.fcp)),
    lcp_ms: median(rs.map((r) => r.lcp)),
    tbt_ms: median(rs.map((r) => r.tbt)),
    cls: median(rs.map((r) => r.cls)),
    si_ms: median(rs.map((r) => r.si)),
    ttfb_ms: median(rs.map((r) => r.ttfb)),
    runs: rs,
  };
}

const out = { rows, medians, dir, baseline: 'phase-2-local' };
const outPath = path.join(dir, 'summary.json');
fs.writeFileSync(outPath, JSON.stringify(out, null, 2));
console.log(JSON.stringify(medians, null, 2));

if (fatal && strict) process.exit(1);
if (fatal) {
  console.error('[lighthouse-medians] completed with validation errors (re-run with --strict to fail CI)');
  process.exit(1);
}