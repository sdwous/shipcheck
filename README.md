# ShipCheck — release-risk agent for indie devs

Paste a `git diff`. ShipCheck scores your release risk, lists the tests you are
missing, drafts a rollback plan tailored to what you touched, and writes your
release notes. No signup, no backend — everything runs in the browser, so your
diff never leaves your machine.

**Live demo:** https://sdwous.github.io/shipcheck/

## The problem

Indie devs ship alone. There is no reviewer to ask "did you test the payment
path? what happens if the migration fails halfway?" ShipCheck is that second
pair of eyes for the five minutes before you press deploy.

## How it works

1. **Parse** — splits the unified diff per file, counts added/removed lines,
   detects test files.
2. **Score** — nine risk rules (auth, payments, migrations, deletions, config,
   public API, concurrency, security-sensitive code, UI) plus change-size and
   missing-test penalties, capped at 100.
3. **Act** — concrete missing tests per signal and per module, a rollback
   checklist that adapts (DB snapshot step appears only when a migration is
   present, config revert step only when config changed), and release notes.
   Export the whole report as Markdown for your PR.

## Run it

```bash
# any static server, or just open index.html
python3 -m http.server 8000
# tests (Node, no dependencies)
node tests/analyzer.test.js
```

## Buildathon notes

- Event: Fireworks Ultra-fast Buildathon, Dec 14–20, 2026
- Track: Indie · Model option: Nexus Auto, open-weight only
- Built during the build window with a coding agent connected to
  Fireworks Nexus; Nexus usage proof is submitted privately on HackerSquad
  (redacted dashboard screenshot), per the official rules.
- AI assistance disclosure: this project was built with an AI coding agent;
  the deterministic analyzer, risk rules and tests are in this repo for review.

## Limits

Static keyword signals, not a security audit. It will miss logic bugs and can
over-flag harmless mentions (e.g. the word "token" in a comment). Treat the
score as a prompt to review, not a guarantee.

MIT License.
