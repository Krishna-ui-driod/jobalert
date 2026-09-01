-- Add AI and Telegram configuration columns to site_settings table
ALTER TABLE site_settings
  ADD COLUMN IF NOT EXISTS ai_provider text DEFAULT 'gemini',
  ADD COLUMN IF NOT EXISTS ai_api_key text,
  ADD COLUMN IF NOT EXISTS ai_model text DEFAULT 'gemini-2.5-flash',
  ADD COLUMN IF NOT EXISTS gemini_api_key text,
  ADD COLUMN IF NOT EXISTS openai_api_key text,
  ADD COLUMN IF NOT EXISTS anthropic_api_key text,
  ADD COLUMN IF NOT EXISTS openrouter_api_key text,
  ADD COLUMN IF NOT EXISTS telegram_bot_token text,
  ADD COLUMN IF NOT EXISTS telegram_chat_id text;
