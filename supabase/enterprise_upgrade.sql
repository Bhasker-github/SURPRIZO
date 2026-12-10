-- ============================================================================
-- SURPRIZO Enterprise Governance, Security & Operations Upgrade Migration
-- ============================================================================
-- Run this in Supabase SQL Editor after your base SURPRIZO schema.sql
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. Extend profiles with enterprise roles & account lockout tracking
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS failed_login_attempts INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS locked_until TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS last_login_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'active';

-- 2. Active Sessions & Device Tracking
CREATE TABLE IF NOT EXISTS public.user_sessions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  session_token_hash TEXT UNIQUE NOT NULL,
  ip_address TEXT NOT NULL,
  device_name TEXT NOT NULL,
  browser_info TEXT NOT NULL,
  remember_me BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_surprizo_sessions_user ON public.user_sessions(user_id, is_active);

-- 3. Immutable Audit & Compliance Logs
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  actor_email TEXT,
  action TEXT NOT NULL CHECK (action IN (
    'LOGIN', 'LOGOUT', 'FAILED_LOGIN', 'CREATE', 'UPDATE', 'DELETE',
    'PERMISSION_CHANGE', 'CONFIG_CHANGE', 'SECURITY_EVENT', 'DATA_ACCESS'
  )),
  module_name TEXT NOT NULL,
  ip_address TEXT NOT NULL,
  device_details TEXT NOT NULL,
  browser_info TEXT NOT NULL,
  old_value JSONB,
  new_value JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_surprizo_audit_created ON public.audit_logs(created_at DESC);

-- 4. Display Network Device Telemetry & Alerts
CREATE TABLE IF NOT EXISTS public.network_devices (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  venue_id UUID REFERENCES public.venues(id) ON DELETE SET NULL,
  hostname TEXT NOT NULL,
  ip_address TEXT NOT NULL,
  device_type TEXT NOT NULL CHECK (device_type IN ('cinema_projector', 'led_wall', 'media_player', 'gateway', 'server')),
  region TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'online' CHECK (status IN ('online', 'degraded', 'offline', 'maintenance')),
  last_heartbeat_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Enterprise Support & Helpdesk Tickets
CREATE TABLE IF NOT EXISTS public.support_tickets (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  ticket_number TEXT UNIQUE NOT NULL,
  requester_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  category TEXT NOT NULL CHECK (category IN ('booking', 'media', 'venue_network', 'security', 'general')),
  priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('critical', 'high', 'medium', 'low')),
  subject TEXT NOT NULL,
  description TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'resolved', 'closed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. RLS Policies
ALTER TABLE public.user_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.network_devices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_tickets ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Sessions owned by user or admin" ON public.user_sessions
  FOR ALL USING (auth.uid() = user_id OR public.is_admin());

CREATE POLICY "Audit read by admin" ON public.audit_logs
  FOR SELECT USING (public.is_admin());

CREATE POLICY "Network devices read by admin" ON public.network_devices
  FOR SELECT USING (public.is_admin());

CREATE POLICY "Tickets read by requester or admin" ON public.support_tickets
  FOR SELECT USING (auth.uid() = requester_id OR public.is_admin());

CREATE POLICY "Tickets create by authenticated" ON public.support_tickets
  FOR INSERT WITH CHECK (auth.uid() = requester_id);
