/** Negative/positive fixtures for distHeadValidation (DIN-519 2.1). */
import { validateHeadBuffer } from './lib/distHeadValidation.ts';

let failed = 0;

function expectFailures(name: string, html: string, minFailures: number) {
  const buf = Buffer.from(html, 'utf-8');
  const issues = validateHeadBuffer(name, buf, html, { expectGtm: true, checkHeroH1: true });
  if (issues.length < minFailures) {
    console.error(`[fixtures] FAIL ${name}: expected >=${minFailures} issues, got ${issues.length}`);
    failed++;
  } else {
    console.log(`[fixtures] OK ${name} (${issues.length} issue(s))`);
  }
}

function expectOk(name: string, html: string) {
  const buf = Buffer.from(html, 'utf-8');
  const issues = validateHeadBuffer(name, buf, html, { expectGtm: false });
  if (issues.length) {
    console.error(`[fixtures] FAIL ${name}:`, issues);
    failed++;
  } else {
    console.log(`[fixtures] OK ${name}`);
  }
}

const goodHead = `<!doctype html><html><head>
<meta charset="UTF-8" />
<link rel="icon" href="/favicon.svg" />
<style id="ds-font-faces">@font-face{}</style>
<meta name="viewport" content="width=device-width" />
<script id="ds-gtm-consent-default">x</script>
<script id="ds-gtm-consent-restore">x</script>
<script id="ds-ga4-config">x</script>
<script id="ds-gtm-head">x</script>
</head><body></body></html>`;

expectOk('good-minimal', goodHead);

expectFailures(
  'charset-not-first',
  goodHead.replace('<meta charset="UTF-8" />', '').replace(
    '<head>',
    '<head><title>x</title><meta charset="UTF-8" />',
  ),
  1,
);

expectFailures(
  'duplicate-charset',
  goodHead.replace('<meta charset="UTF-8" />', '<meta charset="UTF-8" /><meta charset="UTF-8" />'),
  1,
);

expectFailures(
  'gtm-before-consent',
  goodHead.replace(
    '<script id="ds-gtm-consent-default">x</script>',
    '',
  ).replace('<script id="ds-gtm-head">x</script>', '<script id="ds-gtm-head">gtm</script>'),
  1,
);

expectFailures('google-fonts', goodHead.replace('</head>', '<link href="https://fonts.googleapis.com/css" /></head>'), 1);

expectFailures('fonts-css-link', goodHead.replace('</head>', '<link rel="stylesheet" href="/fonts/fonts.css" /></head>'), 1);

if (failed) process.exit(1);
console.log('[fixtures] all passed');