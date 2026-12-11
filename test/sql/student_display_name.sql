BEGIN;

DO $$
DECLARE
  actual text;
  student_row public.student;
  names text[];
BEGIN
  student_row := jsonb_populate_record(NULL::public.student, '{"name":"Previous Name","first_name":"  Ana María ","last_name":" de la Cruz "}');
  actual := public.display_name(student_row);
  IF actual IS DISTINCT FROM 'Ana María de la Cruz' THEN
    RAISE EXCEPTION 'Expected combined names, got %', actual;
  END IF;

  student_row := jsonb_populate_record(NULL::public.student, '{"name":"Existing Name","first_name":null,"last_name":null}');
  IF public.display_name(student_row) IS DISTINCT FROM 'Existing Name' THEN
    RAISE EXCEPTION 'Expected fallback for legacy name';
  END IF;

  student_row := jsonb_populate_record(NULL::public.student, '{"name":"Existing Name","first_name":"Ana","last_name":"  "}');
  IF public.display_name(student_row) IS DISTINCT FROM 'Existing Name' THEN
    RAISE EXCEPTION 'Expected fallback for incomplete name';
  END IF;

  student_row := jsonb_populate_record(NULL::public.student, '{"name":"Existing Name","first_name":" ","last_name":"Smith"}');
  IF public.display_name(student_row) IS DISTINCT FROM 'Existing Name' THEN
    RAISE EXCEPTION 'Expected fallback for blank first name';
  END IF;
  student_row := jsonb_populate_record(NULL::public.student, '{"name":"Existing Name","first_name":"\tAna\n","last_name":"\u00a0Smith\u00a0"}');
  IF public.display_name(student_row) IS DISTINCT FROM 'Ana Smith' THEN
    RAISE EXCEPTION 'Expected whitespace to be trimmed from each name';
  END IF;

  student_row := jsonb_populate_record(NULL::public.student, '{"name":"Existing Name","first_name":"\t\n","last_name":"Smith"}');
  IF public.display_name(student_row) IS DISTINCT FROM 'Existing Name' THEN
    RAISE EXCEPTION 'Expected fallback for whitespace-only first name';
  END IF;

  SELECT array_agg(public.display_name(s) ORDER BY public.display_name(s))
  INTO names
  FROM (
    SELECT jsonb_populate_record(NULL::public.student, value) AS s
    FROM jsonb_array_elements('[{"name":"Zoe Legacy"},{"name":"Old","first_name":"Ana","last_name":"Smith"},{"name":"Ben Legacy"}]')
  ) students;
  IF names IS DISTINCT FROM ARRAY['Ana Smith', 'Ben Legacy', 'Zoe Legacy'] THEN
    RAISE EXCEPTION 'Unexpected sort order: %', names;
  END IF;

  SELECT array_agg(public.display_name(s) ORDER BY public.display_name(s))
  INTO names
  FROM (
    SELECT jsonb_populate_record(NULL::public.student, value) AS s
    FROM jsonb_array_elements('[{"name":"Zoe Legacy"},{"name":"Old","first_name":"Ana","last_name":"Smith"},{"name":"Ben Legacy"}]')
  ) students
  WHERE public.display_name(s) ILIKE '%legacy%';
  IF names IS DISTINCT FROM ARRAY['Ben Legacy', 'Zoe Legacy'] THEN
    RAISE EXCEPTION 'Unexpected filtered results: %', names;
  END IF;
END;
$$;

ROLLBACK;
