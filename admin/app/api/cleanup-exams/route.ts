import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { getAiSettings, saveAiSettings } from '@/lib/aiSettings'

export const runtime = 'nodejs'

function getAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!
  return createClient(url, serviceKey)
}

// GET = dry-run preview
export async function GET() {
  try {
    const settings = await getAiSettings()
    const days = settings.auto_delete_days ?? 70
    const enabled = settings.auto_delete_enabled ?? false

    const supabase = getAdminClient()
    const now = new Date()
    const cutoff = new Date(now.getTime() - days * 24 * 60 * 60 * 1000).toISOString()

    const { data: exams, error } = await supabase
      .from('exams')
      .select('id, title, slug, created_at, application_end, auto_delete_at')
      .order('created_at', { ascending: false })

    if (error) throw error

    const toDelete: { id: string; title: string; reason: string }[] = []

    for (const exam of exams ?? []) {
      if (exam.auto_delete_at) {
        if (new Date(exam.auto_delete_at) <= now) {
          toDelete.push({ id: exam.id, title: exam.title, reason: `auto_delete_at (${exam.auto_delete_at}) has passed` })
          continue
        }
      }
      if (!exam.application_end && new Date(exam.created_at) <= new Date(cutoff)) {
        toDelete.push({ id: exam.id, title: exam.title, reason: `No end date + older than ${days} days (created: ${exam.created_at.split('T')[0]})` })
      }
    }

    return NextResponse.json({ enabled, days, total_exams: (exams ?? []).length, would_delete: toDelete.length, preview: toDelete })
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}

// POST = disabled (manual deletion only)
export async function POST() {
  return NextResponse.json(
    { ok: false, deleted: 0, message: 'Auto-delete is disabled. Please use the Deletion section in the Admin Dashboard to delete posts manually.' },
    { status: 410 }
  )
}

// PATCH = update settings
export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json()
    const { auto_delete_enabled, auto_delete_days } = body
    const updated: Record<string, any> = {}
    if (typeof auto_delete_enabled === 'boolean') updated.auto_delete_enabled = auto_delete_enabled
    if (typeof auto_delete_days === 'number' && auto_delete_days >= 1) updated.auto_delete_days = auto_delete_days
    const saved = await saveAiSettings(updated)
    return NextResponse.json({ ok: true, settings: { auto_delete_enabled: saved.auto_delete_enabled, auto_delete_days: saved.auto_delete_days } })
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
