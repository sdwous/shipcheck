// ShipCheck core analyzer — deterministic, dependency-free, runs in browser and Node.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ShipCheck = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var RISK_RULES = [
    { id: 'auth', label: 'Authentication / session change', points: 22, re: /(auth|login|session|token|password|jwt|oauth|permission|role)/i,
      test: 'Verify login, logout, expired-token and unauthorized-access paths still behave correctly.' },
    { id: 'payment', label: 'Payment / billing change', points: 24, re: /(payment|billing|invoice|checkout|stripe|refund|charge|price|wallet)/i,
      test: 'Run a full checkout in test mode, including a declined card and a refund.' },
    { id: 'migration', label: 'Database migration / schema change', points: 20, re: /(migration|migrate|schema|alter table|create table|drop table|add column|prisma|sequelize)/i,
      test: 'Apply the migration on a copy of production-like data, then roll it back and re-apply.' },
    { id: 'deletion', label: 'Code or data deletion', points: 14, re: /(delete|remove|drop|destroy|purge|truncate)/i,
      test: 'Confirm nothing still references the deleted code/data and soft-deleted records stay recoverable.' },
    { id: 'config', label: 'Config / environment change', points: 12, re: /(\.env|config|environment|feature.?flag|settings)/i,
      test: 'Boot the app with production-like env vars and confirm defaults are safe when a var is missing.' },
    { id: 'api', label: 'Public API surface change', points: 16, re: /(api\/|endpoint|route|graphql|webhook|request|response)/i,
      test: 'Call every changed endpoint with valid, invalid and unauthenticated requests; diff the response shape.' },
    { id: 'concurrency', label: 'Concurrency / async change', points: 15, re: /(async|await|promise|queue|worker|job|lock|race|retry|timeout)/i,
      test: 'Fire the operation twice concurrently and simulate a timeout/retry to check for duplicates.' },
    { id: 'security', label: 'Security-sensitive code', points: 20, re: /(encrypt|decrypt|hash|secret|credential|sanitize|escape|sql|query\()/i,
      test: 'Probe with injection payloads and confirm secrets never appear in logs or responses.' },
    { id: 'ui', label: 'User-facing UI change', points: 8, re: /(\.tsx|\.jsx|\.vue|\.css|\.html|component|button|form|modal)/i,
      test: 'Walk the changed flow on mobile and desktop, including empty, loading and error states.' }
  ];

  function parseDiff(diff) {
    var files = [];
    var current = null;
    String(diff || '').split('\n').forEach(function (line) {
      var m = line.match(/^diff --git a\/(.+?) b\/(.+)$/);
      if (m) { current = { path: m[2], added: 0, removed: 0, lines: [] }; files.push(current); return; }
      var m2 = line.match(/^\+\+\+ b\/(.+)$/);
      if (m2 && !current) { current = { path: m2[1], added: 0, removed: 0, lines: [] }; files.push(current); return; }
      if (!current) {
        if (line.trim()) { current = { path: '(pasted snippet)', added: 0, removed: 0, lines: [] }; files.push(current); }
        else return;
      }
      if (line.startsWith('+') && !line.startsWith('+++')) { current.added++; current.lines.push(line.slice(1)); }
      else if (line.startsWith('-') && !line.startsWith('---')) { current.removed++; current.lines.push(line.slice(1)); }
      else current.lines.push(line);
    });
    return files;
  }

  function isTestFile(path) { return /(test|spec|__tests__|\.test\.|\.spec\.)/i.test(path); }

  function analyze(diff, title) {
    var files = parseDiff(diff);
    var added = files.reduce(function (s, f) { return s + f.added; }, 0);
    var removed = files.reduce(function (s, f) { return s + f.removed; }, 0);
    var testFiles = files.filter(function (f) { return isTestFile(f.path); });
    var codeFiles = files.filter(function (f) { return !isTestFile(f.path); });

    var signals = [];
    RISK_RULES.forEach(function (rule) {
      var hits = [];
      files.forEach(function (f) {
        if (rule.re.test(f.path) || rule.re.test(f.lines.join('\n'))) hits.push(f.path);
      });
      if (hits.length) signals.push({ id: rule.id, label: rule.label, points: rule.points, files: hits, test: rule.test });
    });

    var score = signals.reduce(function (s, x) { return s + x.points; }, 0);
    if (added + removed > 400) score += 12;
    else if (added + removed > 150) score += 7;
    else if (added + removed > 50) score += 3;
    if (codeFiles.length && !testFiles.length) score += 18;
    if (files.length > 10) score += 8;
    score = Math.min(100, score);

    var level = score >= 65 ? 'HIGH' : score >= 40 ? 'MEDIUM' : score >= 18 ? 'LOW' : 'MINIMAL';

    var missingTests = [];
    if (codeFiles.length && !testFiles.length) {
      missingTests.push('No test files changed — add at least one regression test per changed module below.');
    }
    signals.forEach(function (s) { missingTests.push('[' + s.label + '] ' + s.test); });
    codeFiles.slice(0, 6).forEach(function (f) {
      var base = f.path.split('/').pop().replace(/\.[^.]+$/, '');
      missingTests.push('Add tests/' + base + '.test.* covering the happy path and one failure path of ' + f.path + '.');
    });

    var rollback = [
      'Tag the current production build before deploying so rollback is one command.',
      'Deploy behind a feature flag or to a canary slice first; watch error rate for 15 minutes.'
    ];
    if (signals.some(function (s) { return s.id === 'migration'; })) {
      rollback.push('Snapshot the database before the migration; rehearse the down-migration on staging.');
    }
    if (signals.some(function (s) { return s.id === 'config'; })) {
      rollback.push('Record previous env values; a config-only revert should not need a redeploy of code.');
    }
    rollback.push('If error rate or latency regresses >20% vs baseline, roll back first, debug second.');

    var notes = [];
    notes.push((title || 'Release') + ': ' + files.length + ' file(s) changed, +' + added + ' / -' + removed + ' lines.');
    if (signals.length) notes.push('Risk areas touched: ' + signals.map(function (s) { return s.label; }).join('; ') + '.');
    else notes.push('No high-risk areas detected by static signals.');
    notes.push(testFiles.length ? testFiles.length + ' test file(s) updated.' : 'No tests updated in this change.');

    return {
      title: title || 'Untitled change', score: score, level: level,
      files: files.map(function (f) { return { path: f.path, added: f.added, removed: f.removed, isTest: isTestFile(f.path) }; }),
      added: added, removed: removed, signals: signals,
      missingTests: missingTests, rollback: rollback, releaseNotes: notes
    };
  }

  function toMarkdown(r) {
    var out = [];
    out.push('# ShipCheck report — ' + r.title);
    out.push('');
    out.push('**Release risk: ' + r.level + ' (' + r.score + '/100)** · ' + r.files.length + ' files · +' + r.added + ' / -' + r.removed);
    out.push('');
    out.push('## Risk signals');
    if (!r.signals.length) out.push('- None detected.');
    r.signals.forEach(function (s) { out.push('- **' + s.label + '** (+' + s.points + ') — ' + s.files.join(', ')); });
    out.push('');
    out.push('## Missing tests to add');
    r.missingTests.forEach(function (t) { out.push('- [ ] ' + t); });
    out.push('');
    out.push('## Rollback plan');
    r.rollback.forEach(function (t) { out.push('- ' + t); });
    out.push('');
    out.push('## Release notes');
    r.releaseNotes.forEach(function (t) { out.push('- ' + t); });
    out.push('');
    out.push('_Generated by ShipCheck. Static signals only — review before shipping._');
    return out.join('\n');
  }

  return { analyze: analyze, toMarkdown: toMarkdown, parseDiff: parseDiff };
});
