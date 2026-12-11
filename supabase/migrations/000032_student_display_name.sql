CREATE FUNCTION public.display_name(public.student)
RETURNS text
LANGUAGE sql
STABLE
SECURITY INVOKER
AS $$
  SELECT CASE
    WHEN NULLIF(btrim($1.first_name), '') IS NOT NULL
     AND NULLIF(btrim($1.last_name), '') IS NOT NULL
      THEN btrim($1.first_name) || ' ' || btrim($1.last_name)
    ELSE $1.name
  END;
$$;
