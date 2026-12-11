# docs/qa: QA hand-off kit

> ⚠️ **Not tested end to end.** The `/qa-culturous` skill and its browser-based steps have never been run. The generated spreadsheets have not been uploaded into the app, so the expected results for the edge-case file (for example whether age 5 is rejected) are unconfirmed. Treat them as a starting point, verify against the app, and correct these docs when something differs.

Start here. Read in this order:

| File | Read it to... |
|---|---|
| [`HANDOFF.md`](./HANDOFF.md) | Learn the project, environments, access you need, known bugs and current QA status |
| [`QA-INSTRUCTIONS.md`](./QA-INSTRUCTIONS.md) | Test any PR/bug/task: setup, test data, test cases, reporting, regression checklist |
| [`SKILL.md`](./SKILL.md) | Let Claude Code run that workflow for you (`/qa-culturous`). Install steps are at the bottom of the file |

Supporting files:

| File | Purpose |
|---|---|
| `generate-qa-data.mjs` | Creates tagged student/facilitator upload spreadsheets. `node docs/qa/generate-qa-data.mjs --count 40 --tag QA-<month>-<initials>` |
| `qa-smoke.mjs` | Read-only check of the QA database (migrations 028/029, RLS). `node docs/qa/qa-smoke.mjs` |
| `patches/student-edit-cohorts-fix.patch` | Drafted fix for issue #368 (`git apply`); verify it is still needed first |
| `reports/PR367_QA_test_summary.md` | Example of a finished QA summary (historical) |
