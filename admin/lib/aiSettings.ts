// ─── AI Provider Settings ─────────────────────────────────────────────────────
// Stores and retrieves AI provider configuration from Supabase.
// Keys NEVER touch the filesystem or git — zero disk writes.
//
// All callers must `await` these functions since they are async.

import { getServiceClient } from '@/lib/supabase/service'

export interface AiSettingsData {
  ai_provider: 'gemini' | 'openai' | 'anthropic' | 'openrouter'
  ai_api_key: string
  ai_model?: string
  gemini_api_key?: string
  openrouter_api_key?: string
  openai_api_key?: string
  anthropic_api_key?: string
  telegram_bot_token?: string
  telegram_chat_id?: string
  auto_delete_enabled?: boolean
  auto_delete_days?: number
  last_updated?: string
}

export const DEFAULT_AI_SETTINGS: AiSettingsData = {
  ai_provider: 'gemini',
  ai_api_key: '',
  ai_model: 'gemini-3.7-flash',
  gemini_api_key: '',
  openrouter_api_key: '',
  openai_api_key: '',
  anthropic_api_key: '',
  telegram_bot_token: '',
  telegram_chat_id: '',
  auto_delete_enabled: false,
  auto_delete_days: 70,
  last_updated: new Date().toISOString(),
}

/**
 * Maps old/deprecated Gemini model slugs to current working ones
 */
const DEPRECATED_MODEL_MAP: Record<string, string> = {
  'gemini-2.5-flash': 'gemini-3.7-flash',
  'gemini-2.5-flash-preview-05-20': 'gemini-3.7-flash',
  'gemini-2.5-pro': 'gemini-3.7-flash',
  'gemini-2.5-pro-preview-06-05': 'gemini-3.7-flash',
  'gemini-2.0-flash': 'gemini-3.7-flash',
  'gemini-2.0-flash-exp': 'gemini-3.7-flash',
  'gemini-1.5-flash': 'gemini-3.7-flash',
  'gemini-1.5-pro': 'gemini-3.7-flash',
  'gemini-1.5-flash-8b': 'gemini-3.7-flash',
}

function fixDeprecatedModel(model: string): string {
  return DEPRECATED_MODEL_MAP[model] ?? model
}

// Explicit shape of the ai_provider_settings DB row
// (Supabase type-gen may not know about this table yet)
interface AiProviderSettingsRow {
  id: string
  provider: string
  api_key: string
  model_slug: string
  gemini_api_key: string
  openrouter_api_key: string
  openai_api_key: string
  anthropic_api_key: string
  telegram_bot_token: string
  telegram_chat_id: string
  auto_delete_enabled: boolean
  auto_delete_days: number
  updated_at: string
}

/**
 * Read AI & Platform settings from Supabase (service role — bypasses RLS).
 * Falls back to process.env if DB row has empty key fields.
 */
export async function getAiSettings(): Promise<AiSettingsData> {
  try {
    const supabase = getServiceClient()
    const { data: rawData, error } = await (supabase as any)
      .from('ai_provider_settings')
      .select('*')
      .eq('id', 'default')
      .single()

    if (error) {
      console.warn('[aiSettings] DB read error, falling back to env vars:', error.message)
      return envFallback()
    }

    if (!rawData) {
      console.warn('[aiSettings] No row found in ai_provider_settings, falling back to env vars')
      return envFallback()
    }

    const data = rawData as AiProviderSettingsRow

    const provider = (data.provider || 'gemini') as AiSettingsData['ai_provider']

    // Resolve the active key: prefer per-provider slot, fall back to generic api_key, then env var
    const geminiKey =
      data.gemini_api_key ||
      (provider === 'gemini' ? data.api_key : '') ||
      process.env.GEMINI_API_KEY ||
      ''
    const openrouterKey =
      data.openrouter_api_key ||
      (provider === 'openrouter' ? data.api_key : '') ||
      process.env.OPENROUTER_API_KEY ||
      ''
    const openaiKey =
      data.openai_api_key ||
      (provider === 'openai' ? data.api_key : '') ||
      process.env.OPENAI_API_KEY ||
      ''
    const anthropicKey =
      data.anthropic_api_key ||
      (provider === 'anthropic' ? data.api_key : '') ||
      process.env.ANTHROPIC_API_KEY ||
      ''

    // The generic ai_api_key is always the active provider's key
    let activeKey = data.api_key || ''
    if (!activeKey) {
      if (provider === 'gemini') activeKey = geminiKey
      else if (provider === 'openrouter') activeKey = openrouterKey
      else if (provider === 'openai') activeKey = openaiKey
      else if (provider === 'anthropic') activeKey = anthropicKey
    }

    return {
      ai_provider: provider,
      ai_api_key: activeKey,
      ai_model: fixDeprecatedModel(data.model_slug || DEFAULT_AI_SETTINGS.ai_model!),
      gemini_api_key: geminiKey,
      openrouter_api_key: openrouterKey,
      openai_api_key: openaiKey,
      anthropic_api_key: anthropicKey,
      telegram_bot_token: data.telegram_bot_token || process.env.TELEGRAM_BOT_TOKEN || '',
      telegram_chat_id: data.telegram_chat_id || process.env.TELEGRAM_CHANNEL_ID || '',
      auto_delete_enabled: data.auto_delete_enabled ?? false,
      auto_delete_days: data.auto_delete_days ?? 70,
      last_updated: data.updated_at || new Date().toISOString(),
    }
  } catch (err: any) {
    console.warn('[aiSettings] Unexpected error, falling back to env vars:', err?.message)
    return envFallback()
  }
}

