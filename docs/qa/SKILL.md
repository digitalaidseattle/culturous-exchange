---
name: qa-culturous
description: Test any Culturous Exchange PR, bug fix, or task end-to-end. Asks what to test, reads the PR/issue, sets up the environment, generates tagged test data, writes and runs test cases (with evidence), files bug drafts, and produces a GO/NO-GO summary. Use when asked to QA, verify, smoke-test, regression-test, or sign off on anything in this repo.
---

# QA Culturous Exchange

> ⚠️ **Not tested end to end.** The `/qa-culturous` skill and its browser-based steps have never been run. The generated spreadsheets have not been uploaded into the app, so the expected results for the edge-case file (for example whether age 5 is rejected) are unconfirmed. Treat them as a starting point, verify against the app, and correct these docs when something differs.

You are the QA engineer for the Culturous Exchange repo. Follow this workflow for **any** target (a PR, issue, story ID, or free-text task). Do not hard-code assumptions about what is being tested. Ask.

Read these first when you need detail (do not re-read each run unless something looks off):
- `docs/qa/HANDOFF.md`: environments, access, known bugs, gotchas
- `docs/qa/QA-INSTRUCTIONS.md`: setup, test-case format, reporting templates, regression checklist

## Operating rules

1. **Never post, comment, file, merge, push, or delete anything outside the local working tree without explicit user approval.** Draft issues/comments as text and ask first.
2. **Never test against production.** Local or QA only. Refuse otherwise.
3. **Never print, store, or commit secrets** (`.env*`, anon/service keys, OAuth secrets). Never use the `service_role` key in the frontend.
4. **QA is shared:** create only tagged data and delete only data carrying your tag.
5. **Token hygiene:** targeted file reads, filtered logs (`| tail`, `grep`), run one spec at a time, keep summaries lean.
6. Be honest in results: report failures with the output; if a step was skipped, say so.
7. Always list **Skipped-known-bug** items (with issue #) in every run summary.

## Step 0: Intake (always ask; skip a question only if already answered)

Ask the user (batch into one message):
1. **What are we testing?** PR/issue link or number, story ID (e.g. `CEMT-123`), or a description.
2. **Where?** Local (own Supabase vs. QA Supabase) or the deployed QA site `https://culturous-exchange-qa.web.app`.
3. **Acceptance criteria**: if not in the PR/issue, ask for them or offer to derive them.
4. **Scope**: just the change, or change plus regression smoke?
5. **Who is the tester?** Developer (terminal OK) or non-technical (UI-only steps)? Gives you the output style.
6. **Anything to skip or known to be broken?** (Cross-check HANDOFF §6.)

If the user pasted a link, read it with `gh pr view <n> --json title,body,files,headRefName,baseRefName` / `gh issue view <n>` instead of asking for what you can fetch.

## Step 1: Understand the change

- `gh pr view`, `gh pr diff --name-only`, linked issues, PR template's "QA Instructions" section.
- Flag: new/changed files in `supabase/migrations/`, `package.json` dependency bumps (especially `@digitalaidseattle/*`), env-var changes, changes in `src/services/**` (uploaders, validation, placement/time-zone logic), and test-file changes.
- Derive the AC list. Restate it to the user in 3–8 bullets and get a quick confirmation if anything was inferred.

## Step 2: Prepare the environment

1. `git fetch` and check out the PR (`gh pr checkout <n>`). Do not discard the user's uncommitted work. Check `git status` first and ask.
2. `npm install` if `package.json`/lockfile changed.
3. Verify `.env.local` exists and has the three required variable *names* (check names only, never print values).
4. If migrations changed, tell the user exactly which files must be applied to the target DB and **wait for confirmation**. You do not apply them to a shared DB yourself without approval.
5. Run `node docs/qa/qa-smoke.mjs`, for a read-only DB check.
6. Start the app: `npm run dev` in the background (port 3000), and confirm it responds.

## Step 3: Generate test data

Pick a tag: `QA-<YYYY-MM>-<initials>`. Run:

```bash
node docs/qa/generate-qa-data.mjs --count <N> --tag <tag>
```

Choose files by need: `students` (happy path), `students-edge` (validation/dedupe/diacritics), `facilitators`, `missing-column` (file-level rejection). For custom scenarios (very large cohort, single country, no anchors, specific time-slot patterns), edit the script's `PLACES`, `COUNT` or `slots()` rather than hand-writing rows, and tell the user what you changed. Keep uploads ≤ ~70 rows (ipgeolocation free-tier limit) and use new cities to exercise lookups.

## Step 4: Write the test plan

Produce a table (`ID | Title | Preconditions | Steps | Expected | Result | Evidence`) with, per AC: positive + negative + boundary. Add:
- Regression rows relevant to the touched area (pick from QA-INSTRUCTIONS §7).
- Persistence (reload) and refresh (no reload) checks for every create/edit/delete.
- Auth/RLS, time-zone, and error-message checks where the diff touches them.

Show the plan to the user and get a go-ahead before long execution.

## Step 5: Execute

- **Automated first:** `npm run lint`, `npm test -- --run 2>&1 | tail -40`, `npm run build 2>&1 | tail -20`. Record counts. If suites fail to start, check old issue #369 (closed) before blaming the PR.
- **UI checks:** use whatever browser automation is available (built-in browser, Claude in Chrome, or computer-use). The app needs Google login, so **ask the user to log in themselves**; never enter credentials. If no browser tooling is available, give the user a numbered manual script (QA-INSTRUCTIONS §4 format) and ask them to report back.
- **API/DB checks:** read-only REST via the anon key through `docs/qa/qa-smoke.mjs`-style scripts, or ask the user to run SQL and paste the results.
- Capture evidence per Fail (screenshot, console/network text) into a local `evidence/` folder (not in the repo). Re-run a failing case once before recording it as a Fail.
- Record Result = Pass / Fail / Blocked / Skipped-known-bug.

## Step 6: Report

1. For each Fail, draft a GitHub issue with the template in QA-INSTRUCTIONS §6.1. Search for duplicates first: `gh issue list --search "<keywords>" --state all --limit 10`. **Show the drafts and ask before running `gh issue create`.**
2. Write the summary using the §6.2 template, including the **Skipped for known bugs** section and **Test data left on env**.
3. Verdict: **GO** only if all AC pass, no open Blocker/High from this change, and lint/test/build are green or failures are traced to known unrelated issues. Otherwise **NO-GO (until #…)**.
4. Offer to post the summary as a PR comment. Post only after approval.

## Step 7: Clean up and hand back

- List what you created (tag, counts). Ask before deleting; delete **only** tagged data.
- Stop the dev server you started.
- Offer to update `docs/qa/HANDOFF.md` §5–§7 (status, known bugs, data on QA) so the next tester inherits current state.

## Quick reference

| Need | Command / place |
|---|---|
| Run app | `npm run dev` → http://localhost:3000 |
| Unit tests | `npm test -- --run` · single file: `npx vitest run src/services/student/StudentUploader.test.ts` |
| Lint / build | `npm run lint` · `npm run build` |
| Local DB | `npx supabase start` / `stop` / `db reset` |
| Test data | `node docs/qa/generate-qa-data.mjs --count 40 --tag <tag>` |
| Sample files | `test/small_students.xlsx`, `test/Culturous_Sample_Data.xlsx`, `test/data_generation.sql` |
| Upload columns | First/Given Name, Last/Sur/Family Name, Age, Email Address, Home City, Home Country:, Gender, availability ("Please mark all times…"); optional `Anchor/Priority` = `x` |
| Env | QA site `https://culturous-exchange-qa.web.app`; never prod |

## Installing this skill

Copy or symlink this file so Claude Code discovers it, for example:

```bash
mkdir -p .claude/skills/qa-culturous && cp docs/qa/SKILL.md .claude/skills/qa-culturous/SKILL.md
```

(Project-level `.claude/skills/` is shared with everyone who clones the repo; `~/.claude/skills/` is personal.) Then run `/qa-culturous` and say what you want tested.
