-- CEMT-355: Store a student's first and last name separately.
-- The existing name column stays as the full name ("first last") and is
-- kept in sync by the app (CEStudentDao), so every screen that shows
-- student.name keeps working unchanged.
-- Existing rows are not backfilled (only test data exists); they get
-- empty first and last names until the student is edited.
ALTER TABLE student ADD COLUMN first_name TEXT NOT NULL DEFAULT '';
ALTER TABLE student ADD COLUMN last_name TEXT NOT NULL DEFAULT '';