/**
 * Env-var-only fallback when DB is unreachable
 */
function envFallback(): AiSettingsData {
  return {
    ...DEFAULT_AI_SETTINGS,
    ai_api_key: process.env.GEMINI_API_KEY || '',
    gemini_api_key: process.env.GEMINI_API_KEY || '',
    openrouter_api_key: process.env.OPENROUTER_API_KEY || '',
    openai_api_key: process.env.OPENAI_API_KEY || '',
    anthropic_api_key: process.env.ANTHROPIC_API_KEY || '',
    telegram_bot_token: process.env.TELEGRAM_BOT_TOKEN || '',
    telegram_chat_id: process.env.TELEGRAM_CHANNEL_ID || '',
  }
}

/**
 * Save AI & Platform settings to Supabase (upsert).
 * Never writes to disk. Only provider, model, and key fields are persisted.
 */
export async function saveAiSettings(
  newSettings: Partial<AiSettingsData>
): Promise<AiSettingsData> {
  const supabase = getServiceClient()

  // Read current state first so we don't blank out un-submitted fields
  const current = await getAiSettings()

  const provider = newSettings.ai_provider || current.ai_provider

  // Determine the incoming API key — ignore masked sentinel values
  let incomingKey = newSettings.ai_api_key?.trim() ?? ''
  if (incomingKey.includes('••••')) incomingKey = '' // masked — keep existing

  // Update the per-provider slot when a real key is submitted
  const geminiKey =
    provider === 'gemini' && incomingKey
      ? incomingKey
      : (newSettings.gemini_api_key?.trim() || current.gemini_api_key || '')
  const openrouterKey =
    provider === 'openrouter' && incomingKey
      ? incomingKey
      : (newSettings.openrouter_api_key?.trim() || current.openrouter_api_key || '')
  const openaiKey =
    provider === 'openai' && incomingKey
      ? incomingKey
      : (newSettings.openai_api_key?.trim() || current.openai_api_key || '')
  const anthropicKey =
    provider === 'anthropic' && incomingKey
      ? incomingKey
      : (newSettings.anthropic_api_key?.trim() || current.anthropic_api_key || '')

  const activeKey = incomingKey || current.ai_api_key || ''

  const telegram_bot_token =
    typeof newSettings.telegram_bot_token === 'string' &&
    newSettings.telegram_bot_token.trim().length > 0 &&
    !newSettings.telegram_bot_token.includes('••••')
      ? newSettings.telegram_bot_token.trim()
      : current.telegram_bot_token || ''

  const telegram_chat_id =
    typeof newSettings.telegram_chat_id === 'string'
      ? newSettings.telegram_chat_id.trim()
      : current.telegram_chat_id || ''

  const row = {
    id: 'default',
    provider,
    api_key: activeKey,
    model_slug: (newSettings.ai_model ?? current.ai_model ?? DEFAULT_AI_SETTINGS.ai_model)!.trim(),
    gemini_api_key: geminiKey,
    openrouter_api_key: openrouterKey,
    openai_api_key: openaiKey,
    anthropic_api_key: anthropicKey,
    telegram_bot_token,
    telegram_chat_id,
    auto_delete_enabled: newSettings.auto_delete_enabled ?? current.auto_delete_enabled ?? false,
    auto_delete_days: newSettings.auto_delete_days ?? current.auto_delete_days ?? 70,
    updated_at: new Date().toISOString(),
  }

  const { error } = await (supabase as any)
    .from('ai_provider_settings')
    .upsert(row, { onConflict: 'id' })

  if (error) {
    console.error('[aiSettings] Failed to save to Supabase:', error.message)
    throw new Error(`Failed to persist AI settings: ${error.message}`)
  }

  return {
    ai_provider: provider,
    ai_api_key: activeKey,
    ai_model: row.model_slug,
    gemini_api_key: geminiKey,
    openrouter_api_key: openrouterKey,
    openai_api_key: openaiKey,
    anthropic_api_key: anthropicKey,
    telegram_bot_token,
    telegram_chat_id,
    auto_delete_enabled: row.auto_delete_enabled,
    auto_delete_days: row.auto_delete_days,
    last_updated: row.updated_at,
  }
}

/**
 * Gets the correct API key for a requested provider
 */
export function getKeyForProvider(provider: string, settings: AiSettingsData): string {
  switch (provider) {
    case 'gemini':
      return settings.gemini_api_key || (settings.ai_provider === 'gemini' ? settings.ai_api_key : '')
    case 'openrouter':
      return settings.openrouter_api_key || (settings.ai_provider === 'openrouter' ? settings.ai_api_key : '')
    case 'openai':
      return settings.openai_api_key || (settings.ai_provider === 'openai' ? settings.ai_api_key : '')
    case 'anthropic':
      return settings.anthropic_api_key || (settings.ai_provider === 'anthropic' ? settings.ai_api_key : '')
    default:
      return settings.ai_api_key
  }
}

/**
 * Mask an API key for safe UI display (e.g. AIzaSy...4X9z)
 * Still used in the test-key endpoint response only.
 */
export function maskApiKey(key: string): string {
  if (!key || key.length < 8) return ''
  const start = key.slice(0, 6)
  const end = key.slice(-4)
  return `${start}••••••••${end}`
}
