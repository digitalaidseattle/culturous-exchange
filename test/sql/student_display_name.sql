BEGIN;

DO $$
DECLARE
  failures integer;
BEGIN
  SELECT count(*) INTO failures
  FROM (VALUES
    ('{"name":"Old Name","first_name":" Ana ","last_name":" Smith "}'::jsonb, 'Ana Smith'),
    ('{"name":"Existing Name","first_name":null,"last_name":null}'::jsonb, 'Existing Name'),
    ('{"name":"Existing Name","first_name":"Ana","last_name":" "}'::jsonb, 'Existing Name')
  ) AS cases(input, expected)
  WHERE public.display_name(jsonb_populate_record(NULL::public.student, input)) IS DISTINCT FROM expected;

  IF failures > 0 THEN
    RAISE EXCEPTION '% display-name cases failed', failures;
  END IF;
END;
$$;

ROLLBACK;
