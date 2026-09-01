'use client'
import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Exam, Notification, NotificationType } from '@/lib/types'
import Button from '@/components/ui/Button'
import { Send, Search } from 'lucide-react'
import PdfAiExtractor, { ExtractedPdfData } from '@/components/exams/PdfAiExtractor'

const NOTIFICATION_TYPES: { value: NotificationType; label: string }[] = [
  { value: 'new_job',    label: 'New Job / Recruitment' },
  { value: 'result',     label: 'Result' },
  { value: 'admit_card', label: 'Admit Card' },
  { value: 'answer_key', label: 'Answer Key' },
  { value: 'syllabus',   label: 'Syllabus' },
]

interface NotificationFormProps {
  notification?: Notification | null
  onSuccess: () => void
  onCancel?: () => void
}

export default function NotificationForm({ notification, onSuccess, onCancel }: NotificationFormProps) {
  const supabase = createClient()
  const [exams, setExams] = useState<Pick<Exam, 'id' | 'title'>[]>([])
  const [examSearch, setExamSearch] = useState('')
  const [showDropdown, setShowDropdown] = useState(false)
  const [selectedExam, setSelectedExam] = useState<Pick<Exam, 'id' | 'title'> | null>(
    notification?.exam_id ? { id: notification.exam_id, title: (notification as any).exams?.title ?? 'Linked Exam' } : null
  )
  const [type, setType] = useState<NotificationType>(notification?.type ?? 'new_job')
  const [title, setTitle] = useState(notification?.title ?? '')
  const [releaseDate, setReleaseDate] = useState(notification?.release_date ?? '')
  const [actionLink, setActionLink] = useState(notification?.action_link ?? notification?.link_url ?? '')
  const [deadlineDate, setDeadlineDate] = useState(notification?.deadline_date ?? '')
  const [additionalDetails, setAdditionalDetails] = useState(notification?.additional_details ?? notification?.description ?? '')
  const [pdfFile, setPdfFile] = useState<File | null>(null)
  const [currentPdfUrl, setCurrentPdfUrl] = useState<string | null>(notification?.pdf_url ?? null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)

  useEffect(() => {
    supabase
      .from('exams')
      .select('id, title')
      .order('title')
      .then(({ data }) => setExams(data ?? []))
  }, [])

  const filteredExams = exams.filter(e =>
    e.title.toLowerCase().includes(examSearch.toLowerCase())
  )

  const handleAiExtract = (extracted: ExtractedPdfData, file: File | null) => {
    if (file) setPdfFile(file)
    if (extracted.title) setTitle(extracted.title)
    if (extracted.direct_link || extracted.official_link) {
      setActionLink(extracted.direct_link || extracted.official_link || '')
    }

    if (extracted.application_start) {
      setReleaseDate(extracted.application_start.substring(0, 10))
    }

    if (extracted.exam_date) {
      setDeadlineDate(extracted.exam_date.substring(0, 10))
    } else if (extracted.application_end) {
      setDeadlineDate(extracted.application_end.substring(0, 10))
    }

    // Auto-detect notification type if current type is default
    if (type === 'new_job') {
      const lower = (extracted.title || '').toLowerCase()
      if (lower.includes('result') || lower.includes('merit list') || lower.includes('cut off') || lower.includes('cut-off')) {
        setType('result')
      } else if (lower.includes('admit card') || lower.includes('hall ticket') || lower.includes('call letter')) {
        setType('admit_card')
      } else if (lower.includes('answer key') || lower.includes('response sheet') || lower.includes('objection')) {
        setType('answer_key')
      } else if (lower.includes('syllabus') || lower.includes('exam pattern')) {
        setType('syllabus')
      }
    }

    // Auto format description markdown
    let formattedDesc = ''
    const d = extracted.details || {}
    if (d.overview) formattedDesc += `## Overview\n${d.overview}\n\n`
    if (d.important_dates_note) formattedDesc += `## Important Dates & Timelines\n${d.important_dates_note}\n\n`
    if (d.cutoff_details) formattedDesc += `## Category-Wise Cut-Off Marks\n${d.cutoff_details}\n\n`
    if (d.exam_pattern) formattedDesc += `## Exam Pattern & Scheme\n${d.exam_pattern}\n\n`
    if (d.instructions) formattedDesc += `## Instructions for Candidates\n${d.instructions}\n\n`
    if (d.application_fee) formattedDesc += `## Fee Details\n${d.application_fee}\n\n`
    if (d.selection_process) formattedDesc += `## Selection Process & Guidelines\n${d.selection_process}\n\n`
    if (d.eligibility) formattedDesc += `## Eligibility & Syllabus\n${d.eligibility}\n\n`

    if (formattedDesc.trim()) {
      setAdditionalDetails(formattedDesc.trim())
    }

    // Auto match linked exam if not selected yet
    if (!selectedExam && (extracted.linked_exam_hint || extracted.title)) {
      const hint = (extracted.linked_exam_hint || extracted.title || '').toLowerCase()
      const words = hint.replace(/[^\w\s]/g, ' ').split(/\s+/).filter(w => w.length > 2)
      const matched = exams.find(ex => {
        const exTitle = ex.title.toLowerCase()
        return words.some(w => exTitle.includes(w))
      })
      if (matched) setSelectedExam(matched)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)
    setSuccess(false)

    try {
      // We do not host copyrighted PDFs on Supabase Storage; we link directly to official sources
      const pdf_url: string | null = currentPdfUrl

      const showDeadline = type === 'admit_card' || type === 'answer_key'

      const notifPayload: Record<string, any> = {
        exam_id: selectedExam?.id ?? null,
        type,
        title,
        pdf_url,
        link_url: actionLink.trim() || null,
        action_link: actionLink.trim() || null,
        description: additionalDetails.trim() || null,
        additional_details: additionalDetails.trim() || null,
        release_date: releaseDate ? releaseDate : null,
        deadline_date: (showDeadline && deadlineDate) ? deadlineDate : null,
      }

      if (notification?.id) {
        let updateRes = await supabase
          .from('notifications')
          .update(notifPayload)
          .eq('id', notification.id)

        if (updateRes.error && (updateRes.error.message?.includes('release_date') || updateRes.error.message?.includes('action_link') || updateRes.error.code === '42703')) {
          delete notifPayload.release_date
          delete notifPayload.action_link
          delete notifPayload.deadline_date
          delete notifPayload.additional_details
          updateRes = await supabase.from('notifications').update(notifPayload).eq('id', notification.id)
        }
        if (updateRes.error) throw updateRes.error
      } else {
        let insertRes = await supabase.from('notifications').insert({
          ...notifPayload,
          published_at: new Date().toISOString(),
        })

        if (insertRes.error && (insertRes.error.message?.includes('release_date') || insertRes.error.message?.includes('action_link') || insertRes.error.code === '42703')) {
          delete notifPayload.release_date
          delete notifPayload.action_link
          delete notifPayload.deadline_date
          delete notifPayload.additional_details
          insertRes = await supabase.from('notifications').insert({
            ...notifPayload,
            published_at: new Date().toISOString(),
          })
        }
        if (insertRes.error) throw insertRes.error

        // Non-blocking broadcast to Telegram Channel
        fetch('/api/telegram-broadcast', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contentType: type,
            notification: {
              ...notifPayload,
              linked_exam_title: selectedExam?.title || '',
            },
          }),
        }).catch((err) => console.warn('[Telegram Broadcast] Background trigger error:', err))
      }

      setSuccess(true)
      setTimeout(() => setSuccess(false), 3000)
      onSuccess()
    } catch (err: any) {
      setError(err.message ?? 'Failed to save notification')
    } finally {
      setLoading(false)
    }
  }

  const inputCls = 'w-full border border-gray-200 rounded-lg px-3 py-2 text-sm text-[#0F1C30] outline-none focus:border-[#1A3C6E] focus:ring-2 focus:ring-[#1A3C6E]/10 transition-all'

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 text-xs px-3 py-2.5 rounded-lg">{error}</div>
      )}
      {success && (
        <div className="bg-green-50 border border-green-200 text-green-700 text-xs px-3 py-2.5 rounded-lg flex items-center gap-2">
          ✓ Notification posted successfully!
        </div>
      )}

      {/* AI Notice Extractor */}
      <PdfAiExtractor
        onExtract={handleAiExtract}
        disabled={loading}
        contentType={type}
      />

      {/* Exam search */}
      <div>
        <label className="block text-xs font-bold text-[#0F1C30] uppercase tracking-wider mb-1.5">
          Linked Exam <span className="text-gray-400 font-normal normal-case">(optional)</span>
        </label>
        <div className="relative">
          {selectedExam ? (
            <div className="flex items-center gap-2 border border-[#1A3C6E] bg-[#EEF2F8] rounded-lg px-3 py-2">
              <span className="text-sm text-[#0F1C30] font-medium flex-1 truncate">{selectedExam.title}</span>
              <button
                type="button"
                onClick={() => { setSelectedExam(null); setExamSearch('') }}
                className="text-gray-400 hover:text-red-500 text-xs font-bold"
              >✕</button>
            </div>
          ) : (
            <div className="relative">
              <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                value={examSearch}
                onChange={e => { setExamSearch(e.target.value); setShowDropdown(true) }}
                onFocus={() => setShowDropdown(true)}
                onBlur={() => setTimeout(() => setShowDropdown(false), 150)}
                placeholder="Search exam…"
                className={`${inputCls} pl-9`}
              />
              {showDropdown && filteredExams.length > 0 && (
                <div className="absolute z-10 left-0 right-0 mt-1 bg-white border border-gray-200 rounded-lg shadow-lg max-h-48 overflow-y-auto">
                  {filteredExams.slice(0, 20).map(e => (
                    <button
                      key={e.id}
                      type="button"
                      onClick={() => { setSelectedExam(e); setExamSearch(''); setShowDropdown(false) }}
                      onPointerDown={(evt) => { evt.preventDefault(); setSelectedExam(e); setExamSearch(''); setShowDropdown(false) }}
                      className="w-full text-left px-4 py-2.5 text-sm text-[#0F1C30] hover:bg-[#EEF2F8] transition-colors border-b border-gray-50 last:border-0"
                    >
                      {e.title}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Type */}
      <div>
        <label className="block text-xs font-bold text-[#0F1C30] uppercase tracking-wider mb-1.5">
          Notification Type <span className="text-red-500">*</span>
        </label>
        <select
          value={type}
          onChange={e => setType(e.target.value as NotificationType)}
          className={inputCls}
          required
        >
          {NOTIFICATION_TYPES.map(t => (
            <option key={t.value} value={t.value}>{t.label}</option>
          ))}
        </select>
      </div>

      {/* Title */}
      <div>
        <label className="block text-xs font-bold text-[#0F1C30] uppercase tracking-wider mb-1.5">
          Title <span className="text-red-500">*</span>
        </label>
        <input
          value={title}
          onChange={e => setTitle(e.target.value)}
          required
          placeholder="e.g. SSC CGL 2025 Tier-1 Result Declared"
          className={inputCls}
        />
      </div>

      {/* Release Date */}
      <div>
        <label className="block text-xs font-bold text-[#0F1C30] uppercase tracking-wider mb-1.5">
          {type === 'result' ? 'Result Declared Date' :
           type === 'admit_card' ? 'Admit Card Release Date' :
           type === 'answer_key' ? 'Answer Key Release Date' :
           type === 'syllabus' ? 'Syllabus Published Date' : 'Release Date'} <span className="text-gray-400 font-normal normal-case">(optional)</span>
        </label>
        <input
          type="date"
          value={releaseDate}
          onChange={e => setReleaseDate(e.target.value)}
          className={inputCls}
        />
      </div>

      {/* Action Link / Official Govt Source Link */}
      <div>
        <label className="block text-xs font-bold text-[#0F1C30] uppercase tracking-wider mb-1.5">
          {type === 'result' ? 'Official Link (Result / Scorecard Source)' :
           type === 'admit_card' ? 'Official Link (Admit Card / Hall Ticket Source)' :
           type === 'answer_key' ? 'Official Link (Answer Key & Response Source)' :
           type === 'syllabus' ? 'Official Link (Syllabus & Pattern Source)' : 'Official Link (Govt Source URL)'} <span className="text-gray-400 font-normal normal-case">(optional)</span>
        </label>
        <input
          type="url"
          value={actionLink}
          onChange={e => setActionLink(e.target.value)}
          placeholder="https://ssc.gov.in/result (paste official government URL or official PDF source)"
          className={inputCls}
        />
        <p className="text-xs text-[#5B6880] mt-1">Direct URL to official government portal or official PDF notice. Candidates link straight to official sources.</p>
      </div>

      {/* Deadline Date (conditionally shown) */}
      {(type === 'admit_card' || type === 'answer_key') && (
        <div>
          <label className="block text-xs font-bold text-[#0F1C30] uppercase tracking-wider mb-1.5">
            {type === 'admit_card' ? 'Exam Date' : 'Objection Window Closes'} <span className="text-gray-400 font-normal normal-case">(optional)</span>
          </label>
          <input
            type="date"
            value={deadlineDate}
            onChange={e => setDeadlineDate(e.target.value)}
            className={inputCls}
          />
          <p className="text-xs text-[#5B6880] mt-1">
            {type === 'admit_card' ? 'Helps users know when the examination will take place' : 'Last date/time to submit challenges or objections'}
          </p>
        </div>
      )}

      {/* Additional Details */}
      <div>
        <label className="block text-xs font-bold text-[#0F1C30] uppercase tracking-wider mb-1.5">
          Additional Details (optional) <span className="text-gray-400 font-normal normal-case">(Markdown supported)</span>
        </label>
        <textarea
          value={additionalDetails}
          onChange={e => setAdditionalDetails(e.target.value)}
          placeholder={
            type === 'result' ? 'e.g. Cutoff marks by category, document verification schedule, merit list notes...' :
            type === 'admit_card' ? 'e.g. Exam shifts & timings, mandatory photo ID to bring, reporting rules...' :
            type === 'answer_key' ? 'e.g. Objection fee per question, step-by-step challenge instructions...' :
            type === 'syllabus' ? 'e.g. Exam pattern (Tier 1 / Tier 2), subject marks breakdown, duration...' :
            'e.g. cutoff marks, exam center instructions, objection fee, or any other relevant info'
          }
          className={`${inputCls} min-h-28 resize-y`}
        />
      </div>

      {/* Legacy Hosted PDF Notice if present */}
      {currentPdfUrl && (
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-xs text-amber-800 flex items-start gap-2">
          <span className="font-bold flex-shrink-0">⚠️ Storage PDF:</span>
          <div className="flex-1">
            <p className="font-semibold">This entry has a legacy PDF on Supabase storage.</p>
            <p className="text-amber-700 mt-0.5 break-all">Provide the official government URL in the "Official Link" field above to replace hosted PDFs for legal compliance.</p>
          </div>
        </div>
      )}

      <div className="flex justify-end gap-3 pt-2">
        {onCancel && (
          <Button type="button" variant="secondary" onClick={onCancel}>
            Cancel
          </Button>
        )}
        <Button type="submit" disabled={loading} className="justify-center">
          <Send size={15} />
          {loading ? 'Saving…' : notification?.id ? 'Update Notification' : 'Post Notification'}
        </Button>
      </div>
    </form>
  )
}
