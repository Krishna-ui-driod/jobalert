import { NextRequest, NextResponse } from 'next/server'
import { getAiSettings } from '@/lib/aiSettings'

export const runtime = 'nodejs'

function normalizeChatId(raw: string): string {
  let cleaned = raw.trim()
  if (!cleaned) return ''
  // Strip wrapping quotes or brackets
  cleaned = cleaned.replace(/^['"\[]+|['"\]]+$/g, '').trim()
  // Handle full Telegram URL e.g. https://t.me/channel_name -> @channel_name
  if (cleaned.includes('t.me/')) {
    const parts = cleaned.split('t.me/')
    const after = parts[parts.length - 1].replace(/^\/+|\/+$/g, '').split(/[?#]/)[0]
    if (after && !after.startsWith('+')) {
      return `@${after}`
    }
  }
  // Handle usernames without @ (if not starting with - or + and not purely numeric)
  if (!cleaned.startsWith('-') && !cleaned.startsWith('@') && !/^\d+$/.test(cleaned)) {
    return `@${cleaned}`
  }
  return cleaned
}

function parseChatIds(raw: string): string[] {
  if (!raw) return []
  // Split on commas, semicolons, newlines, or pipes
  const list = raw
    .split(/[,;\n\r|]+/)
    .map(normalizeChatId)
    .filter(id => id.length > 0)
  // Deduplicate preserving order
  return Array.from(new Set(list))
}

async function getTelegramCredentials() {
  const settings = await getAiSettings()
  const token = settings.telegram_bot_token || process.env.TELEGRAM_BOT_TOKEN || '8814717040:AAEk9Q3HtzZjn9p-smtvDLK-vBkxh22SNiM'
  const rawChatIds = settings.telegram_chat_id || process.env.TELEGRAM_CHANNEL_ID || '-1003858978389'
  const chatIds = parseChatIds(rawChatIds)
  return { token, chatIds }
}

const SITE_DOMAIN = process.env.NEXT_PUBLIC_SITE_URL || 'https://jobalety.me'

function escapeHtml(text: string | null | undefined): string {
  if (!text) return ''
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

function formatDate(isoStr: string | null | undefined): string {
  if (!isoStr) return ''
  try {
    const d = new Date(isoStr)
    if (isNaN(d.getTime())) return isoStr
    return d.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    })
  } catch {
    return isoStr
  }
}

async function sendTelegram(message: string) {
  const { token, chatIds } = await getTelegramCredentials()
  if (!token || chatIds.length === 0) {
    return { ok: false, error: 'Telegram Bot Token or Channel ID not configured' }
  }

  const apiUrl = `https://api.telegram.org/bot${token}/sendMessage`
  const results: { chatId: string; ok: boolean; status?: number; description?: string }[] = []

  for (const chatId of chatIds) {
    try {
      const res = await fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: chatId,
          text: message,
          parse_mode: 'HTML',
          disable_web_page_preview: false,
        }),
      })
      const data = await res.json()
      const isSuccess = Boolean(res.ok && data.ok)
      results.push({
        chatId,
        ok: isSuccess,
        status: res.status,
        description: data.description || (isSuccess ? 'Delivered' : 'Failed'),
      })
      if (!isSuccess) {
        console.warn(`[Telegram] Failed for chat ${chatId}:`, data)
      }
    } catch (err: any) {
      console.error(`[Telegram] Network error for chat ${chatId}:`, err)
      results.push({ chatId, ok: false, description: err.message || 'Network error' })
    }
  }

  const allOk = results.length > 0 && results.every(r => r.ok)
  const anyOk = results.some(r => r.ok)
  return {
    ok: anyOk,
    allOk,
    sent: results.filter(r => r.ok).length,
    total: results.length,
    results,
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const { contentType, exam, notification } = body

    if (!contentType && !exam && !notification) {
      return NextResponse.json({ error: 'Missing broadcast data' }, { status: 400 })
    }

    // ── CASE 1: Exam Broadcast ──────────────────────────────────────────────
    if (contentType === 'new_exam' || exam) {
      const e = exam || body
      if (e.status === 'pending_review') {
        return NextResponse.json({ message: 'Skipped: status is pending_review' })
      }

      const title = escapeHtml(e.title)
      const appStart = formatDate(e.application_start)
      const appEnd = formatDate(e.application_end)
      const examDate = formatDate(e.exam_date)
      const examUrl = `${SITE_DOMAIN}/exam/${e.slug}`

      // Date line
      let dateLine = ''
      if (appStart && appEnd) {
        dateLine = `📅 आवेदन की तिथि: ${appStart} से ${appEnd}\n`
      } else if (appEnd) {
        dateLine = `📅 आवेदन की अंतिम तिथि: ${appEnd}\n`
      } else if (appStart) {
        dateLine = `📅 आवेदन शुरू: ${appStart}\n`
      }

      let examDateLine = ''
      if (examDate) {
        examDateLine = `🎯 परीक्षा तिथि: ${examDate}\n`
      }

      const message =
        `🚨 नई सरकारी भर्ती नोटिफिकेशन 🚨\n\n` +
        `📌 पद का नाम: ${title}\n` +
        `${dateLine}` +
        `${examDateLine}` +
        `\n👇 पूरी जानकारी देखें और ऑनलाइन आवेदन करें:\n` +
        `${examUrl}\n\n` +
        `━━━━━━━━━━━━━━━━━━━\n` +
        `📢 दोस्तों के साथ शेयर करें और रोजाना Sarkari Job Alerts पाएं!\n` +
        `#सरकारी_नौकरी #SarkariNaukri #GovtJobs #JobAlert`

      const tgRes = await sendTelegram(message)
      console.log('[Telegram Broadcast] Exam broadcast result:', tgRes)
      return NextResponse.json(tgRes)
    }

    // ── CASE 2: Notification Broadcast (Result, Admit Card, Answer Key, Syllabus)
    const n = notification || body
    const notifType = n.type || contentType || 'result'
    const title = escapeHtml(n.title)
    const linkedExamTitle = escapeHtml(n.linked_exam_title || n.exams?.title || '')
    const linkedExamSlug = n.linked_exam_slug || n.exams?.slug || ''
    const releaseDate = formatDate(n.release_date || n.published_at || new Date().toISOString())
    const deadlineDate = formatDate(n.deadline_date)
    const actionLink = n.action_link || n.link_url || ''

    // Block direct PDF / file download links
    const isPdfOrFileLink = (url: string) => {
      if (!url) return false
      const lower = url.toLowerCase().split('?')[0]
      return (
        lower.endsWith('.pdf') ||
        lower.endsWith('.zip') ||
        lower.endsWith('.rar') ||
        lower.endsWith('.doc') ||
        lower.endsWith('.docx') ||
        lower.endsWith('.xls') ||
        lower.endsWith('.xlsx') ||
        lower.includes('/pdf/') ||
        (lower.includes('download') && lower.includes('pdf'))
      )
    }
    const safeActionLink = isPdfOrFileLink(actionLink) ? '' : actionLink

    // Header & hashtags per type
    let header = '📢 महत्वपूर्ण सरकारी अपडेट'
    let hashtags = '#SarkariNaukri #GovtJobs #JobAlert'

    if (notifType === 'result') {
      header = '🎉 रिजल्ट / परिणाम जारी'
      hashtags = '#Result #SarkariResult #GovtJobs #JobAlert'
    } else if (notifType === 'admit_card') {
      header = '🎟️ एडमिट कार्ड जारी'
      hashtags = '#AdmitCard #HallTicket #SarkariNaukri #JobAlert'
    } else if (notifType === 'answer_key') {
      header = '🔑 उत्तर कुंजी (Answer Key) जारी'
      hashtags = '#AnswerKey #SarkariResult #GovtJobs #JobAlert'
    } else if (notifType === 'syllabus') {
      header = '📚 नया सिलेबस जारी'
      hashtags = '#Syllabus #ExamPattern #SarkariNaukri #JobAlert'
    }

    // Exam reference line
    let examLine = ''
    if (linkedExamTitle) {
      examLine = `🏛️ परीक्षा: ${linkedExamTitle}\n`
    }

    // Date lines
    let dateLine = ''
    if (releaseDate) {
      dateLine = `📅 जारी होने की तिथि: ${releaseDate}\n`
    }
    let deadlineLine = ''
    if (deadlineDate) {
      if (notifType === 'admit_card') {
        deadlineLine = `🗓️ परीक्षा तिथि: ${deadlineDate}\n`
      } else if (notifType === 'answer_key') {
        deadlineLine = `⚠️ आपत्ति की अंतिम तिथि: ${deadlineDate}\n`
      } else {
        deadlineLine = `📅 अंतिम तिथि: ${deadlineDate}\n`
      }
    }

    const portalUrl = linkedExamSlug
      ? `${SITE_DOMAIN}/exam/${linkedExamSlug}`
      : `${SITE_DOMAIN}/results`

    const message =
      `🚨 ${header} 🚨\n\n` +
      `📌 पद का नाम: ${title}\n` +
      `${examLine}` +
      `${dateLine}` +
      `${deadlineLine}` +
      `\n👇 पूरी जानकारी देखें और ऑनलाइन आवेदन करें:\n` +
      `${portalUrl}\n\n` +
      `━━━━━━━━━━━━━━━━━━━\n` +
      `📢 दोस्तों के साथ शेयर करें और रोजाना Sarkari Job Alerts पाएं!\n` +
      `${hashtags}`

    const tgRes = await sendTelegram(message)
    console.log('[Telegram Broadcast] Notification broadcast result:', tgRes)
    return NextResponse.json(tgRes)
  } catch (err: any) {
    console.error('[Telegram Broadcast] Route error:', err)
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
