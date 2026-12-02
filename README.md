# Receipts (account: mpali75244)

Social project for the GenLayer Builders Explorer. Dated claims resolved by AI consensus, with a public track record per address. Zero cost: static site on Cloudflare Pages or Netlify, one Python Intelligent Contract deployed from Studio with this account's wallet.

Files
- PLAN.md: full plan, read first
- GENLAYER_NOTES.md: API notes and consensus rules
- START_PROMPT.md: paste into DeepSeek as the first message in plan mode
- contract/, site/: the agent fills these
- docs/: submission text and demo script

Start: open this folder as the DeepSeek workspace, turn on plan mode, paste START_PROMPT.md. Approve one phase at a time. Phases marked MANUAL are yours (Studio deploy, GitHub push, hosting).

Before starting: screenshot this account's current points as a baseline, and open CallBook and OnRecord in the explorer to confirm Receipts does not overlap.

## Deadline rule

A claim can be resolved only after its deadline has fully passed in UTC, that is strictly after `YYYY-MM-DD 23:59:59 UTC` (from `00:00:00 UTC` on the next day). This is checked on chain in `resolve()` with `datetime.now(timezone.utc)`, which is the transaction timestamp every validator sees, so the frontend cannot bypass it.
