-- ================================================================
-- Orbin AI — Migration 016: UNA sola verdad versionada para la cuota diaria de IA
-- (ronda «Verdad de planes», 2026-12-30)
--
-- PROBLEMA QUE CIERRA
--   La función desplegada en Supabase (increment_ai_usage(p_user_id uuid, p_day_key date), creada a mano
--   en el panel) NO era la del repo (008: (uuid, date, text) sobre ai_usage(day, count, last_feature),
--   nunca aplicada). planLimits.js llamaba con p_day/p_feature, parámetros que no existen en la real →
--   la RPC fallaba → fail-open → ai_usage con 0 filas: la cuota gratuita no regía.
--
-- SALIDA ELEGIDA: la migración redefine la función sobre la TABLA REAL (día = day_key, conteo =
--   request_count, PK id, UNIQUE (user_id, day_key), FK a auth.users ON DELETE CASCADE, RLS activa).
--   Motivo: es la forma que ya está en producción, con 0 filas y sin datos que migrar; adoptar la forma
--   de la 008 habría exigido renombrar columnas, rehacer PK y constraints en caliente por un beneficio nulo.
--   La 008 queda SUPERADA por esta migración (se reduce a un stub documental: no crea nada).
--
-- Idempotente: sobre una base nueva crea la tabla; sobre la de producción no cambia nada salvo
-- redefinir las funciones. Rollback: ver claude/VERDAD_PLANES_INFORME_2026-12-30.md §T1.
-- Seguridad (015 sigue vigente): EXECUTE sólo para service_role, SECURITY DEFINER con search_path fijo ''.
-- ================================================================

CREATE TABLE IF NOT EXISTS public.ai_usage (
  id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  day_key       DATE        NOT NULL,
  request_count INTEGER     NOT NULL DEFAULT 1,
  created_at    TIMESTAMPTZ DEFAULT now(),
  updated_at    TIMESTAMPTZ DEFAULT now(),
  CONSTRAINT unique_user_day UNIQUE (user_id, day_key)
);

-- Sin políticas: anon/authenticated no tocan la tabla; el servidor escribe con service_role.
ALTER TABLE public.ai_usage ENABLE ROW LEVEL SECURITY;

-- La sobrecarga de la 008 (uuid, date, text) nunca debe coexistir con la vigente.
DROP FUNCTION IF EXISTS public.increment_ai_usage(uuid, date, text);

-- Incremento atómico. Devuelve el conteo YA INCLUIDA esta llamada.
CREATE OR REPLACE FUNCTION public.increment_ai_usage(p_user_id uuid, p_day_key date)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_count integer;
BEGIN
  INSERT INTO public.ai_usage (user_id, day_key, request_count)
  VALUES (p_user_id, p_day_key, 1)
  ON CONFLICT (user_id, day_key)
  DO UPDATE SET request_count = public.ai_usage.request_count + 1, updated_at = now()
  RETURNING request_count INTO v_count;
  RETURN v_count;
END;
$$;

REVOKE ALL ON FUNCTION public.increment_ai_usage(uuid, date) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.increment_ai_usage(uuid, date) TO service_role;

-- Lectura del consumo del día (para pintar «3 de 5» en la UI). Se recrea limpia: si una base vieja trae la
-- variante de la 008 (parámetro p_day), CREATE OR REPLACE no podría renombrar parámetros.
DROP FUNCTION IF EXISTS public.get_ai_usage(uuid, date);
CREATE FUNCTION public.get_ai_usage(p_user_id uuid, p_day_key date)
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT COALESCE((SELECT request_count FROM public.ai_usage WHERE user_id = p_user_id AND day_key = p_day_key), 0);
$$;

REVOKE ALL ON FUNCTION public.get_ai_usage(uuid, date) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_ai_usage(uuid, date) TO service_role;
