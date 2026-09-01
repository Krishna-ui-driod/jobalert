import fs from 'fs'
import path from 'path'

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
  // Auto-delete settings
  auto_delete_enabled?: boolean
  auto_delete_days?: number
  last_updated?: string
}

const SETTINGS_FILE_PATH = path.join(process.cwd(), 'data', 'ai_settings.json')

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
 * Ensures data directory exists
 */
function ensureDataDir() {
  const dir = path.dirname(SETTINGS_FILE_PATH)
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true })
  }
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

/**
 * Get current persisted AI & Platform settings
 */
export function getAiSettings(): AiSettingsData {
  try {
    ensureDataDir()
    if (fs.existsSync(SETTINGS_FILE_PATH)) {
      const content = fs.readFileSync(SETTINGS_FILE_PATH, 'utf-8')
      const parsed = JSON.parse(content)
      return {
        ...DEFAULT_AI_SETTINGS,
        ...parsed,
        // Auto-fix deprecated model names so stale settings.json heals itself
        ai_model: fixDeprecatedModel(parsed.ai_model || DEFAULT_AI_SETTINGS.ai_model!),
        // Fallback to process.env if file has empty key
        ai_api_key: parsed.ai_api_key || process.env.GEMINI_API_KEY || '',
        gemini_api_key: parsed.gemini_api_key || parsed.gemini_api_key_backup || (parsed.ai_provider === 'gemini' ? parsed.ai_api_key : '') || process.env.GEMINI_API_KEY || '',
        openrouter_api_key: parsed.openrouter_api_key || parsed.openrouter_api_key_backup || (parsed.ai_provider === 'openrouter' ? parsed.ai_api_key : '') || process.env.OPENROUTER_API_KEY || '',
        openai_api_key: parsed.openai_api_key || (parsed.ai_provider === 'openai' ? parsed.ai_api_key : '') || process.env.OPENAI_API_KEY || '',
        anthropic_api_key: parsed.anthropic_api_key || (parsed.ai_provider === 'anthropic' ? parsed.ai_api_key : '') || process.env.ANTHROPIC_API_KEY || '',
        telegram_bot_token: parsed.telegram_bot_token || process.env.TELEGRAM_BOT_TOKEN || '',
        telegram_chat_id: parsed.telegram_chat_id || process.env.TELEGRAM_CHANNEL_ID || '',
      }
    }
  } catch (err) {
    console.warn('[aiSettings] Error reading settings file:', err)
  }

  // Fallback to environment variables
  return {
    ...DEFAULT_AI_SETTINGS,
    ai_api_key: process.env.GEMINI_API_KEY || '',
    gemini_api_key: process.env.GEMINI_API_KEY || '',
    openrouter_api_key: process.env.OPENROUTER_API_KEY || '',
    telegram_bot_token: process.env.TELEGRAM_BOT_TOKEN || '',
    telegram_chat_id: process.env.TELEGRAM_CHANNEL_ID || '',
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
 * Save new AI & Platform settings permanently to disk
 */
export function saveAiSettings(newSettings: Partial<AiSettingsData>): AiSettingsData {
  ensureDataDir()
  const current = getAiSettings()

  const provider = newSettings.ai_provider || current.ai_provider

  const updated: AiSettingsData = {
    ...current,
    ...newSettings,
    last_updated: new Date().toISOString(),
  }

  // Also update provider-specific slots
  if (newSettings.ai_api_key && newSettings.ai_api_key.trim().length > 0 && !newSettings.ai_api_key.includes('••••')) {
    if (provider === 'gemini') updated.gemini_api_key = newSettings.ai_api_key.trim()
    if (provider === 'openrouter') updated.openrouter_api_key = newSettings.ai_api_key.trim()
    if (provider === 'openai') updated.openai_api_key = newSettings.ai_api_key.trim()
    if (provider === 'anthropic') updated.anthropic_api_key = newSettings.ai_api_key.trim()
  }

  try {
    fs.writeFileSync(SETTINGS_FILE_PATH, JSON.stringify(updated, null, 2), 'utf-8')
  } catch (err) {
    console.error('[aiSettings] Error writing settings file:', err)
    throw new Error('Failed to persist AI settings to server disk')
  }

  return updated
}

/**
 * Mask an API key for safe UI display (e.g. AIzaSy...4X9z)
 */
export function maskApiKey(key: string): string {
  if (!key || key.length < 8) return ''
  const start = key.slice(0, 6)
  const end = key.slice(-4)
  return `${start}••••••••${end}`
}
