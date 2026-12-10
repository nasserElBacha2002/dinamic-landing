#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';

const dir = process.argv[2];
if (!dir) {
  console.error('usage: node lighthouse_report_runs.mjs <evidence-dir>');
  process.exit(1);
}

function median(nums) {
  const a = nums.filter((n) => Number.isFinite(n)).sort((x, y) => x - y);
  if (!a.length) return null;
  const mid = Math.floor(a.length / 2);
  return a.length % 2 ? a[mid] : (a[mid - 1] + a[mid]) / 2;
}

function lcpNode(audits) {
  const item = audits['largest-contentful-paint-element']?.details?.items?.[0];
  const node = item?.items?.[0]?.node ?? item?.node;
  return node?.selector ?? node?.snippet?.slice(0, 72) ?? 'n/a';
}

function clsCulprits(audits) {
  const items = audits['layout-shifts']?.details?.items ?? [];
  return items
    .filter((i) => (i.score ?? 0) > 0.05)
    .map((i) => ({ score: i.score, selector: i.node?.selector ?? 'n/a' }));
}

const files = fs.readdirSync(dir).filter((f) => f.endsWith('.json') && f !== 'summary.json').sort();

const rows = [];
for (const file of files) {
  const data = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf-8'));
  const audits = data.audits ?? {};
  const m = file.replace('.json', '');
  const [slug, preset, n] = m.split('-');
  rows.push({
    file,
    slug,
    preset,
    n: Number(n),
    perf: Math.round((data.categories?.performance?.score ?? 0) * 100),
    lcp_ms: Math.round(audits['largest-contentful-paint']?.numericValue ?? NaN),
    tbt_ms: Math.round(audits['total-blocking-time']?.numericValue ?? NaN),
    cls: audits['cumulative-layout-shift']?.numericValue ?? 0,
    lcpEl: lcpNode(audits),
    clsCulprits: clsCulprits(audits),
  });
}

const groups = new Map();
for (const r of rows) {
  const key = `${r.slug}-${r.preset}`;
  if (!groups.has(key)) groups.set(key, []);
  groups.get(key).push(r);
}

console.log(JSON.stringify({ dir, rows, medians: Object.fromEntries([...groups].map(([k, rs]) => {
  return [k, {
    perf: Math.round(median(rs.map((x) => x.perf)) ?? 0),
    lcp_ms: Math.round(median(rs.map((x) => x.lcp_ms)) ?? 0),
    tbt_ms: Math.round(median(rs.map((x) => x.tbt_ms)) ?? 0),
    cls: median(rs.map((x) => x.cls)),
  }];
})) }, null, 2));