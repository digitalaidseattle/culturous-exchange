# PR #367 (dev to QA) - QA Test Summary
Environment: https://culturous-exchange-qa.web.app (QA Supabase). Date: 2026-12-05.
Evidence: screenshots are attached to GitHub issues #368, #370 and #371.
> Historical example from 2026-12-05. Status of the issues below has changed since; see `docs/qa/HANDOFF.md` §6 for current state.

## Verdict: NO-GO until #368 and #371 are fixed
Data layer is sound (everything saves correctly), but two user-facing regressions caused by this PR block release.

## Bugs caused by this PR (filed on GitHub)
| Issue | Severity | Summary |
|---|---|---|
| #368 | High (blocker) | Student edit fails: PGRST204 'cohorts' column. |
| #371 | High | Tables/cards do not refresh after add/edit/delete (facilitators, cohorts, plans, students, anchor star). Cause: mui 1.0.46 no longer provides RefreshContextProvider; app never adds one. |
| #369 | Medium | vitest.setup.ts imports deleted src/api/Configuration; 15/15 suites fail to start; 4 tests stale. |
| #370 | Low | Cohort column blank for unassigned students (#356 AC says "Not assigned to any cohort"). |

## Passed
| Area | Result |
|---|---|
| Migrations 027-030, login, RLS | Pass |
| Logout and login again | Pass (done by the user; no problems reported) |
| Anonymous access (REST, anon key) | Pass: all tables return no rows, insert blocked by RLS |
| CEMT-95 all 4 generation methods | Pass: selectable, regenerates, label updates, persists after reload |
| CEMT-151 dedupe | Pass: 6 Spokane spellings = 1 lookup |
| CEMT-151 diacritics/case/whitespace | Pass: Sao Paulo variants (accents, caps, spaces, BRAZIL) = 1 lookup, all America/Sao_Paulo |
| CEMT-151 cache preload from existing students | Pass: 2 new Tacoma students = 0 lookups |
| Cohort charts (list page) and empty state | Pass ("No country data available" for empty cohort) |
| Cohort + Time Zone columns | Pass (except #370) |
| Get Started flow | Pass (64 students, 7 groups) |
| Plan export | Pass (xlsx, correct columns) |
| Add student, upload students, student delete | Pass (data saved) |
| Facilitators add/edit/delete | Pass (data saved; UI stale = #371) |
| Cohort create/rename/delete (with plan) | Pass (data saved; UI stale = #371) |
| New plan, delete plan, plan views (board/timeline), group/student detail toggles | Pass |
| Drag student between groups, assign facilitator to group | Pass, persists |
| Anchor toggle | Saves (UI stale = #371) |

## Not tested / needs follow-up
- 429 rate-limit message (cannot be forced against the live API).
- Student edit re-test (blocked by #368).
- Plan quality observation (not filed): 64-student smoke plan has 17 placed, 47 waitlisted (6 anchors), a 1-student group and an empty group. PR rewrote getOverlap (empty-group-first). Could not compare with the pre-PR generator; dev should confirm this is expected for the sample data.
- One-time observation, not reproduced: duplicate group columns (Group 1, Group 1, Group 2, Group 2) after several quick plan-settings submits.

## Out of scope (predate PR)
#341, #344, Total Plan Overlap always 48, facilitator upload, email regex rejecting hyphen/plus. Delete-facilitator dialog says "delete student".

## Test data left on QA
Cohorts "QA Smoke 2026-12-05", one extra empty "(New) Cohort"; students QA Smoke Test A/B, QADup1-6, QASpo2-6, QADia1-4, QAPre1-2, QAAdd One (anchor on), 62 sample students; "Test Facilitator" now has a Fri morning slot.
