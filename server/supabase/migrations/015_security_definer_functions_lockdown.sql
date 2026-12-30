-- ================================================================
-- Orbin AI — Migration 015: cierre de funciones SECURITY DEFINER (Advisor)
--   increment_ai_usage · set_feedback_user_id  → sin EXECUTE para PUBLIC/anon/authenticated
--   set_updated_at · increment_ai_usage · set_feedback_user_id → search_path fijo
--
-- Mapa de llamadores (claude/SEGURIDAD_FUNCIONES_INFORME_2026-12-29.md §1):
--   · increment_ai_usage: sólo server/src/middleware/planLimits.js, con SUPABASE_SERVICE_KEY
--     (rol service_role), tras requireAuth. Ningún flujo anon/authenticated la usa.
--   · set_feedback_user_id: función de TRIGGER (trg_beta_feedback_user). Postgres comprueba
--     EXECUTE al CREAR el trigger, no al dispararlo → revocarla no rompe el INSERT de feedback.
--   · set_updated_at: función de trigger SIN SECURITY DEFINER; sólo se le fija search_path
--     (su EXECUTE no se toca: no es el hallazgo y no es escalable a otro usuario).
--
-- search_path = '' (vacío): ninguno de los tres cuerpos depende de resolución implícita
-- (public.ai_usage va calificada, auth.uid() también, now() vive en pg_catalog).
-- Se opera sobre TODAS las sobrecargas del nombre (la 008 versionada declara una firma de 3
-- argumentos; la desplegada hoy es (uuid, date)) para que ninguna quede abierta.
-- Idempotente. Rollback: ver informe §5.
-- ================================================================

DO $$
DECLARE f record;
BEGIN
  FOR f IN
    SELECT p.oid::regprocedure AS sig, p.proname
    FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname IN ('increment_ai_usage', 'set_feedback_user_id', 'set_updated_at')
  LOOP
    EXECUTE format('ALTER FUNCTION %s SET search_path = %L', f.sig, '');
    IF f.proname IN ('increment_ai_usage', 'set_feedback_user_id') THEN
      EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC, anon, authenticated', f.sig);
      EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role', f.sig);
    END IF;
  END LOOP;
END $$;
