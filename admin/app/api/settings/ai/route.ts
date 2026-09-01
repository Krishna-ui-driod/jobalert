import { NextRequest, NextResponse } from 'next/server'
import { getAiSettings, saveAiSettings, maskApiKey } from '@/lib/aiSettings'
import { createClient } from '@/lib/supabase/server'

export const runtime = 'nodejs'

/**
 * GET /api/settings/ai
 * Returns current persisted AI settings (with masked key for UI display)
 */
export async function GET() {
  try {
    const settings = getAiSettings()

    return NextResponse.json({
      success: true,
      data: {
        ai_provider: settings.ai_provider,
        ai_model: settings.ai_model || '',
        ai_api_key_masked: maskApiKey(settings.ai_api_key),
        has_api_key: Boolean(settings.ai_api_key && settings.ai_api_key.trim().length > 0),
        telegram_bot_token_masked: maskApiKey(settings.telegram_bot_token || ''),
        telegram_chat_id: settings.telegram_chat_id || '',
        auto_delete_enabled: settings.auto_delete_enabled ?? false,
        auto_delete_days: settings.auto_delete_days ?? 70,
        last_updated: settings.last_updated,
      },
    })
  } catch (err: any) {
    console.error('[GET /api/settings/ai] Error:', err)
    return NextResponse.json({ success: false, error: err.message }, { status: 500 })
  }
}

/**
 * POST /api/settings/ai
 * Updates and permanently saves AI & Platform API keys
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const {
      ai_provider,
      ai_api_key,
      ai_model,
      telegram_bot_token,
      telegram_chat_id,
    } = body

    const current = getAiSettings()

    // Determine new API key: only update if a real non-masked non-empty key was sent
    let newKey = current.ai_api_key
    if (typeof ai_api_key === 'string') {
      const trimmed = ai_api_key.trim()
      if (trimmed.length > 0 && !trimmed.includes('••••')) {
        // A real new key was provided — use it
        newKey = trimmed
      }
      // If trimmed === '' or contains '••••', keep the existing saved key unchanged
    }

    let newTelegramToken = current.telegram_bot_token
    if (typeof telegram_bot_token === 'string') {
      const trimmed = telegram_bot_token.trim()
      if (trimmed.length > 0 && !trimmed.includes('••••')) {
        newTelegramToken = trimmed
      } else if (trimmed === '') {
        newTelegramToken = ''
      }
    }

    const updated = saveAiSettings({
      ai_provider: ai_provider || current.ai_provider || 'gemini',
      ai_api_key: newKey,
      ai_model: ai_model !== undefined ? ai_model.trim() : current.ai_model,
      telegram_bot_token: newTelegramToken,
      telegram_chat_id: telegram_chat_id !== undefined ? telegram_chat_id.trim() : current.telegram_chat_id,
    })

    // Also attempt cloud backup sync to Supabase site_settings if accessible
    try {
      const supabase = createClient()
      await supabase
        .from('site_settings')
        .update({
          telegram_url: current.telegram_chat_id || undefined,
          updated_at: new Date().toISOString(),
        })
        .eq('id', 'default')
    } catch (dbErr) {
      // Non-blocking fallback
    }

    return NextResponse.json({
      success: true,
      message: 'API Key & Provider settings saved permanently! They will remain active across all sessions.',
      data: {
        ai_provider: updated.ai_provider,
        ai_model: updated.ai_model,
        ai_api_key_masked: maskApiKey(updated.ai_api_key),
        has_api_key: Boolean(updated.ai_api_key && updated.ai_api_key.trim().length > 0),
        last_updated: updated.last_updated,
      },
    })
  } catch (err: any) {
    console.error('[POST /api/settings/ai] Error:', err)
    return NextResponse.json({ success: false, error: err.message }, { status: 500 })
  }
}
