CREATE FUNCTION public.display_name(public.student)
RETURNS text
LANGUAGE sql
STABLE
SECURITY INVOKER
AS $$
  -- Match JavaScript String.trim() so database and UI names agree.
  WITH whitespace AS (
    SELECT U&'\0009\000A\000B\000C\000D\0020\00A0\1680\2000\2001\2002\2003\2004\2005\2006\2007\2008\2009\200A\2028\2029\202F\205F\3000\FEFF' AS chars
  ), names AS (
    SELECT btrim($1.first_name, chars) AS first_name,
           btrim($1.last_name, chars) AS last_name
    FROM whitespace
  )
  SELECT CASE
    WHEN NULLIF(first_name, '') IS NOT NULL AND NULLIF(last_name, '') IS NOT NULL
      THEN first_name || ' ' || last_name
    ELSE $1.name
  END
  FROM names;
$$;
