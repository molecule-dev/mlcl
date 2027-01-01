# Security

{{PROJECT_NAME}} ships secure-by-default. This document covers the automated checks that run on every change, how to run them locally, and how to report a vulnerability.

## Automated scanning

Three layers run in CI (`.github/workflows/security.yml`) and continuously (`.github/dependabot.yml`):

| Layer | What it does | Fails the build? |
| --- | --- | --- |
| **Dependency audit** | `npm audit --audit-level=moderate` on every push/PR and weekly | Yes, on a moderate-or-higher advisory |
| **Secret scan** | [gitleaks](https://github.com/gitleaks/gitleaks) over the working tree | Yes, on any committed credential |
| **Dependabot** | Opens PRs for vulnerable and outdated dependencies, and for GitHub Actions | n/a (PRs) |

The weekly schedule catches newly published advisories even when the repo has no new commits.

## Running the checks locally

```bash
# Dependency audit (same gate as CI)
npm audit --audit-level=moderate

# Secret scan (requires Docker; same invocation as CI)
docker run --rm -v "$PWD:/repo:ro" zricethezav/gitleaks:v8.30.1@sha256:c00b6bd0aeb3071cbcb79009cb16a60dd9e0a7c60e2be9ab65d25e6bc8abbb7f \
  detect --source=/repo --no-git --redact --config=/repo/.gitleaks.toml
```

`.gitleaks.toml` allowlists known non-secrets (`.env.example`, lockfiles, placeholder tokens). Add a path or regex there for false positives; never disable the scan.

## Secrets

- All credentials are read from environment variables (`.env`, git-ignored along with `.env*`). Only `.env.example` (a values-free schema reference) is committed.
- Never hardcode an API key, token, or password in source. The pre-commit and CI secret scans fail the build if you do.

## Why not `eslint-plugin-security`?

`eslint-plugin-security` is intentionally **not** wired into this project's lint config:

- Its low-false-positive rules target classes this stack already removes: full-stack APIs use the abstract `DataStore` instead of raw SQL, static and frontend builds validate content paths at build time, there is no `eval`, and secrets flow through environment/config bonds.
- Its remaining rules (`detect-object-injection`, `detect-non-literal-fs-filename`, `detect-possible-timing-attacks`) fire noisily on ordinary `obj[key]` access and path building, which leads teams to disable them globally and erodes trust in the lint gate.
- The real vulnerability surface (**known-vulnerable dependencies** and **leaked credentials**) is covered by `npm audit`, Dependabot, and gitleaks with high signal and no per-rule suppressions.

If your code adds a genuinely security-sensitive surface (a templating engine, dynamic `require`, or user-controlled regex), add the specific rule for it rather than the whole plugin.

## Reporting a vulnerability

Report security issues privately to the maintainers rather than opening a public issue so they can be fixed before disclosure.
