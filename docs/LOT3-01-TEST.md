# Ma Vie – TEST uniquement

Dans le projet **Ma Vie - TEST**, ouvre une nouvelle requête SQL avec le rôle postgres. Copie tout le bloc ci-dessous et lance-le en une fois. Le script refuse de modifier un schéma public contenant déjà des tables. Il ne crée aucun compte et ne copie aucune donnée. Il faut conserver ces tables pour les essais suivants.

```sql
-- MA VIE - TEST UNIQUEMENT
BEGIN;
SET LOCAL search_path = pg_catalog, public;
SET LOCAL lock_timeout = '3s';

DO $guard$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_tables WHERE schemaname = 'public') THEN
    RAISE EXCEPTION 'Arrêt : le schéma public contient déjà des tables.';
  END IF;
  IF to_regclass('auth.users') IS NULL OR to_regprocedure('auth.uid()') IS NULL THEN
    RAISE EXCEPTION 'Supabase Auth introuvable.';
  END IF;
END;
$guard$;

CREATE FUNCTION public.mavie_updated_at() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog
AS $fn$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$fn$;

DO $setup$
DECLARE
  t text;
  rel regclass;
BEGIN
  FOREACH t IN ARRAY ARRAY['daily_logs','user_settings','meal_state','cooking_sessions'] LOOP
    EXECUTE format('CREATE TABLE public.%I (
      user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
      data jsonb NOT NULL DEFAULT ''{}''::jsonb,
      updated_at timestamptz NOT NULL DEFAULT now(),
      %s)', t, CASE WHEN t='daily_logs'
        THEN 'log_date date NOT NULL, PRIMARY KEY (user_id,log_date)'
        ELSE 'PRIMARY KEY (user_id)' END);
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',t);
    EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC, anon, authenticated',t);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE ON public.%I TO authenticated',t);
    EXECUTE format('CREATE POLICY mavie_select ON public.%I FOR SELECT TO authenticated
      USING ((SELECT auth.uid())=user_id)',t);
    EXECUTE format('CREATE POLICY mavie_insert ON public.%I FOR INSERT TO authenticated
      WITH CHECK ((SELECT auth.uid())=user_id)',t);
    EXECUTE format('CREATE POLICY mavie_update ON public.%I FOR UPDATE TO authenticated
      USING ((SELECT auth.uid())=user_id) WITH CHECK ((SELECT auth.uid())=user_id)',t);
    EXECUTE format('CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.%I
      FOR EACH ROW EXECUTE FUNCTION public.mavie_updated_at()',t);
    rel := format('public.%I',t)::regclass;
    IF NOT (SELECT relrowsecurity FROM pg_class WHERE oid=rel)
       OR (SELECT count(*) FROM pg_policy WHERE polrelid=rel) <> 3
       OR has_table_privilege('anon',rel,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
       OR has_table_privilege('authenticated',rel,'DELETE,TRUNCATE,REFERENCES,TRIGGER')
       OR NOT has_schema_privilege('authenticated','public','USAGE')
       OR NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid=rel
         AND confrelid='auth.users'::regclass AND contype='f' AND confdeltype='c')
    THEN RAISE EXCEPTION 'Contrôle des protections échoué sur %',t;
    END IF;
  END LOOP;
END;
$setup$;

CREATE INDEX daily_logs_user_updated_idx ON public.daily_logs(user_id,updated_at);
COMMENT ON INDEX public.daily_logs_user_updated_idx IS 'Ma Vie lot 0 v1';
NOTIFY pgrst, 'reload schema';
COMMIT;

SELECT t.tablename, t.rowsecurity AS rls, count(p.policyname) AS politiques
FROM pg_tables t LEFT JOIN pg_policies p
  ON p.schemaname=t.schemaname AND p.tablename=t.tablename
WHERE t.schemaname='public'
  AND t.tablename IN ('daily_logs','user_settings','meal_state','cooking_sessions')
GROUP BY t.tablename,t.rowsecurity ORDER BY t.tablename;
```

Le résultat attendu est de quatre lignes, chacune avec **rls = true** et **politiques = 3**. Si une erreur apparaît, conserve le message. Ne supprime aucune table pour contourner le contrôle.
