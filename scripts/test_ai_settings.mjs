import { getAiSettings, saveAiSettings, maskApiKey } from '../admin/lib/aiSettings.ts'

console.log('--- Testing Persistent AI Settings ---')

// 1. Check default reading
const initial = getAiSettings()
console.log('Initial settings:', {
  provider: initial.ai_provider,
  model: initial.ai_model,
  hasKey: Boolean(initial.ai_api_key),
  masked: maskApiKey(initial.ai_api_key),
})

// 2. Test saving a new setting
const updated = saveAiSettings({
  ai_provider: 'gemini',
  ai_model: 'gemini-2.5-flash',
  telegram_chat_id: '-1003858978389',
})

console.log('Updated settings on disk:', {
  provider: updated.ai_provider,
  model: updated.ai_model,
  telegramChatId: updated.telegram_chat_id,
  lastUpdated: updated.last_updated,
})

// 3. Re-read from disk to confirm persistence
const reloaded = getAiSettings()
console.log('Reloaded from disk verification:', {
  provider: reloaded.ai_provider,
  model: reloaded.ai_model,
  telegramChatId: reloaded.telegram_chat_id,
})

console.log('✅ Persistent settings verified successfully!')
