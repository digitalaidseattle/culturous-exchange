# QA Hand-off: Culturous Exchange

> ⚠️ **Not tested end to end.** The `/qa-culturous` skill and its browser-based steps have never been run. The generated spreadsheets have not been uploaded into the app, so the expected results for the edge-case file (for example whether age 5 is rejected) are unconfirmed. Treat them as a starting point, verify against the app, and correct these docs when something differs.

**Author:** Raj Shah (outgoing QA) · **Written:** 2026-12-10 · **Audience:** the dev team (primary), occasional non-technical testers

This is the "state of the world" document. How to test is in [`QA-INSTRUCTIONS.md`](./QA-INSTRUCTIONS.md). The Claude Code skill that automates the workflow is [`SKILL.md`](./SKILL.md). Everything here is a snapshot. Verify against GitHub before relying on it.

> No credentials are stored in this repo. Where a secret is needed, this doc says **where to get it** and from whom.

---

## 1. What the product is

Culturous Exchange is a web tool that matches teenage applicants into virtual cultural-exchange groups by **availability (time zone and weekend slots)** and **nationality/diversity**. Facilitators previously grouped up to ~70 applicants by hand.

Core flow: **Students and facilitators are uploaded or added → enrolled in a Cohort → a Plan generates Groups (placements) → facilitators are assigned to groups → the plan is exported to xlsx.**

| Area | Page / code | What it does |
|---|---|---|
| Home | `src/pages/home` | "Get Started" flow (upload → cohort → plan) and current-cohort card |
| Students | `src/pages/students` | Add, edit, delete, upload xlsx; cohort and time zone columns; anchor star |
| Facilitators | `src/pages/facilitators` | Add, edit, delete, upload, availability |
| Cohorts | `src/pages/cohorts` | Create, rename, delete; country charts |
| Plan | `src/pages/plan` | Generate plans (4 methods), board and timeline views, drag students between groups, assign facilitators, export |
| Services | `src/services/**` | Uploaders, validation, placement algorithm, time-zone lookup (with cache) |
| DAOs | `src/api/**` | Supabase access |

Stack: React + TypeScript + MUI, Vite, Supabase (Postgres, Auth with Google OAuth, RLS), Firebase Hosting, Vitest.

## 2. Environments

| Env | URL | Backend | Notes |
|---|---|---|---|
| Local | http://localhost:3000 | Local Supabase (Docker) **or** the QA Supabase project | `npm run dev`. `.env.local` overrides `.env` |
| **QA** | https://culturous-exchange-qa.web.app | QA Supabase project | Where PRs into the QA branch are verified. Shared, so **leave only tagged test data** |
| Production | `<PRODUCTION_URL: TBD>` | Prod Supabase | **Never test here** |

- **Migrations are NOT applied automatically by CI.** Before testing any branch that adds files in `supabase/migrations/`, apply them to QA (SQL editor or `supabase db push`). A missing migration looks like an app bug (for example `PGRST204 column not found`).
- Login is **Google OAuth**. The tester's Google account must be allowed on the project. `http://localhost:3000` must be in the QA project's Auth redirect URLs for local runs.
- Student and facilitator creation calls ipgeolocation.io to resolve time zones. Without `VITE_IPGEOLOCATION_KEY`, saving fails with 401 (free plan is enough). Results are cached per normalized city/country.

## 3. Access you need (request these on day 1)

| Access | Get it from | Used for |
|---|---|---|
| GitHub write/triage on `digitalaidseattle/culturous-exchange` | Repo admin / DAS lead | File issues, label, comment on PRs |
| Supabase QA project (dashboard and anon key) | DAS admin | Applying migrations, inspecting data, `.env.local` |
| `.env.local` values (ipgeolocation key, Google client ID/secret) | DAS admin ("Contact Admin" in README) | Running locally |
| Google account allow-listed for QA login | DAS admin | Logging in to QA |
| Firebase hosting (read) | DAS admin | Check which build is live |

Never use the Supabase `service_role` key in the frontend, and never paste keys in issues or PRs.

## 4. Where QA work lives

