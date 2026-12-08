-- CEMT-355: Add first and last name columns to student and facilitators.
-- All non-primary-key columns on these tables allow NULL.

ALTER TABLE student ADD COLUMN IF NOT EXISTS first_name TEXT;
ALTER TABLE student ADD COLUMN IF NOT EXISTS last_name TEXT;

ALTER TABLE facilitators ADD COLUMN IF NOT EXISTS first_name TEXT;
ALTER TABLE facilitators ADD COLUMN IF NOT EXISTS last_name TEXT;
