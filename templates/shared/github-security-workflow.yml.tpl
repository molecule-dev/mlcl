# Security scanning — shipped with your Molecule project so it is
# secure-by-default from the first commit. See SECURITY.md for the full policy,
# how to run these checks locally, and the eslint-plugin-security rationale.
#
# Two independent gates run on every push/PR (and weekly, to catch newly
# disclosed advisories against code that has not changed):
#   - audit       — fails on a moderate-or-higher dependency vulnerability
#   - secret-scan — fails if a credential is committed to the working tree
#
# Dependabot (.github/dependabot.yml) opens PRs for vulnerable + outdated deps.
name: Security

permissions:
  contents: read

on:
  push:
    branches: [main]
  pull_request:
    branches: [main]
  schedule:
    # Mondays 06:00 UTC — re-audit unchanged code against the day's new advisories.
    - cron: '0 6 * * 1'

jobs:
  # Dependency vulnerability audit. Runs with --ignore-scripts so untrusted PR
  # dependencies cannot execute postinstall hooks during the audit job, and falls
  # back to npm install only when no lockfile is committed. Fail on moderate+.
  audit:
    runs-on: ubuntu-latest
    permissions:
      contents: read
    steps:
      - uses: actions/checkout@11bd71901bbe5b1630ceea73d27597364c9af683 # v4.2.2
      - uses: actions/setup-node@49933ea5288caeca8642d1e84afbd3f7d6820020 # v4.4.0
        with:
          node-version: 22
          cache: npm
      - run: |
          if [ -f package-lock.json ]; then
            npm ci --ignore-scripts --no-audit --no-fund
          else
            npm install --ignore-scripts --no-audit --no-fund
          fi
      - run: npm audit --audit-level=moderate

  # Working-tree secret scan via gitleaks (runs in Docker on the runner, so no
  # marketplace-action license is needed). `--no-git` scans the checked-out files
  # — it catches a secret in an open PR before it is ever merged. The
  # .gitleaks.toml allowlist suppresses known non-secrets (.env.example, lockfiles).
  secret-scan:
    runs-on: ubuntu-latest
    permissions:
      contents: read
    steps:
      - uses: actions/checkout@11bd71901bbe5b1630ceea73d27597364c9af683 # v4.2.2
      - name: Scan for committed secrets (gitleaks)
        run: >-
          docker run --rm -v "$PWD:/repo:ro" zricethezav/gitleaks:v8.30.1@sha256:c00b6bd0aeb3071cbcb79009cb16a60dd9e0a7c60e2be9ab65d25e6bc8abbb7f
          detect --source=/repo --no-git --redact --verbose
          --config=/repo/.gitleaks.toml
