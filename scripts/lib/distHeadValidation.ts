import fs from 'node:fs/promises';
import path from 'node:path';

export type HeadValidationOptions = {
  expectGtm?: boolean;
  /** Home-only hero LCP guard */
  checkHeroH1?: boolean;
};

export type HeadValidationFailure = { label: string; message: string };

function firstSignificantHeadTag(headInner: string): string | null {
  const stripped = headInner.replace(/^\s+/, '');
  const commentOrTag = stripped.match(/^(?:<!--[\s\S]*?-->\s*)*<([^\s>]+)/);
  return commentOrTag ? commentOrTag[1].toLowerCase() : null;
}

export function validateHeadBuffer(
  label: string,
  buf: Buffer,
  html: string,
  opts: HeadValidationOptions = {},
): HeadValidationFailure[] {
  const failures: HeadValidationFailure[] = [];
  const charsetCount = (html.match(/<meta\s+charset=/gi) ?? []).length;
  if (charsetCount !== 1) {
    failures.push({ label, message: `expected 1 <meta charset>, got ${charsetCount}` });
  }

  const charsetOpen = buf.indexOf('<meta charset="UTF-8"');
  if (charsetOpen < 0) {
    failures.push({ label, message: 'missing <meta charset="UTF-8" />' });
  } else {
    if (charsetOpen >= 1024) {
      failures.push({ label, message: `charset open tag offset ${charsetOpen} >= 1024` });
    }
    const charsetClose = buf.indexOf('>', charsetOpen);
    if (charsetClose < 0 || charsetClose >= 1024) {
      failures.push({
        label,
        message: `charset declaration must end within first 1024 bytes (close at ${charsetClose})`,
      });
    }
  }

  const headOpen = html.search(/<head\b[^>]*>/i);
  const headClose = html.indexOf('</head>');
  if (headOpen < 0 || headClose < 0) {
    failures.push({ label, message: 'missing <head> or </head>' });
    return failures;
  }
  const headInner = html.slice(html.indexOf('>', headOpen) + 1, headClose);
  const trimmed = headInner.replace(/^\s+/, '').replace(/^(?:<!--[\s\S]*?-->\s*)*/, '');
  if (!/^<meta\s+charset=/i.test(trimmed)) {
    const firstTag = firstSignificantHeadTag(headInner);
    failures.push({
      label,
      message: `first significant <head> element must be <meta charset> (got <${firstTag}>)`,
    });
  }

  const head = html.slice(0, headClose);
  if (head.includes('fonts.googleapis.com') || head.includes('fonts.gstatic.com')) {
    failures.push({ label, message: 'must not load Google Fonts' });
  }
  if (head.includes('/fonts/fonts.css')) {
    failures.push({ label, message: 'must not link blocking /fonts/fonts.css' });
  }

  const gtmLoader = head.includes('googletagmanager.com/gtm.js') || head.includes('id="ds-gtm-head"');
  const gtmDefault = head.indexOf('ds-gtm-consent-default');
  const restore = head.indexOf('ds-gtm-consent-restore');
  const ga4Loader = head.indexOf('gtag/js?id=G-F8CLYE6SGM&l=ga4DataLayer');
  const ga4Config = head.indexOf('id="ds-ga4-config"');
  const gtmHead = head.indexOf('id="ds-gtm-head"');

  const expectGtm = opts.expectGtm ?? gtmLoader;
  if (expectGtm && gtmLoader) {
    if (gtmDefault < 0) {
      failures.push({ label, message: 'GTM enabled but missing ds-gtm-consent-default' });
    }
    if (gtmDefault >= 0 && gtmHead >= 0 && gtmDefault > gtmHead) {
      failures.push({ label, message: 'consent default must precede GTM loader' });
    }
    if (gtmDefault >= 0 && restore >= 0 && gtmHead >= 0) {
      if (
        ga4Config >= 0
        && !(
          gtmDefault < restore
          && restore < ga4Config
          && ga4Config < gtmHead
          && ga4Loader >= 0
        )
      ) {
        failures.push({
          label,
          message: 'measurement head order must be default → restore → ga4 config → gtm.js (loader may be deferred inside ds-gtm-head)',
        });
      } else if (ga4Config < 0 && !(gtmDefault < restore && restore < gtmHead)) {
        failures.push({ label, message: 'GTM consent order must be default → restore → gtm.js' });
      }
    }
    if (ga4Config < 0 && head.includes('G-F8CLYE6SGM')) {
      failures.push({ label, message: 'GA4 id present but missing ds-ga4-config script' });
    }
    if (ga4Config >= 0 && !head.includes('G-F8CLYE6SGM')) {
      failures.push({ label, message: 'ds-ga4-config without G-F8CLYE6SGM measurement id' });
    }
  }

  if (opts.checkHeroH1 && /opacity:\s*0[\s\S]{0,400}<h1/i.test(html)) {
    failures.push({ label, message: 'hero <h1> must not be inside opacity:0 prerender wrapper' });
  }

  return failures;
}

export async function collectDistHtmlFiles(distDir: string): Promise<string[]> {
  const out: string[] = [];
  async function walk(dir: string): Promise<void> {
    const entries = await fs.readdir(dir, { withFileTypes: true });
    for (const ent of entries) {
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) await walk(full);
      else if (ent.name === 'index.html' || ent.name === '404.html') out.push(full);
    }
  }
  await walk(distDir);
  return out;
}

export async function validateAllDistHtml(
  distDir: string,
  opts: HeadValidationOptions = {},
): Promise<HeadValidationFailure[]> {
  const files = await collectDistHtmlFiles(distDir);
  const all: HeadValidationFailure[] = [];
  for (const file of files) {
    const buf = await fs.readFile(file);
    const html = buf.toString('utf-8');
    const label = path.relative(distDir, file);
    const heroCheck = opts.checkHeroH1 && label === 'index.html';
    all.push(...validateHeadBuffer(label, buf, html, { ...opts, checkHeroH1: heroCheck }));
  }
  return all;
}
