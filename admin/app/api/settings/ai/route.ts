import { NextRequest, NextResponse } from 'next/server'
import { getAiSettings, saveAiSettings } from '@/lib/aiSettings'
import { createClient } from '@/lib/supabase/server'

export const runtime = 'nodejs'

/**
 * GET /api/settings/ai
 * Returns current AI settings metadata for the UI.
 * Write-only design: the API key value is NEVER returned to the browser.
 * The UI receives only a boolean (has_api_key) + provider/model/timestamp.
 */
export async function GET() {
  try {
    const settings = await getAiSettings()

    return NextResponse.json({
      success: true,
      data: {
        ai_provider: settings.ai_provider,
        ai_model: settings.ai_model || '',
        // Write-only: no key value or masked key returned
        has_api_key: Boolean(settings.ai_api_key && settings.ai_api_key.trim().length > 0),
        telegram_chat_id: settings.telegram_chat_id || '',
        // Telegram token existence indicator only
        has_telegram_token: Boolean(settings.telegram_bot_token && settings.telegram_bot_token.trim().length > 0),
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
 * Updates and permanently saves AI & Platform API keys to Supabase.
 * Keys are written server-side only — never echoed back.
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
      auto_delete_enabled,
      auto_delete_days,
    } = body

    const updated = await saveAiSettings({
      ai_provider,
      ai_api_key,
      ai_model,
      telegram_bot_token,
      telegram_chat_id,
      auto_delete_enabled,
      auto_delete_days,
    })

    // Non-blocking: sync telegram_chat_id to site_settings for the public frontend
    try {
      const supabase = createClient()
      if (telegram_chat_id !== undefined) {
        await supabase
          .from('site_settings')
          .update({
            telegram_url: telegram_chat_id || undefined,
            updated_at: new Date().toISOString(),
          })
          .eq('id', 'default')
      }
    } catch {
      // Non-blocking fallback — site_settings sync is best-effort
    }

    return NextResponse.json({
      success: true,
      message: 'Settings saved to Supabase. Key is active across all sessions.',
      data: {
        ai_provider: updated.ai_provider,
        ai_model: updated.ai_model,
        // Write-only: no key echoed back
        has_api_key: Boolean(updated.ai_api_key && updated.ai_api_key.trim().length > 0),
        has_telegram_token: Boolean(updated.telegram_bot_token && updated.telegram_bot_token.trim().length > 0),
        telegram_chat_id: updated.telegram_chat_id,
        auto_delete_enabled: updated.auto_delete_enabled,
        auto_delete_days: updated.auto_delete_days,
        last_updated: updated.last_updated,
      },
    })
  } catch (err: any) {
    console.error('[POST /api/settings/ai] Error:', err)
    return NextResponse.json({ success: false, error: err.message }, { status: 500 })
  }
}
