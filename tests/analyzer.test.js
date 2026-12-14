'use strict';
const assert = require('assert');
const { analyze, toMarkdown, parseDiff } = require('../analyzer.js');

const risky = [
  'diff --git a/src/auth/session.js b/src/auth/session.js',
  '+++ b/src/auth/session.js',
  '+const token = jwt.sign(payload, process.env.JWT_SECRET);',
  'diff --git a/src/billing/checkout.js b/src/billing/checkout.js',
  '+++ b/src/billing/checkout.js',
  '+await stripe.charges.create({ amount });'
].join('\n');

const safe = [
  'diff --git a/src/components/Footer.jsx b/src/components/Footer.jsx',
  '+++ b/src/components/Footer.jsx',
  '+return <footer>© 2026</footer>;',
  'diff --git a/tests/footer.test.jsx b/tests/footer.test.jsx',
  '+++ b/tests/footer.test.jsx',
  '+test("year", () => {});'
].join('\n');

let r = analyze(risky, 'Checkout');
assert.strictEqual(r.files.length, 2);
assert.ok(r.score >= 40, 'risky diff should score MEDIUM+, got ' + r.score);
assert.ok(r.signals.some(s => s.id === 'auth'));
assert.ok(r.signals.some(s => s.id === 'payment'));
assert.ok(r.missingTests.some(t => /No test files/.test(t)));
assert.ok(toMarkdown(r).includes('ShipCheck report'));

r = analyze(safe, 'Footer');
assert.ok(r.score < 40, 'safe diff should score low, got ' + r.score);
assert.ok(!r.missingTests.some(t => /No test files/.test(t)));

r = analyze('', 'Empty');
assert.strictEqual(r.score, 0);
assert.strictEqual(r.level, 'MINIMAL');

assert.strictEqual(parseDiff('hello world').length, 1);
console.log('All ShipCheck analyzer tests passed.');
