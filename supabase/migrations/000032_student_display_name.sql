CREATE FUNCTION public.display_name(public.student)
RETURNS text
LANGUAGE sql
STABLE
SECURITY INVOKER
AS $$
  SELECT CASE
    WHEN NULLIF($1.first_name, '') IS NOT NULL
     AND NULLIF($1.last_name, '') IS NOT NULL
      THEN $1.first_name || ' ' || $1.last_name
    ELSE $1.name
  END;
$$;
