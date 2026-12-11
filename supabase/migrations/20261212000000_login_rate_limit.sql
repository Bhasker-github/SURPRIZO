-- Distributed IP-based login rate limiting for production serverless deployments
CREATE TABLE IF NOT EXISTS public.login_rate_limits (
  ip_address TEXT NOT NULL,
  window_start TIMESTAMPTZ NOT NULL,
  attempt_count INTEGER NOT NULL DEFAULT 1,
  PRIMARY KEY (ip_address, window_start)
);

ALTER TABLE public.login_rate_limits ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.consume_login_rate_limit(
  p_ip_address TEXT,
  p_max_attempts INTEGER DEFAULT 15,
  p_window_seconds INTEGER DEFAULT 60
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_window_start TIMESTAMPTZ;
  v_count INTEGER;
BEGIN
  v_window_start := date_trunc('minute', now());

  INSERT INTO public.login_rate_limits (ip_address, window_start, attempt_count)
  VALUES (coalesce(nullif(trim(p_ip_address), ''), 'unknown'), v_window_start, 1)
  ON CONFLICT (ip_address, window_start)
  DO UPDATE SET attempt_count = public.login_rate_limits.attempt_count + 1
  RETURNING attempt_count INTO v_count;

  -- Clean up expired windows older than 1 hour
  DELETE FROM public.login_rate_limits
  WHERE window_start < now() - interval '1 hour';

  RETURN v_count <= p_max_attempts;
END;
$$;

REVOKE ALL ON FUNCTION public.consume_login_rate_limit(TEXT, INTEGER, INTEGER) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.consume_login_rate_limit(TEXT, INTEGER, INTEGER) TO anon, authenticated, service_role;
