'use strict';
var RISKY = [
  'diff --git a/src/auth/session.js b/src/auth/session.js',
  '--- a/src/auth/session.js',
  '+++ b/src/auth/session.js',
  '@@ -10,6 +10,14 @@',
  '+export async function refreshToken(session) {',
  '+  const token = jwt.sign({ sub: session.userId }, process.env.JWT_SECRET);',
  '+  await db.query("UPDATE sessions SET token = ? WHERE id = ?", [token, session.id]);',
  '+  return token;',
  '+}',
  'diff --git a/src/billing/checkout.js b/src/billing/checkout.js',
  '--- a/src/billing/checkout.js',
  '+++ b/src/billing/checkout.js',
  '@@ -1,4 +1,12 @@',
  '+export async function chargeCard(user, amount) {',
  '+  const payment = await stripe.charges.create({ amount, currency: "usd" });',
  '+  await queue.add("invoice-email", { userId: user.id, paymentId: payment.id });',
  '+  return payment;',
  '+}',
  'diff --git a/db/migrations/0042_add_sessions_token.sql b/db/migrations/0042_add_sessions_token.sql',
  '--- a/db/migrations/0042_add_sessions_token.sql',
  '+++ b/db/migrations/0042_add_sessions_token.sql',
  '@@ -0,0 +1,2 @@',
  '+ALTER TABLE sessions ADD COLUMN token TEXT;',
  '+DELETE FROM sessions WHERE expires_at < NOW();'
].join('\n');

var SAFE = [
  'diff --git a/src/components/Footer.jsx b/src/components/Footer.jsx',
  '--- a/src/components/Footer.jsx',
  '+++ b/src/components/Footer.jsx',
  '@@ -3,7 +3,7 @@',
  '-  return <footer className="footer">© 2025 Acme</footer>;',
  '+  return <footer className="footer">© 2026 Acme — made with care</footer>;',
  'diff --git a/tests/footer.test.jsx b/tests/footer.test.jsx',
  '--- a/tests/footer.test.jsx',
  '+++ b/tests/footer.test.jsx',
  '@@ -1,3 +1,6 @@',
  '+test("footer shows current year", () => {',
  '+  expect(renderFooter()).toContain("2026");',
  '+});'
].join('\n');

var lastReport = null;
function el(id) { return document.getElementById(id); }
function fillList(id, items, emptyText) {
  var ul = el(id); ul.innerHTML = '';
  if (!items.length) { var li = document.createElement('li'); li.textContent = emptyText; ul.appendChild(li); return; }
  items.forEach(function (t) { var li = document.createElement('li'); li.textContent = t; ul.appendChild(li); });
}
function run() {
  var r = window.ShipCheck.analyze(el('diff').value, el('title').value.trim());
  lastReport = r;
  el('empty').hidden = true; el('report').hidden = false;
  el('score').textContent = r.score;
  el('level').textContent = r.level + ' risk';
  el('level').style.color = r.level === 'HIGH' ? 'var(--bad)' : r.level === 'MEDIUM' ? 'var(--warn)' : 'var(--ok)';
  document.querySelector('.gauge').style.borderColor = el('level').style.color;
  el('meta').textContent = r.files.length + ' files · +' + r.added + ' / -' + r.removed + ' lines · ' +
    r.files.map(function (f) { return f.path; }).join(', ');
  fillList('signals', r.signals.map(function (s) { return s.label + ' (+' + s.points + ') — ' + s.files.join(', '); }), 'No risk signals detected.');
  fillList('tests', r.missingTests, 'Nothing missing. Nice.');
  fillList('rollback', r.rollback, '');
  fillList('notes', r.releaseNotes, '');
  el('copied').textContent = '';
}
el('analyze').addEventListener('click', run);
el('sample-risky').addEventListener('click', function () { el('diff').value = RISKY; el('title').value = 'Add Stripe checkout + session refresh'; run(); });
el('sample-safe').addEventListener('click', function () { el('diff').value = SAFE; el('title').value = 'Footer year bump'; run(); });
el('copy').addEventListener('click', function () {
  if (!lastReport) return;
  var md = window.ShipCheck.toMarkdown(lastReport);
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(md).then(function () { el('copied').textContent = 'Markdown report copied — paste it into your PR.'; });
  } else el('copied').textContent = 'Clipboard unavailable; use Download instead.';
});
el('download').addEventListener('click', function () {
  if (!lastReport) return;
  var blob = new Blob([window.ShipCheck.toMarkdown(lastReport)], { type: 'text/markdown' });
  var a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = 'shipcheck-report.md'; a.click();
  URL.revokeObjectURL(a.href);
});
el('diff').value = RISKY;
run();