- **Defects and findings:** GitHub Issues on the repo (see the filed ones in §6). Attach screenshots and evidence there.
- **PR checklist:** `.github/pull_request_template.md` ("QA Instructions, Screenshots, Recordings" section is what testers should read first).
- **Jira-style keys** in code and PRs (`CEMT-95`, `CEMT-151`, ...) are the story IDs. Use them in test-case names.
- **Files in this repo:** `docs/qa/qa-smoke.mjs` (read-only QA DB check), `docs/qa/patches/student-edit-cohorts-fix.patch` (drafted fix for #368), `docs/qa/reports/PR367_QA_test_summary.md` (the last full test summary, a good model for new ones). Screenshots (`evidence/`) are attached to the GitHub issues.

## 5. Last known QA status (as of 2026-12-05, PR #367 dev → QA)

**Verdict at the time: NO-GO until #368 and #371 were fixed.** Re-verify current status on GitHub.

Passed: migrations 027–030, login/logout, RLS (anon gets no rows and inserts are blocked), all 4 plan-generation methods, CEMT-151 time-zone dedupe and diacritics and cache preload, cohort charts and empty state, Get Started flow, plan export, add/upload/delete student, facilitator CRUD, cohort CRUD, plan views, drag-between-groups, facilitator-to-group assignment.

Not tested or needing follow-up:
- 429 rate-limit message (cannot be forced on the live API).
- Student edit re-test (was blocked by #368).
- Plan quality: a 64-student smoke plan placed 17 and waitlisted 47 (6 anchors), with one 1-student group and one empty group. The `getOverlap` rewrite (empty-group-first) was not compared to the old generator. Dev should confirm that's expected.
- One non-reproduced observation: duplicate group columns after several quick plan-settings submits.

## 6. Known bugs and open items

Re-checked against GitHub on 2026-12-10. Note the branch flow: PR #367 (`dev` → `qa`) is merged, but those changes have **not reached `main`** (`main` is at the merge of PR #351), so these bugs show up on `qa`/`dev`, not `main`. Fix PRs target `dev` and are still **open and unmerged**, so the bugs are still present on `dev`/QA until they land.

| Issue | Severity | Summary | Status | Fix PR |
|---|---|---|---|---|
| #368 | High | Student edit fails: PGRST204 `cohorts` column | Open | #374 (`CEMT-368-fix-student-upsert`, open); older draft in `docs/qa/patches/student-edit-cohorts-fix.patch` is probably superseded |
| #371 | High | Tables/cards don't refresh after add/edit/delete (`@digitalaidseattle/mui` 1.0.46 dropped `RefreshContextProvider`) | Open | #373 (`CEMT-371-restore-refresh`, open) |
| #370 | Low | Cohort column blank for unassigned students (AC: "Not assigned to any cohort") | Open | #378 (`CEMT-370-improve-labels`, open) |
| #369 | Medium | `vitest.setup.ts` imports deleted `src/api/Configuration`; most test suites fail to start | Closed 2026-12-07 | #375 (`dev` → `qa`, open). **`dev` still fails to start ~10 suites until this lands** |
| #341 | n/a | Get Started shows "Error adding students (1)" for `Culturous_Sample_Data.xlsx` | Open, pre-existing | none seen |
| #344 | n/a | No visible edit control for students (double-click only) | Open, pre-existing | none seen |
| n/a | Low | Total Plan Overlap always 48; facilitator upload issues; email regex rejects hyphen/plus; delete-facilitator dialog says "delete student" | Not filed by me; confirm before re-reporting | #376 (`CEMT-343-delete-text-change`) may cover the delete dialog text |

Also open and worth knowing when testing: #377 (first/last names), #366 (balanced countries), #363 (add student to cohort), #379 (replaces test spreadsheets).

**Rule:** before filing, search GitHub issues for the symptom to avoid duplicates. Mark known issues as skipped-with-ticket in test runs instead of re-failing them.

## 7. Test data currently on QA (clean up when convenient)

Cohort `QA Smoke 2026-12-05` and an empty `(New) Cohort`. Students: `QA Smoke Test A/B`, `QADup1-6`, `QASpo2-6`, `QADia1-4`, `QAPre1-2`, `QAAdd One` (anchor), plus 62 sample students. "Test Facilitator" has a Fri morning slot.

New test data should be generated with `docs/qa/generate-qa-data.mjs` (see the instructions doc). It tags everything so cleanup is easy.

## 8. Gotchas I learned the hard way

1. **"Data saved but UI looks stale"** is its own bug class (#371). Always reload and re-check before declaring a failure or a pass. Record both.
2. A **PGRST204 / "column not found"** error usually means an unapplied migration or a stale schema cache, not necessarily a code bug. Check the migrations first.
3. The time-zone cache means the second student in the same city makes **0 lookups**. That's by design (CEMT-151). To test lookups, use a *new* city.
4. QA is shared. Prefix everything you create with your tag so you don't delete someone else's data.
5. Rate limits on ipgeolocation affect large uploads. Prefer 40–70 rows at most per run.
6. Anchor marker in upload: column `Anchor/Priority` with value `x`/`X`.
7. `.env.local` changes require restarting `npm run dev`.
8. Unit tests added alongside this hand-off: `src/api/ceCohortDao.test.ts`, `src/pages/home/CurrentCohortCard.test.tsx`, `src/pages/home/GetStartedCard.test.tsx` (21 tests, passing when added).

## 9. Suggested first week for the new tester

1. Get access (§3) and run the app locally against QA.
2. Run `npm test` and `npm run lint`. Compare to the baseline in §5/§6.
3. Generate data and do a full smoke pass using the regression checklist in `QA-INSTRUCTIONS.md` §7.
4. Pick the next PR. Use the skill (`/qa-culturous`) or the manual workflow.
