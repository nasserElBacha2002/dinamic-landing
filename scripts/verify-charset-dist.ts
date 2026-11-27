/**
 * CLI wrapper — same rules as validate:seo-build head checks (DIN-519).
 */
import fs from 'node:fs';
import path from 'node:path';
import { validateAllDistHtml } from './lib/distHeadValidation.ts';

const distDir = path.resolve('dist');
const outDir = process.argv[2];

const failures = await validateAllDistHtml(distDir, { expectGtm: true, checkHeroH1: true });
if (failures.length) {
  for (const f of failures) console.error(`[verify-charset] FAIL: ${f.label}: ${f.message}`);
  process.exit(1);
}

if (outDir) {
  const { collectDistHtmlFiles } = await import('./lib/distHeadValidation.ts');
  const files = await collectDistHtmlFiles(distDir);
  const report = await Promise.all(
    files.map(async (file) => {
      const buf = await fs.promises.readFile(file);
      const idx = buf.indexOf('<meta charset="UTF-8"');
      const close = buf.indexOf('>', idx);
      return {
        file: path.relative(distDir, file),
        charsetByteOffset: idx,
        charsetCloseOffset: close,
      };
    }),
  );
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'charset-offsets.json'), JSON.stringify(report, null, 2));
}

console.log('[verify-charset] OK');