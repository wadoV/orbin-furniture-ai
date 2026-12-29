-- ================================================================
-- Orbin AI — Migration 014: RLS en las 4 tablas expuestas (CRITICAL del Advisor)
--   b2b_leads · nurture_tasks · rrss_pillars · rrss_posts
--
-- Mapa de accesos (claude/SEGURIDAD_RLS_INFORME_2026-12-29.md §1): ningún código del repo
-- las usa; las escriben automatizaciones externas con la clave de servicio. No hay flujo
-- público (anon) ni uso con sesión de usuario → mínimo privilegio:
--   · anon          → sin acceso (ni SELECT ni INSERT)
--   · authenticated → sin acceso
--   · service_role  → acceso completo (BYPASSRLS; la política explícita es declarativa)
--
-- Defensa en profundidad: además de RLS sin políticas para anon/authenticated se REVOCAN sus
-- privilegios de tabla y de secuencia, de modo que una política futura mal escrita no reabre
-- la puerta sin un GRANT explícito.
-- Idempotente: se puede correr más de una vez. Rollback: ver informe §3.
-- ================================================================

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['b2b_leads','nurture_tasks','rrss_pillars','rrss_posts'] LOOP
    IF to_regclass('public.' || t) IS NOT NULL THEN
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
      EXECUTE format('REVOKE ALL ON TABLE public.%I FROM anon, authenticated', t);
      EXECUTE format('DROP POLICY IF EXISTS "service_role_all" ON public.%I', t);
      EXECUTE format('CREATE POLICY "service_role_all" ON public.%I FOR ALL TO service_role USING (true) WITH CHECK (true)', t);
    END IF;
  END LOOP;
END $$;

-- Las columnas identity usan secuencias propias: tampoco deben quedar al alcance de anon/authenticated.
DO $$
DECLARE s record;
BEGIN
  FOR s IN
    SELECT n.nspname, c.relname
    FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE c.relkind = 'S' AND n.nspname = 'public'
      AND c.relname IN ('b2b_leads_id_seq','nurture_tasks_id_seq','rrss_pillars_id_seq','rrss_posts_id_seq')
  LOOP
    EXECUTE format('REVOKE ALL ON SEQUENCE %I.%I FROM anon, authenticated', s.nspname, s.relname);
  END LOOP;
END $$;
