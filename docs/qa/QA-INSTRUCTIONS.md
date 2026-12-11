# QA Instructions: Culturous Exchange

> ⚠️ **Not tested end to end.** The `/qa-culturous` skill and its browser-based steps have never been run. The generated spreadsheets have not been uploaded into the app, so the expected results for the edge-case file (for example whether age 5 is rejected) are unconfirmed. Treat them as a starting point, verify against the app, and correct these docs when something differs.

How to test **any** PR, bug fix or task on this project. It is written for developers first. Steps marked 👤 need no terminal and suit non-technical testers.

Context and current status: [`HANDOFF.md`](./HANDOFF.md). Automation: [`SKILL.md`](./SKILL.md).

---

## 1. The workflow at a glance

1. **Intake**: What am I testing? (PR #, issue #, story ID, or free-text task)
2. **Understand**: Read the PR description, linked issue, and acceptance criteria (AC). Note changed files and migrations.
3. **Prepare env**: right branch/build, migrations applied, test data generated.
4. **Plan**: write test cases from the AC, plus regression and edge cases.
5. **Execute**: record Pass/Fail/Blocked/Skipped for each case with evidence.
6. **Report**: file bugs, write the summary, give a **GO / NO-GO**.
7. **Clean up**: remove (or clearly tag) test data.

Always ask the requester (or yourself) these intake questions first:

- What is being tested (PR/issue/task link)? Which environment (local / QA)?
- What are the acceptance criteria? If none, derive them from the PR description and confirm with the author.
- Does it include DB migrations, dependency bumps, or env-var changes?
- Which known issues should be skipped (see HANDOFF §6)?
- Is there a deadline or a release gate (is this blocking a release)?

## 2. Environment setup (developers)

Prereqs: Node 18, npm, and either Docker + Supabase CLI (local DB) or access to the QA Supabase project.

```bash
git clone https://github.com/digitalaidseattle/culturous-exchange.git && cd culturous-exchange
git fetch origin && git checkout <branch-or-pr>      # or: gh pr checkout <PR#>
npm install
cp .env.example .env.local                           # then fill in values (get from DAS admin)
```

`.env.local` needs `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_IPGEOLOCATION_KEY` (and the Google client ID/secret for local Supabase auth).

**Option A: against QA Supabase** (simplest): set URL and anon key to the QA project. Apply new migrations first (below).
**Option B: local Supabase:** `npx supabase start` (Docker running), copy the API URL and anon key it prints into `.env.local`. `npx supabase db reset` rebuilds the DB from `supabase/migrations` and `seed.sql`.

```bash
npm run dev          # http://localhost:3000  (restart after any .env change)
```

**Migrations:** if the PR touches `supabase/migrations/`, apply them to the target DB *before* testing (Supabase SQL editor, or `npx supabase db push`). CI does not do it.

**Sanity check of the QA DB (read-only):** `node docs/qa/qa-smoke.mjs` (reads `.env.local`) verifies reachability, `student.state` column (migration 029), and that RLS blocks anonymous reads (028).

**Testing the deployed QA site** needs only a browser and an allow-listed Google account. 👤

## 3. Generating test data

Use the generator so data is reproducible, tagged, and safe to delete.

```bash
node docs/qa/generate-qa-data.mjs --count 40 --tag QA-2026-12-<yourinitials>
```

Output goes to `docs/qa/generated/` (don't commit it; add it to `.gitignore` if needed):

| File | Use |
|---|---|
| `<tag>-students.xlsx` | Happy-path upload: diverse countries/cities, weekend slots, every 9th student is an anchor |
| `<tag>-students-edge.xlsx` | Edge cases: dedupe variants (Spokane / `spokane ` / `Spokane, WA`), diacritics (Sao Paulo / São Paulo / BRAZIL), invalid email, plus-address, bad ages, no availability, lowercase anchor marker, duplicate email (**upload after the main file**) |
| `<tag>-facilitators.xlsx` | 6 facilitators with availability |
| `<tag>-missing-column.xlsx` | Header missing `Gender`: the whole file must be **rejected** with a clear message |

Notes:
- All emails are `@example.com`; all names start with the tag. Search the tag in the UI to find and delete your data.
- Upload requires these columns (case-insensitive): First/Given Name in English, Last/Sur/Family Name in English, Your Age (How old are you currently), Email Address, Home City (and State if applicable), Home Country:, Gender, and the long "Please mark all times…" availability column. Optional: `Anchor/Priority` (`x` = anchor) and `State`. Availability is a comma-separated list such as `Saturday morning (7am-12pm), Sunday evening (5pm-10pm)`.
- Real-looking samples live in `test/small_students.xlsx` and `test/Culturous_Sample_Data.xlsx`. SQL seeders: `test/data_generation.sql` (cohorts, plans, groups) and `test/student_rows.sql`.
- Need a one-off record? Use the UI "Add student" form instead. 👤
- **The ipgeolocation free tier is rate-limited.** Keep uploads ≤ ~70 rows, and use *new* cities to exercise the lookup path, since known cities hit the cache.

Need a bigger or custom dataset (e.g. 200 students, all one country, no anchors)? Change the script's `PLACES`/`COUNT`, or ask Claude with the skill: "generate QA data for <scenario>".

## 4. Writing test cases

For each AC, write at least: **one positive, one negative, one boundary**. Then add regression and edge cases.

| ID | Title | Preconditions | Steps | Expected | Result | Evidence |
|---|---|---|---|---|---|---|
| TC-01 | Upload valid students | Logged in, empty cohort | Students → Upload → pick `<tag>-students.xlsx` | N rows added; none failed; Cohort column shows "Not assigned to any cohort" | | |

Result values: **Pass / Fail / Blocked** (cannot run; say why) / **Skipped-known-bug** (include issue #).

Always consider:
- **Data persistence:** reload the page. Did it really save? (UI-stale bugs like #371 can mask this.)
- **Refresh behaviour:** does the table/card update *without* a manual reload?
- **Auth and RLS:** logged-out access shows nothing and writes are blocked; after logout/login, state is correct.
- **Time zones:** local vs. group time toggle, DST-affecting dates, same city written differently.
- **Empty states, long names, special characters/diacritics, duplicate emails.**
- **Toasts/error messages:** the text is accurate and no raw errors (PGRST…) leak to users.
- **Destructive actions:** delete cohort/student/facilitator/plan (confirm dialog text, cascade effect per migration 030).
- **Responsive/browser:** latest Chrome as baseline; spot-check Safari/Firefox if UI changed.

## 5. Execution tips

- Browser DevTools open: Console and Network tabs. Note any 4xx/5xx and the response body.
- Capture a screenshot or short recording for **every Fail** (and for key Passes on AC). Name them `bug<issue#>_<n>_<what>.jpg` or `TC-xx_<what>.png`.
- Change one thing at a time. If a result looks odd, reload and repeat once before filing.
- Local automated checks (run on every PR, record the output counts):
  ```bash
  npm run lint       # must be 0 warnings
  npm test -- --run  # Vitest, unit/component tests
  npm run build      # tsc + vite build must succeed
  ```
  If suites fail to *start*, check whether it is the old `vitest.setup.ts` issue (#369, closed) before blaming the PR.

## 6. Reporting

### 6.1 Filing a bug (GitHub Issue)

Search first for duplicates. Then use this template:

```markdown
**Title:** <Area>: <symptom> (e.g. "Students: edit fails with PGRST204 'cohorts' column")
**Severity:** Blocker | High | Medium | Low
**Found in:** PR #<n> / branch / build, env (QA/local), date
**Steps to reproduce:**
1. ...
**Expected:** ...
**Actual:** ... (include exact error text)
**Evidence:** screenshots, console/network excerpt (redact keys/emails of real people)
**Related:** AC / story ID (CEMT-xxx), regression of #...?
**Suspected cause (optional):** ...
```

Severity guide: **Blocker/High** = core flow broken or data loss/security; **Medium** = feature degraded, workaround exists; **Low** = cosmetic/copy.

### 6.2 Test summary (post on the PR and save in the repo/PR comment)

```markdown
# <PR/Task> - QA Test Summary
Environment: <url/branch>. Date: <YYYY-MM-DD>. Tester: <name>.
## Verdict: GO | NO-GO (until #x, #y fixed)
## Bugs found   (table: issue, severity, summary)
## Passed       (table: area, result)
## Skipped for known bugs   (issue # + one-line reason)  ← always list
## Not tested / follow-up   (with reason)
## Out of scope / pre-existing
## Test data left on env
```

A **GO** requires: all AC passed, no open Blocker/High caused by the change, lint/test/build green (or failures traced to known unrelated issues), and migrations verified on QA.

## 7. Regression checklist (smoke pass: run when a change is broad, or before release)

| # | Area | Check |
|---|---|---|
| 1 | Auth | Login (Google), logout, login again; anonymous access shows nothing |
| 2 | Students | Add; edit (name/age/city); delete; upload valid file; upload bad rows → failed-upload dialog; anchor star toggle |
| 3 | Time zones | Same city in 3 spellings → one lookup; diacritics/case variants; cached city = 0 lookups |
| 4 | Facilitators | Add, edit, delete, availability slots, upload |
| 5 | Cohorts | Create, rename, delete (with plan → cascade); charts and the empty-state text |
| 6 | Get Started | Upload → cohort → plan generated end-to-end (use a ~64-student file) |
| 7 | Plans | Each of the 4 generation methods; label updates and persists after reload; new plan, delete plan; board and timeline views; group/student detail toggles |
| 8 | Groups | Drag a student between groups (persists); assign a facilitator to a group |
| 9 | Export | Plan → xlsx opens; columns correct |
| 10 | Refresh | After every add/edit/delete above, the UI updates without reload |
| 11 | Quality | Plan results sane: waitlist size, no empty groups unexpectedly (compare with previous baseline: 64 students → 17 placed / 47 waitlisted, 6 anchors) |
| 12 | Tech | `npm run lint`, `npm test -- --run`, `npm run build` |

## 8. Cleanup

Delete everything carrying your tag: students, facilitators, cohorts, plans (cohort delete cascades per migration 030). Record anything intentionally left behind under "Test data left on env" in the summary. Never delete data that doesn't carry your tag. QA is shared.

## 9. Non-technical testers 👤

You need: a browser, the QA URL, an allow-listed Google account, the test-data xlsx files from a developer, and this checklist. Work through §7 items 1–10 and send the developer (a) the filled test-case table, (b) screenshots of anything unexpected, and (c) the exact time you saw it. You don't need to file issues; a developer or the skill can do that from your notes.

## 10. Troubleshooting

| Symptom | Likely cause / fix |
|---|---|
| Can't save student: 401 from `api.ipgeolocation.io` | `VITE_IPGEOLOCATION_KEY` missing/empty; set it and restart dev server |
| `PGRST204` / "column not found" | Migration not applied to this DB; apply, then retry (may need schema cache reload) |
| Google login redirect fails locally | Add `http://localhost:3000` to QA project Auth redirect URLs |
| Everything returns empty | Logged out (RLS) or pointing at the wrong Supabase project; check `.env.local` |
| Tests don't start (`Configuration` import error) | Was #369 (closed 2026-12-07); check you are on a branch that includes the fix |
| Table doesn't update after an action but reload shows it | Known issue #371 (refresh context) |
| Supabase local won't start | Docker not running; `npx supabase stop` then `start` |
