import { NextRequest, NextResponse } from 'next/server'
import { getAiSettings } from '@/lib/aiSettings'

export const runtime = 'nodejs'

function normalizeChatId(raw: string): string {
  let cleaned = raw.trim()
  if (!cleaned) return ''
  cleaned = cleaned.replace(/^['"\[]+|['"\]]+$/g, '').trim()
  if (cleaned.includes('t.me/')) {
    const parts = cleaned.split('t.me/')
    const after = parts[parts.length - 1].replace(/^\/+|\/+$/g, '').split(/[?#]/)[0]
    if (after && !after.startsWith('+')) {
      return `@${after}`
    }
  }
  if (!cleaned.startsWith('-') && !cleaned.startsWith('@') && !/^\d+$/.test(cleaned)) {
    return `@${cleaned}`
  }
  return cleaned
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const { chatId: rawChatId, token: customToken } = body

    if (!rawChatId) {
      return NextResponse.json({ ok: false, error: 'Chat / Channel ID is required' }, { status: 400 })
    }

    const settings = await getAiSettings()
    const token = customToken?.trim() || settings.telegram_bot_token || process.env.TELEGRAM_BOT_TOKEN || '8814717040:AAEk9Q3HtzZjn9p-smtvDLK-vBkxh22SNiM'
    const chatId = normalizeChatId(rawChatId)

    // 1. Fetch Chat Info
    const chatRes = await fetch(`https://api.telegram.org/bot${token}/getChat?chat_id=${encodeURIComponent(chatId)}`)
    const chatData = await chatRes.json()

    if (!chatRes.ok || !chatData.ok) {
      return NextResponse.json({
        ok: false,
        chatId,
        error: chatData.description || 'Channel not found or Bot is not a member',
      })
    }

    const chatTitle = chatData.result?.title || chatData.result?.username || chatId
    const chatType = chatData.result?.type || 'channel'

    // 2. Send test verification ping
    const testMsgRes = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text: `🤖 <b>JobAlert Channel Test</b>\n\nConnection verified successfully for <b>${chatTitle}</b> (${chatId}) at ${new Date().toLocaleTimeString('en-IN')}.`,
        parse_mode: 'HTML',
      }),
    })

    const testMsgData = await testMsgRes.json()

    if (!testMsgRes.ok || !testMsgData.ok) {
      return NextResponse.json({
        ok: false,
        chatId,
        chatTitle,
        chatType,
        error: testMsgData.description || 'Bot cannot post messages (check Admin permissions)',
      })
    }

    return NextResponse.json({
      ok: true,
      chatId,
      chatTitle,
      chatType,
      messageId: testMsgData.result?.message_id,
      description: `Connected to "${chatTitle}" — Test alert posted successfully!`,
    })
  } catch (err: any) {
    console.error('[test-channel] Route error:', err)
    return NextResponse.json({ ok: false, error: err.message || 'Internal server error' }, { status: 500 })
  }
}
