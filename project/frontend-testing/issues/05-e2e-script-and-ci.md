# 05: e2e script, CI job and docs

Status: ready-for-agent
Blocked by: 03, 04
Parent: `project/frontend-testing/spec.md`

## What to build

One command that runs both tiers, a CI job, and the docs.

## Acceptance criteria

- [ ] `scripts/e2e.sh` builds `build/e2e`, starts the mock and a static server, runs tier 1, then tier 2, and stops the servers on exit.
- [ ] `--tier 1` and `--tier 2` run one tier. The script returns non-zero when any test fails, and still runs tier 2 after a tier 1 failure.
- [ ] `./scripts/dev.sh ./scripts/e2e.sh` passes. `check.sh` does not call it.
- [ ] `scripts/e2e.sh` passes shellcheck and shfmt (`check.sh` covers `scripts/*.sh`).
- [ ] `.github/workflows/check.yml` has an `e2e` job that builds the same image, runs `scripts/e2e.sh`, and uploads Playwright traces and screenshots when it fails. Actions stay pinned by SHA like the existing steps.
- [ ] `CLAUDE.md` (Commands section) and the README list the e2e commands, the host option (`E2E_HOST=1`) and what tier 2 proves and does not prove.
- [ ] Test-first does not apply (script, CI and docs). The report says so.

## Comments
