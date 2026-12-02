# Receipts status

_Updated: 2026-12-02_

## Done

- `docs/API_CONFIRMED.md` exists, verified against the GenLayer docs on 2 Dec 2026, and is the only API reference; `GENLAYER_NOTES.md` and `PLAN.md` defer to it.
- Phase 2 contract written: `contract/receipts.py` with the pinned header, JSON-string storage, `submit_claim`, `resolve` (`gl.vm.run_nondet_unsafe` with an independent validator that compares only the verdict), and the four views.
- Deadline rule (resolvable only after `YYYY-MM-DD 23:59:59 UTC`) is enforced on chain with `datetime.now(timezone.utc)` and documented in the contract and `README.md`.
- Contract passes `py_compile` on 3.12.10.
- Phase 4 site scaffolded: `site/` (Vite 8.4.1 + genlayer-js 2.2.0) builds with `npm run build`; feed, claim detail + resolve, profile, and submit form; read-only views work without a wallet. `site/src/config.js` points to the Studionet deployment `0xf196B00a2B62a117C16599e81832e7eFDa24c99d`, deployed from `0x8d3563758C62EAb45cf084D48F5249b0A685Bbf3`.

## Failing

- Direct-mode tests cannot run on this Windows machine. Reproduced on Python 3.14.4 with `genlayer-test` 0.30.0rc2: even the official Hello contract fails in `gltest/direct/loader.py:324` with `PermissionError: [WinError 32]` (temp file kept open by `os.dup2(fd, 0)` then `os.unlink`). Direct mode needs a Linux/CI host or Studio.
- No `tests/` yet: `contract/TEST_CASES.md` is still a plan, not executable tests.
- `genvm-lint` is not published on PyPI, so no linter run.
- Nothing tested against Studionet yet: deploy is manual, Studionet only, after user approval.

## Next

1. Deploy the contract to Studionet from mpali75244 (manual), then put the address in `site/src/config.js`.
2. Tester: run the four cases in Studio (or direct mode on Linux) against the deployed contract.
3. After the verdicts are stable across three runs, test the site against the deployed address and push to GitHub.
