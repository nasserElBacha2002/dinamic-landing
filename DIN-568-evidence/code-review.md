# DIN-568 — Adversarial code review

## Dependency changes

**Findings addressed**

- Direct bumps remove all HIGH/CRITICAL prod audit findings without `audit fix --force`.
- `overrides` for `body-parser` / `proxy-addr` are justified: express 4.22.3 still needed pinned transitives for GHSA on trust proxy paths.

**Residual risk**

- DevDependencies still report lower-severity issues on full `npm audit`; CI gate uses `--omit=dev` aligned with Docker prod install.

## Server refactor

**Strengths**

- `createApp()` enables supertest coverage without listening on a port.
- Honeypot, rate limit, CORS, and JSON body limit behaviors unchanged in logic; tests lock status codes.

**Watch**

- Global rate-limit store remains in-memory (documented in `rateLimit.ts`); multi-instance deploy unchanged.

## Mailer

- `SMTP_JSON_TRANSPORT` is test-only; production still requires real SMTP env vars.
- Nodemailer 10 `Transporter` type import required (fixed).

## CI security job

**Strengths**

- Separate job; does not weaken existing `validate` job.
- Gitleaks uses pinned release; Trivy fails on HIGH/CRITICAL; artifacts redacted.

**Watch**

- `trivy-action@0.30.0` should be bumped when Renovate/Dependabot proposes; pin review on each upgrade.
- Docker image scan adds minutes to CI — acceptable for security gate.

## Gate adversarial checks

- No vulnerable fixture packages added to the tree.
- `security:npm-audit` fails if HIGH/CRITICAL reappear in prod tree.
- Gitleaks runs with `--redact` and evidence directory allowlisted (not a secret bypass).

## Verdict

**Approve** for PR to `main` pending green CI on `security-audit` and `validate` jobs.