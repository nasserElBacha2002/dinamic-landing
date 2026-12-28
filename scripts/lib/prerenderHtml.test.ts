import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  applyPrerender,
  firstH1VisibleText,
  htmlContainsVisibleSubstring,
  normalizeExpectedPlainText,
} from './prerenderHtml.ts';

describe('prerender HTML assembly', () => {
  it('preserves literal $ in injected head and app HTML', () => {
    const template =
      '<html><head><title>x</title></head><body><div id="root">OLD</div></body></html>';
    const head = '<meta name="x" content="$& $$ $` $\'" />';
    const app = '<h1>Cost $100 &amp; fees</h1><p>Price $$50</p>';
    const out = applyPrerender(template, app, head);
    assert.match(out, /\$& \$\$ \$` \$'/);
    assert.match(out, /Cost \$100 &amp; fees/);
    assert.match(out, /Price \$\$50/);
  });

  it('decodes rendered H1 entities with cheerio; expected stays plain text', () => {
    const app = '<h1>A &amp; B &lt;stock&gt;</h1>';
    assert.equal(firstH1VisibleText(app), 'A & B <stock>');
    assert.ok(htmlContainsVisibleSubstring(app, 'A & B'));
    assert.ok(htmlContainsVisibleSubstring(app, '<stock>'));
    assert.ok(!htmlContainsVisibleSubstring(app, 'zzstock'));
  });

  it('matches plain expected titles with quotes, apos, ampersand and accents', () => {
    const app = `<h1>&quot;Inventario&quot; y &#x27;stock&#x27; &amp; m&aacute;s</h1>`;
    assert.equal(firstH1VisibleText(app), `"Inventario" y 'stock' & más`);
    assert.ok(htmlContainsVisibleSubstring(app, '"Inventario"'));
    assert.ok(htmlContainsVisibleSubstring(app, "'stock'"));
    assert.ok(htmlContainsVisibleSubstring(app, 'más'));
    assert.ok(!htmlContainsVisibleSubstring(app, '&amp; más'));
  });

  it('fails normalization when expected is only whitespace', () => {
    assert.throws(() => normalizeExpectedPlainText(' \n\t '), /empty after whitespace/);
    assert.equal(normalizeExpectedPlainText('  hola  '), 'hola');
  });

  it('treats literal angle brackets in expected text without HTML parsing', () => {
    const app = '<h1>Etiqueta literal &lt;stock&gt; en título</h1>';
    assert.ok(htmlContainsVisibleSubstring(app, '<stock>'));
  });
});