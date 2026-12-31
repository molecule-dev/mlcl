# Security

{{PROJECT_NAME}} ships secure-by-default. This document describes the automated
scanning that runs on every change, how to run it yourself, and how to report a
vulnerability.

## Automated scanning

Three layers run in CI (`.github/workflows/security.yml`) and continuously
(`.github/dependabot.yml`):

| Layer | What it does | Fails the build? |
|-------|--------------|------------------|
| **Dependency audit** | `npm audit --audit-level=moderate` on every push/PR and weekly | Yes (on a moderate-or-higher advisory) |
| **Secret scan** | [gitleaks](https://github.com/gitleaks/gitleaks) over the working tree | Yes (on any committed credential) |
| **Dependabot** | Opens PRs for vulnerable and outdated dependencies, and for the GitHub Actions themselves | n/a (PRs) |

The weekly schedule matters: a dependency you have not touched can become
vulnerable the day a new advisory is published, so the audit re-runs even when
nothing changed.

## Running the checks locally

```bash
# Dependency audit (same gate as CI)
npm audit --audit-level=moderate

# Secret scan (requires Docker; same invocation as CI)
docker run --rm -v "$PWD:/repo:ro" zricethezav/gitleaks:v8.30.1@sha256:c00b6bd0aeb3071cbcb79009cb16a60dd9e0a7c60e2be9ab65d25e6bc8abbb7f \
  detect --source=/repo --no-git --redact --config=/repo/.gitleaks.toml
```

`.gitleaks.toml` allowlists known non-secrets (`.env.example`, lockfiles,
placeholder tokens). Add a path or regex there if you hit a false positive;
never disable the scan.

## Secrets and static output safety

- All credentials are read from environment variables (`.env`, which is
  git-ignored along with the whole `.env*` family). Only `.env.example` (a
  values-free schema reference) is committed.
- Never hardcode an API key, token, or password in source. Both the secret scan
  and the build-time `@molecule/api-static-verify` staged output check fail the
  build if a configured secret reaches generated static files.
- Markdown rendering sanitizes raw HTML and unsafe URL schemes by default, and
  all client scripts load externally (`public/site.js`) for strict CSP.

## Why not `eslint-plugin-security`?

`eslint-plugin-security` is intentionally **not** wired into this project's lint
config, and that is a deliberate decision, not an oversight:

- Its high-value, low-false-positive rules target classes this static generator
  already removes: Markdown and content paths are validated at build time,
  staged HTML and assets are checked by `@molecule/api-static-verify`, there is
  no `eval`, and build configuration flows through environment variables rather
  than string-concatenated commands.
- Its remaining rules (`detect-object-injection`,
  `detect-non-literal-fs-filename`, `detect-possible-timing-attacks`) are
  notoriously noisy on ordinary `obj[key]` lookups and static file path helpers,
  which in practice leads to global disables that erode trust in the lint gate.
- The actual vulnerability surface (known-vulnerable dependencies and leaked
  credentials) is covered above by `npm audit`, Dependabot, gitleaks, and
  `@molecule/api-static-verify`, which are signal-rich and need no per-rule
  suppression.

If you add a genuinely security-sensitive surface (such as dynamic template
evaluation or user-controlled regular expressions), add the specific rule that
catches it rather than the whole plugin.

## Reporting a vulnerability

If you discover a security issue, please report it privately to the maintainers
rather than opening a public issue, so it can be fixed before disclosure.
