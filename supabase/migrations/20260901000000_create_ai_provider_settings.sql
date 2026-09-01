-- ============================================================================
-- ai_provider_settings — dedicated secrets store for AI API keys
-- Never mix with public-readable tables (site_settings holds social links)
-- Apply via: Supabase Dashboard → SQL Editor → Run
-- ============================================================================

CREATE TABLE IF NOT EXISTS ai_provider_settings (
  id                  text        PRIMARY KEY DEFAULT 'default',
  provider            text        NOT NULL DEFAULT 'gemini',
  api_key             text        NOT NULL DEFAULT '',
  model_slug          text        NOT NULL DEFAULT 'gemini-3.7-flash',
  -- Provider-specific key slots (for fallback logic)
  gemini_api_key      text        NOT NULL DEFAULT '',
  openrouter_api_key  text        NOT NULL DEFAULT '',
  openai_api_key      text        NOT NULL DEFAULT '',
  anthropic_api_key   text        NOT NULL DEFAULT '',
  -- Telegram platform settings
  telegram_bot_token  text        NOT NULL DEFAULT '',
  telegram_chat_id    text        NOT NULL DEFAULT '',
  -- Auto-delete feature
  auto_delete_enabled boolean     NOT NULL DEFAULT false,
  auto_delete_days    integer     NOT NULL DEFAULT 70,
  updated_at          timestamptz NOT NULL DEFAULT now()
);

-- Seed default row (safe to run multiple times)
INSERT INTO ai_provider_settings (id)
VALUES ('default')
ON CONFLICT (id) DO NOTHING;

-- ── Row Level Security ───────────────────────────────────────────────────────
ALTER TABLE ai_provider_settings ENABLE ROW LEVEL SECURITY;

-- Only authenticated admins may SELECT (anon / public = zero access)
CREATE POLICY "ai_settings: admin select"
  ON ai_provider_settings FOR SELECT
  USING (is_admin(auth.uid()));

-- Only authenticated admins may INSERT
CREATE POLICY "ai_settings: admin insert"
  ON ai_provider_settings FOR INSERT
  WITH CHECK (is_admin(auth.uid()));

-- Only authenticated admins may UPDATE
CREATE POLICY "ai_settings: admin update"
  ON ai_provider_settings FOR UPDATE
  USING     (is_admin(auth.uid()))
  WITH CHECK (is_admin(auth.uid()));

-- No DELETE policy — single-row config is never deleted

-- ── Drop unused AI columns from site_settings ────────────────────────────────
-- These columns were added by migration 20260816010000 but never actually
-- applied to the live DB. If they somehow exist, drop them safely.
-- (The ALTER TABLE will be a no-op if columns don't exist — Postgres 9.4+ IF EXISTS)
ALTER TABLE site_settings
  DROP COLUMN IF EXISTS ai_provider,
  DROP COLUMN IF EXISTS ai_api_key,
  DROP COLUMN IF EXISTS ai_model,
  DROP COLUMN IF EXISTS gemini_api_key,
  DROP COLUMN IF EXISTS openai_api_key,
  DROP COLUMN IF EXISTS anthropic_api_key,
  DROP COLUMN IF EXISTS openrouter_api_key,
  DROP COLUMN IF EXISTS telegram_bot_token,
  DROP COLUMN IF EXISTS telegram_chat_id;
