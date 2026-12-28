import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { applyPrerender, htmlContainsVisibleSubstring, visibleTextFromHtml } from './prerenderHtml.ts';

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

  it('matches H1 visible text with entities and angle brackets', () => {
    const app = '<h1>A &amp; B &lt;stock&gt;</h1>';
    assert.equal(visibleTextFromHtml(app), 'A & B <stock>');
    assert.ok(htmlContainsVisibleSubstring(app, 'A & B'));
    assert.ok(htmlContainsVisibleSubstring(app, '<stock>'));
  });
});