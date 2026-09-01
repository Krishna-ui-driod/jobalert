'use client'
import { useEffect, useState, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Category, State, ExamStatus, JobTag } from '@/lib/types'
import Button from '@/components/ui/Button'
import Modal from '@/components/ui/Modal'
import { Search, Send, FileText, Bell, X, Plus, Trash2, Link, AlertTriangle } from 'lucide-react'
import { detectMalformedTable, calculateAutoDeleteDate, computeExamStatus, ensureValidMarkdownTable } from '@/lib/utils'
import { formatToIsoDate } from '@/lib/formatters'
import PdfAiExtractor, { ExtractedPdfData } from '@/components/exams/PdfAiExtractor'

// ── Constants ─────────────────────────────────────────────────────────────────

type ContentType =
  | 'new_exam'
  | 'admit_card'
  | 'result'
  | 'answer_key'
  | 'syllabus'

interface ContentOption {
  value: ContentType
  label: string
  description: string
  icon: typeof FileText
  dbType?: string // maps to notification_type enum
}

const CONTENT_OPTIONS: ContentOption[] = [
  { value: 'new_exam',    label: 'New Exam / Recruitment', description: 'Add a new exam listing',                   icon: FileText },
  { value: 'result',      label: 'Result',                 description: 'Result declared / scorecards available',   icon: Bell, dbType: 'result' },
  { value: 'admit_card',  label: 'Admit Card',             description: 'Admit card available for download',        icon: Bell, dbType: 'admit_card' },
  { value: 'answer_key',  label: 'Answer Key',             description: 'Answer key released',                      icon: Bell, dbType: 'answer_key' },
  { value: 'syllabus',    label: 'Syllabus',               description: 'Syllabus & exam pattern published',        icon: Bell, dbType: 'syllabus' },
]

const STATUSES: ExamStatus[] = ['upcoming', 'active', 'closed', 'result_declared']

// ── Field wrapper — defined outside to avoid remount ──────────────────────────

function Field({ label, required, hint, children }: {
  label: string; required?: boolean; hint?: string; children: React.ReactNode
}) {
  return (
    <div>
      <label className="block text-xs font-bold text-[#0F1C30] uppercase tracking-wider mb-1.5">
        {label}{required && <span className="text-red-500 ml-0.5">*</span>}
      </label>
      {children}
      {hint && <p className="text-xs text-[#5B6880] mt-1">{hint}</p>}
    </div>
  )
}

const INPUT_CLS = "w-full border border-gray-200 rounded-lg px-3 py-2 text-sm text-[#0F1C30] outline-none focus:border-[#1A3C6E] focus:ring-2 focus:ring-[#1A3C6E]/10 transition-all"

function slugify(s: string) {
  return s.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
}

function getReleaseDateLabel(type: ContentType | null) {
  switch (type) {
    case 'result':
      return 'Result Declared Date'
    case 'admit_card':
      return 'Admit Card Release Date'
    case 'answer_key':
      return 'Answer Key Release Date'
    case 'syllabus':
      return 'Syllabus Published Date'
    default:
      return 'Release Date'
  }
}

function getActionLinkLabel(type: ContentType | null) {
  switch (type) {
    case 'result':
      return 'Official Link (Result / Scorecard Source)'
    case 'admit_card':
      return 'Official Link (Admit Card / Hall Ticket Source)'
    case 'answer_key':
      return 'Official Link (Answer Key & Response Source)'
    case 'syllabus':
      return 'Official Link (Syllabus & Pattern Source)'
    default:
      return 'Official Link (Govt Source URL / Official PDF)'
  }
}

function getActionLinkHint(type: ContentType | null) {
  return 'Direct URL to official government portal or official PDF on govt servers. Users will link directly to official source.'
}

function shouldShowDeadline(type: ContentType | null) {
  return type === 'admit_card' || type === 'answer_key'
}

function getDeadlineLabel(type: ContentType | null) {
  if (type === 'admit_card') return 'Exam Date'
  if (type === 'answer_key') return 'Objection Window Closes'
  return 'Deadline Date'
}

function getDeadlineHint(type: ContentType | null) {
  if (type === 'admit_card') return 'Optional — helps users know when the exam takes place'
  if (type === 'answer_key') return 'Optional — last date/time to submit challenges or objections'
  return 'Optional'
}

function getAdditionalDetailsPlaceholder(type: ContentType | null) {
  switch (type) {
    case 'result':
      return 'e.g. cutoff marks by category (UR/OBC/SC/ST), merit list instructions, document verification schedule...'
    case 'admit_card':
      return 'e.g. exam center shift timings, mandatory ID documents to bring, reporting rules...'
    case 'answer_key':
      return 'e.g. objection fee per question, step-by-step challenge instructions...'
    case 'syllabus':
      return 'e.g. tier/stage-wise exam pattern, subject topics breakdown, marking scheme...'
    default:
      return 'e.g. cutoff marks, exam center instructions, objection fee, or any other relevant info not covered above'
  }
}

// ── Main component ────────────────────────────────────────────────────────────

interface AddContentModalProps {
  open: boolean
  onClose: () => void
  onSuccess: () => void
}

export default function AddContentModal({ open, onClose, onSuccess }: AddContentModalProps) {
  const supabase = createClient()

  // ── Content type selection ──
  const [contentType, setContentType] = useState<ContentType | null>(null)

  // ── Shared state ──
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)

  // ── Exam form state ──
  const [categories, setCategories] = useState<Category[]>([])
  const [states, setStates] = useState<State[]>([])
  const [selectedStates, setSelectedStates] = useState<string[]>([])
  
  // On-the-fly tags state for this post
  const [postTags, setPostTags] = useState<{ name: string; color: string }[]>([])
  const [tagInput, setTagInput] = useState('')

  const [examForm, setExamForm] = useState({
    title: '',
    slug: '',
    category_id: '',
    description: '',
    application_start: '',
    application_end: '',
    auto_delete_at: '',
    exam_date: '',
    status: 'upcoming' as ExamStatus,
    is_all_india: false,
  })

  // Links state: array of {label, url} rows
  const [examLinks, setExamLinks] = useState<{ label: string; url: string }[]>([])

  const addLink = (label: string = '') => setExamLinks(prev => [...prev, { label, url: '' }])
  const removeLink = (i: number) => setExamLinks(prev => prev.filter((_, idx) => idx !== i))
  const updateLink = (i: number, field: 'label' | 'url', val: string) =>
    setExamLinks(prev => prev.map((l, idx) => idx === i ? { ...l, [field]: val } : l))

  const [notAnnouncedAppEnd, setNotAnnouncedAppEnd] = useState(false)

  const STATUS_TAG_PRESETS = [
    { name: 'Result Out',             slug: 'result-out',           color: '#059669' },
    { name: 'Admit Card Released',    slug: 'admit-card-released',  color: '#2563EB' },
    { name: 'Answer Key Released',    slug: 'answer-key-released',  color: '#7C3AED' },
    { name: 'Syllabus Available',     slug: 'syllabus-available',   color: '#0891B2' },
    { name: 'New Job',               slug: 'new-job',              color: '#FF7A00' },
  ]

  const COLOR_PRESETS = ['#1A3C6E', '#FF7A00', '#059669', '#7C3AED', '#DC2626', '#DB2777', '#0284C7', '#D97706']

  const handleToggleStatusTag = (preset: { name: string; slug: string; color: string }) => {
    setPostTags(prev => {
      const exists = prev.some(t => t.name.toLowerCase() === preset.name.toLowerCase())
      if (exists) {
        return prev.filter(t => t.name.toLowerCase() !== preset.name.toLowerCase())
      } else {
        return [...prev, { name: preset.name, color: preset.color }]
      }
    })
  }

  const handleAddPostTag = () => {
    const trimmed = tagInput.trim()
    if (!trimmed) return
    if (postTags.some(t => t.name.toLowerCase() === trimmed.toLowerCase())) {
      setTagInput('')
      return
    }
    const color = COLOR_PRESETS[postTags.length % COLOR_PRESETS.length]
    setPostTags(prev => [...prev, { name: trimmed, color }])
    setTagInput('')
  }

  const handleRemovePostTag = (index: number) => {
    setPostTags(prev => prev.filter((_, i) => i !== index))
  }

  // ── Notification form state ──
  const [allExams, setAllExams] = useState<{ id: string; title: string }[]>([])
  const [examSearch, setExamSearch] = useState('')
  const [showExamDropdown, setShowExamDropdown] = useState(false)
  const [selectedExam, setSelectedExam] = useState<{ id: string; title: string } | null>(null)
  const [notifTitle, setNotifTitle] = useState('')
  const [notifReleaseDate, setNotifReleaseDate] = useState('')
  const [notifActionLink, setNotifActionLink] = useState('')
  const [notifDeadlineDate, setNotifDeadlineDate] = useState('')
  const [notifAdditionalDetails, setNotifAdditionalDetails] = useState('')
  const [pdfFile, setPdfFile] = useState<File | null>(null)

  // ── Load reference data on mount ──
  useEffect(() => {
    if (!open) return
    supabase.from('categories').select('*').order('name').then(({ data }) => setCategories(data ?? []))
    supabase.from('states').select('*').order('name').then(({ data }) => setStates(data ?? []))
    supabase.from('exams').select('id, title').order('title').then(({ data }) => setAllExams(data ?? []))
  }, [open])

  // ── Reset everything when modal closes ──
  const resetAll = useCallback(() => {
    setContentType(null)
    setError(null)
    setSuccess(false)
    setLoading(false)
    setSelectedStates([])
    setPostTags([])
    setTagInput('')
    setExamForm({
      title: '', slug: '', category_id: '', description: '',
      application_start: '', application_end: '', auto_delete_at: '',
      exam_date: '', status: 'upcoming', is_all_india: false,
    })
    setExamLinks([])
    setSelectedExam(null)
    setExamSearch('')
    setNotifTitle('')
    setNotifReleaseDate('')
    setNotifActionLink('')
    setNotifDeadlineDate('')
    setNotifAdditionalDetails('')
    setPdfFile(null)
    setShowExamDropdown(false)
  }, [])

  const handleClose = () => {
    resetAll()
    onClose()
  }

  // ── Exam form helpers ──
  const setExamField = (field: string, value: any) =>
    setExamForm(f => {
      const updated = { ...f, [field]: value }
      if (field === 'application_end' && typeof value === 'string') {
        const computedDeleteDate = calculateAutoDeleteDate(value, 10)
        if (computedDeleteDate) {
          updated.auto_delete_at = computedDeleteDate
        }
        updated.status = computeExamStatus(updated.application_start, value, updated.status)
      }
      if (field === 'application_start' && typeof value === 'string') {
        updated.status = computeExamStatus(value, updated.application_end, updated.status)
      }
      return updated
    })

  const handleExamTitleChange = (v: string) =>
    setExamForm(f => ({ ...f, title: v, slug: slugify(v) }))

  const handleAiExtract = (extracted: ExtractedPdfData, file: File | null) => {
    if (file) setPdfFile(file)

    const details = extracted.details || {}
    let formattedDescription = ''

    if (details.overview) {
      formattedDescription += `## Overview\n${details.overview}\n\n`
    }

    const keyHighlights: string[] = []
    if (extracted.department) keyHighlights.push(`**Department / Conducting Body:** ${extracted.department}`)
    if (extracted.qualification) keyHighlights.push(`**Educational Qualification:** ${extracted.qualification}`)
    if (extracted.age_limit) keyHighlights.push(`**Age Limit:** ${extracted.age_limit}`)
    if (extracted.total_posts) keyHighlights.push(`**Total Vacancies:** ${extracted.total_posts}`)
    if (extracted.application_start) keyHighlights.push(`**Application Start Date:** ${extracted.application_start}`)
    if (extracted.application_end) keyHighlights.push(`**Application End Date:** ${extracted.application_end}`)
    if (extracted.exam_date) keyHighlights.push(`**Exam Date / Schedule:** ${extracted.exam_date}`)

    if (keyHighlights.length > 0) {
      formattedDescription += `### Key Highlights\n${keyHighlights.join('\n')}\n\n`
    }

    if (details.vacancy_details) {
      formattedDescription += `## Vacancy Details & Post Breakdown\n${ensureValidMarkdownTable(details.vacancy_details)}\n\n`
    }
    if (details.eligibility) {
      formattedDescription += `## Eligibility & Criteria\n${ensureValidMarkdownTable(details.eligibility)}\n\n`
    }
    if (details.selection_process) {
      formattedDescription += `## Selection Process\n${ensureValidMarkdownTable(details.selection_process)}\n\n`
    }
    if (details.application_fee) {
      formattedDescription += `## Application Fee\n${ensureValidMarkdownTable(details.application_fee)}\n\n`
    }
    if (details.stipend_benefits) {
      formattedDescription += `## Pay Scale & Benefits\n${ensureValidMarkdownTable(details.stipend_benefits)}\n\n`
    }
    if (details.how_to_apply) {
      formattedDescription += `## How to Apply\n${details.how_to_apply}\n\n`
    }
    if (details.important_dates_note) {
      formattedDescription += `## Important Dates & Timelines\n${ensureValidMarkdownTable(details.important_dates_note)}\n\n`
    }

    const titleVal = extracted.title || examForm.title
    const appStartVal = formatToIsoDate(extracted.application_start) || examForm.application_start
    const appEndVal = formatToIsoDate(extracted.application_end) || examForm.application_end
    const isAllIndia = extracted.is_all_india ?? examForm.is_all_india

    const autoDeleteVal = calculateAutoDeleteDate(appEndVal, 10) || examForm.auto_delete_at
    const autoStatus = computeExamStatus(appStartVal, appEndVal, null)

    setExamForm(prev => ({
      ...prev,
      title: titleVal,
      slug: slugify(titleVal),
      application_start: appStartVal,
      application_end: appEndVal,
      auto_delete_at: autoDeleteVal,
      status: autoStatus,
      description: formattedDescription.trim() || prev.description,
      is_all_india: isAllIndia,
    }))

    if (extracted.application_end) {
      setNotAnnouncedAppEnd(false)
    }

    if (extracted.official_link || extracted.apply_link || extracted.direct_link) {
      setExamLinks(prev => {
        let updated = [...prev]
        if (extracted.official_link && !updated.some(l => l.url === extracted.official_link)) {
          updated = [{ label: 'Official Website', url: extracted.official_link! }, ...updated]
        }
        if (extracted.apply_link && !updated.some(l => l.url === extracted.apply_link)) {
          updated = [{ label: 'Apply Online Link', url: extracted.apply_link! }, ...updated]
        }
        if (extracted.direct_link && !updated.some(l => l.url === extracted.direct_link)) {
          updated = [{ label: 'Notification / Official PDF', url: extracted.direct_link! }, ...updated]
        }
        return updated
      })
    }

    // Auto-fill suggested tags as tag pills
    if (extracted.suggested_tags && extracted.suggested_tags.length > 0) {
      const existingNames = postTags.map(t => t.name.toLowerCase())
      const newTags = extracted.suggested_tags
        .filter(tag => tag && !existingNames.includes(tag.toLowerCase()))
        .map((tag, i) => ({
          name: tag,
          color: COLOR_PRESETS[(postTags.length + i) % COLOR_PRESETS.length],
        }))
      if (newTags.length > 0) {
        setPostTags(prev => [...prev, ...newTags])
      }
    }

    // Auto-fill applicable states (match by name)
    if (!isAllIndia && extracted.applicable_states && extracted.applicable_states.length > 0) {
      const matchedStateIds = states
        .filter(s => extracted.applicable_states!.some(
          as => s.name.toLowerCase() === as.toLowerCase() || s.code.toLowerCase() === as.toLowerCase()
        ))
        .map(s => s.id)
      if (matchedStateIds.length > 0) {
        setSelectedStates(prev => {
          const combined = new Set([...prev, ...matchedStateIds])
          return Array.from(combined)
        })
      }
    }
  }

  const toggleState = (id: string) =>
    setSelectedStates(prev => prev.includes(id) ? prev.filter(s => s !== id) : [...prev, id])

  // ── Notification helpers ──
  const handleNotifAiExtract = (extracted: ExtractedPdfData, file: File | null) => {
    if (file) setPdfFile(file)
    if (extracted.title) setNotifTitle(extracted.title)
    if (extracted.direct_link || extracted.official_link) {
      setNotifActionLink(extracted.direct_link || extracted.official_link || '')
    }

    if (extracted.application_start) {
      setNotifReleaseDate(formatToIsoDate(extracted.application_start) || '')
    }

    if (extracted.exam_date) {
      setNotifDeadlineDate(formatToIsoDate(extracted.exam_date) || '')
    } else if (extracted.application_end) {
      setNotifDeadlineDate(formatToIsoDate(extracted.application_end) || '')
    }

    // Auto format description markdown
    let formattedDesc = ''
    const d = extracted.details || {}
    if (d.overview) formattedDesc += `## Overview\n${d.overview}\n\n`
    if (d.important_dates_note) formattedDesc += `## Important Dates & Timelines\n${ensureValidMarkdownTable(d.important_dates_note)}\n\n`
    if (d.cutoff_details) formattedDesc += `## Category-Wise Cut-Off Marks\n${ensureValidMarkdownTable(d.cutoff_details)}\n\n`
    if (d.exam_pattern) formattedDesc += `## Exam Pattern & Scheme\n${ensureValidMarkdownTable(d.exam_pattern)}\n\n`
    if (d.instructions) formattedDesc += `## Instructions for Candidates\n${d.instructions}\n\n`
    if (d.application_fee) formattedDesc += `## Fee Details\n${ensureValidMarkdownTable(d.application_fee)}\n\n`
    if (d.selection_process) formattedDesc += `## Selection Process & Guidelines\n${d.selection_process}\n\n`
    if (d.eligibility) formattedDesc += `## Syllabus & Topics Breakdown\n${d.eligibility}\n\n`

    if (formattedDesc.trim()) {
      setNotifAdditionalDetails(formattedDesc.trim())
    }

    // Auto match linked exam if not selected yet
    if (!selectedExam && (extracted.linked_exam_hint || extracted.title)) {
      const hint = (extracted.linked_exam_hint || extracted.title || '').toLowerCase()
      const words = hint.replace(/[^\w\s]/g, ' ').split(/\s+/).filter(w => w.length > 2)
      const matched = allExams.find(ex => {
        const exTitle = ex.title.toLowerCase()
        return words.some(w => exTitle.includes(w))
      })
      if (matched) setSelectedExam(matched)
    }
  }

  const filteredExams = allExams.filter(e =>
    e.title.toLowerCase().includes(examSearch.toLowerCase())
  )

  // ── Submit ──
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)

    try {
      if (contentType === 'new_exam') {
        const appStartIso = formatToIsoDate(examForm.application_start)
        const appEndIso = notAnnouncedAppEnd ? null : formatToIsoDate(examForm.application_end)
        const autoDeleteIso = formatToIsoDate(examForm.auto_delete_at) || (appEndIso ? calculateAutoDeleteDate(appEndIso, 10) : null)
        const examDateIso = formatToIsoDate(examForm.exam_date)

        // Build payload with only columns that exist in the DB schema
        const payload: Record<string, any> = {
          title: examForm.title,
          slug: examForm.slug,
          category_id: examForm.category_id || null,
          description: (examForm.description ?? '').replace(/\\n/g, '\n').replace(/\r\n/g, '\n') || null,
          status: examForm.status,
          application_end: appEndIso,
          auto_delete_at: autoDeleteIso,
          // These are set to null — AI-extracted fields saved in description instead
          department: null,
          qualification: null,
          age_limit: null,
          official_link: null,
          exam_date: examDateIso,
          application_start: appStartIso,
        }

        // Only add is_all_india if the column exists (added by migration 20260808000000_add_is_all_india.sql)
        // To enable: run that migration in your Supabase SQL Editor first
        payload.is_all_india = examForm.is_all_india ?? false

        let insertRes = await supabase.from('exams').insert(payload).select('id').single()
        if (insertRes.error && (insertRes.error.message?.includes('is_all_india') || insertRes.error.code === '42703')) {
          console.warn('[JobAlert] is_all_india column missing in DB, falling back without it')
          delete payload.is_all_india
          insertRes = await supabase.from('exams').insert(payload).select('id').single()
        }

        if (insertRes.error) {
          throw insertRes.error
        }

        const examId = insertRes.data.id

        // Sync states
        if (!examForm.is_all_india && selectedStates.length > 0) {
          await supabase.from('exam_states').insert(
            selectedStates.map(state_id => ({ exam_id: examId, state_id }))
          )
        }

        // Sync job tags (upserting tags on-the-fly)
        if (postTags.length > 0) {
          const tagIds: string[] = []
          for (const t of postTags) {
            const slug = slugify(t.name)
            const { data: existing } = await supabase.from('job_tags').select('id').eq('slug', slug).maybeSingle()
            if (existing) {
              tagIds.push(existing.id)
            } else {
              const { data: created } = await supabase.from('job_tags').insert({
                name: t.name,
                slug,
                color: t.color,
              }).select('id').single()
              if (created) tagIds.push(created.id)
            }
          }
          if (tagIds.length > 0) {
            await supabase.from('exam_job_tags').insert(
              tagIds.map(job_tag_id => ({ exam_id: examId, job_tag_id }))
            )
          }
        }

        // Sync exam_links
        const validLinks = examLinks.filter(l => l.label.trim() && l.url.trim())
        if (validLinks.length > 0) {
          await supabase.from('exam_links').insert(
            validLinks.map((l, i) => ({ exam_id: examId, label: l.label.trim(), url: l.url.trim(), display_order: i }))
          )
        }

        // Non-blocking broadcast to Telegram Channel
        fetch('/api/telegram-broadcast', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contentType: 'new_exam',
            exam: {
              ...payload,
              official_link: validLinks[0]?.url || null,
            },
          }),
        }).catch((err) => console.warn('[Telegram Broadcast] Background trigger error:', err))
      } else {
        // ──── Save notification ────
        if (!selectedExam) {
          throw new Error('Please select a linked exam')
        }

        const option = CONTENT_OPTIONS.find(o => o.value === contentType)
        const dbType = option?.dbType ?? 'new_job'

        // We do not host copyrighted PDFs on Supabase Storage; we link directly to official source
        const pdf_url: string | null = null

        const releaseDateIso = notifReleaseDate ? formatToIsoDate(notifReleaseDate) : null
        const deadlineDateIso = (shouldShowDeadline(contentType) && notifDeadlineDate) ? formatToIsoDate(notifDeadlineDate) : null

        const notifPayload: Record<string, any> = {
          exam_id: selectedExam.id,
          type: dbType,
          title: notifTitle,
          pdf_url,
          link_url: notifActionLink.trim() || null,
          action_link: notifActionLink.trim() || null,
          description: notifAdditionalDetails.trim() || null,
          additional_details: notifAdditionalDetails.trim() || null,
          release_date: releaseDateIso,
          deadline_date: deadlineDateIso,
          published_at: new Date().toISOString(),
        }

        let insertRes = await supabase.from('notifications').insert(notifPayload)
        // Graceful fallback if new columns are not yet in DB schema cache
        if (insertRes.error && (insertRes.error.message?.includes('release_date') || insertRes.error.message?.includes('action_link') || insertRes.error.code === '42703')) {
          console.warn('[JobAlert] Typed columns missing in DB, falling back to standard columns')
          delete notifPayload.release_date
          delete notifPayload.action_link
          delete notifPayload.deadline_date
          delete notifPayload.additional_details
          insertRes = await supabase.from('notifications').insert(notifPayload)
        }

        if (insertRes.error) throw insertRes.error

        // Non-blocking broadcast to Telegram Channel
        fetch('/api/telegram-broadcast', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contentType,
            notification: {
              ...notifPayload,
              linked_exam_title: selectedExam.title,
            },
          }),
        }).catch((err) => console.warn('[Telegram Broadcast] Background trigger error:', err))
      }

      setSuccess(true)
      setTimeout(() => {
        handleClose()
        onSuccess()
      }, 800)
    } catch (err: any) {
      setError(err.message ?? 'Something went wrong')
    } finally {
      setLoading(false)
    }
  }

  const isExamFlow = contentType === 'new_exam'
  const isNotifFlow = contentType !== null && contentType !== 'new_exam'

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title={contentType ? (isExamFlow ? '➕ Add New Exam' : `➕ Post ${CONTENT_OPTIONS.find(o => o.value === contentType)?.label}`) : '➕ Add New Content'}
      width="max-w-3xl"
    >
      <form onSubmit={handleSubmit}>
        {/* Status messages */}
        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 rounded-lg mb-5">{error}</div>
        )}
        {success && (
          <div className="bg-green-50 border border-green-200 text-green-700 text-sm px-4 py-3 rounded-lg mb-5 flex items-center gap-2">
            ✓ {isExamFlow ? 'Exam created successfully!' : 'Notification posted successfully!'}
          </div>
        )}

        {/* ── Step 1: Content type selector ── */}
        {contentType === null ? (
          <div className="space-y-3">
            <p className="text-[#5B6880] text-sm mb-4">What are you posting?</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {CONTENT_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setContentType(opt.value)}
                  className="flex items-start gap-3 p-4 rounded-xl border border-gray-200 hover:border-[#1A3C6E] hover:bg-[#EEF2F8] transition-all text-left group"
                >
                  <div className={`w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0 transition-colors ${
                    opt.value === 'new_exam'
                      ? 'bg-[#1A3C6E]/10 group-hover:bg-[#1A3C6E]/20'
                      : 'bg-[#FF7A00]/10 group-hover:bg-[#FF7A00]/20'
                  }`}>
                    <opt.icon size={18} className={opt.value === 'new_exam' ? 'text-[#1A3C6E]' : 'text-[#FF7A00]'} />
                  </div>
                  <div>
                    <p className="font-semibold text-[#0F1C30] text-sm">{opt.label}</p>
                    <p className="text-[#5B6880] text-xs mt-0.5">{opt.description}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            {/* Back button */}
            <button
              type="button"
              onClick={() => { setContentType(null); setError(null) }}
              className="text-[#5B6880] hover:text-[#1A3C6E] text-xs font-semibold flex items-center gap-1 transition-colors"
            >
              ← Change content type
            </button>

            {/* ── Exam form fields ── */}
            {isExamFlow && (
              <>
                <PdfAiExtractor onExtract={handleAiExtract} disabled={loading} />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Field label="Title" required>
                    <input className={INPUT_CLS} value={examForm.title} onChange={e => handleExamTitleChange(e.target.value)} required />
                  </Field>
                  <Field label="Slug" required>
                    <input className={INPUT_CLS} value={examForm.slug} onChange={e => setExamField('slug', e.target.value)} required placeholder="ssc-cgl-2026" />
                  </Field>
                  <Field label="Category">
                    <select className={INPUT_CLS} value={examForm.category_id} onChange={e => setExamField('category_id', e.target.value)}>
                      <option value="">Select Category (Optional)</option>
                      {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                  </Field>
                  <Field label="Status" required>
                    <select className={INPUT_CLS} value={examForm.status} onChange={e => setExamField('status', e.target.value)}>
                      {STATUSES.map(s => <option key={s} value={s}>{s === 'active' ? 'Open' : s.replace('_', ' ')}</option>)}
                    </select>
                  </Field>
                  <Field label="Application Start Date">
                    <input
                      type="text"
                      className={INPUT_CLS}
                      value={examForm.application_start}
                      onChange={e => setExamField('application_start', e.target.value)}
                      placeholder="e.g. 2026-08-10 or 10 Aug 2026"
                    />
                    <p className="text-[11px] text-[#5B6880] mt-1">Status auto-transitions from Upcoming to Active on this date</p>
                  </Field>
                  <Field label="Application End (Last Date)">
                    <input
                      type="text"
                      className={INPUT_CLS}
                      value={examForm.application_end}
                      onChange={e => setExamField('application_end', e.target.value)}
                      disabled={notAnnouncedAppEnd}
                      placeholder="e.g. 2026-08-25 or 25 Aug 2026"
                    />
                    <label className="flex items-center gap-2 mt-1.5 cursor-pointer text-xs text-[#5B6880]">
                      <input
                        type="checkbox"
                        checked={notAnnouncedAppEnd}
                        onChange={e => {
                          setNotAnnouncedAppEnd(e.target.checked)
                          if (e.target.checked) setExamField('application_end', '')
                        }}
                        className="accent-[#1A3C6E]"
                      />
                      <span>Not yet announced</span>
                    </label>
                  </Field>
                  {/* Auto Delete Date */}
                  <Field label="Auto Delete Date (10 Days Post Deadline)">
                    <input
                      type="text"
                      className={INPUT_CLS}
                      value={examForm.auto_delete_at}
                      onChange={e => setExamField('auto_delete_at', e.target.value)}
                      placeholder="e.g. 2026-09-04 or 04 Sep 2026"
                    />
                    <p className="text-[11px] text-[#5B6880] mt-1">Auto-calculated: 10 days after last date. Post is automatically deleted on this date.</p>
                  </Field>
                </div>

                {/* Description / Exam Details */}
                <Field label="Exam Details / Description">
                  <p className="text-xs text-[#5B6880] mb-2">Write a full description of this exam/job notification — eligibility, vacancies, selection process, fees, how to apply, etc.</p>
                  <textarea
                    className={`${INPUT_CLS} min-h-48 resize-y`}
                    value={examForm.description}
                    onChange={e => setExamField('description', e.target.value)}
                    placeholder={`Official recruitment notification released. Eligible candidates can apply online.\n\nEligibility: Bachelor's degree\nVacancies: e.g. 17,727 posts\nFee: General Rs.100 | SC/ST Free\nHow to Apply: Visit the official website and complete registration`}
                  />
                  {detectMalformedTable(examForm.description) && (
                    <div className="mt-2.5 bg-amber-50 border border-amber-200 text-amber-900 text-xs p-3 rounded-lg flex items-start gap-2.5 shadow-sm animate-in fade-in duration-200">
                      <AlertTriangle size={16} className="text-amber-600 flex-shrink-0 mt-0.5" />
                      <div className="leading-relaxed">
                        <span className="font-bold text-amber-950">Table Formatting Warning: </span>
                        This looks like a malformed table — check that every row has the same number of | columns and a separator row (|---|---|) is right after the header.
                      </div>
                    </div>
                  )}
                </Field>

                {/* Additional Links Section */}
                <div className="border border-gray-200 rounded-xl p-4 bg-gray-50/50 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <label className="text-xs font-bold text-[#0F1C30] uppercase tracking-wider flex items-center gap-2">
                      <Link size={13} className="text-[#1A3C6E]" /> Additional / Important Links
                    </label>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <button
                        type="button"
                        onClick={() => addLink('Syllabus')}
                        className="px-2.5 py-1 text-[11px] font-semibold bg-sky-100 text-sky-800 rounded-md hover:bg-sky-200 transition-colors"
                      >
                        + Syllabus Link
                      </button>
                      <button
                        type="button"
                        onClick={() => addLink('Admit Card')}
                        className="px-2.5 py-1 text-[11px] font-semibold bg-amber-100 text-amber-800 rounded-md hover:bg-amber-200 transition-colors"
                      >
                        + Admit Card Link
                      </button>
                      <button
                        type="button"
                        onClick={() => addLink('Answer Key')}
                        className="px-2.5 py-1 text-[11px] font-semibold bg-purple-100 text-purple-800 rounded-md hover:bg-purple-200 transition-colors"
                      >
                        + Answer Key Link
                      </button>
                      <button
                        type="button"
                        onClick={() => addLink('Result')}
                        className="px-2.5 py-1 text-[11px] font-semibold bg-emerald-100 text-emerald-800 rounded-md hover:bg-emerald-200 transition-colors"
                      >
                        + Result Link
                      </button>
                      <button
                        type="button"
                        onClick={() => addLink('')}
                        className="px-2.5 py-1 text-[11px] font-semibold bg-gray-200 text-gray-800 rounded-md hover:bg-gray-300 transition-colors flex items-center gap-0.5"
                      >
                        <Plus size={12} /> Custom Link
                      </button>
                    </div>
                  </div>
                  <p className="text-xs text-[#5B6880]">Add supplementary links (Official PDF, Syllabus, Apply Online, Result, Answer Key). These appear on the public exam page.</p>

                  {examLinks.length === 0 ? (
                    <p className="text-xs text-[#5B6880] italic">No links added yet. Click "+ Add Link" to add one.</p>
                  ) : (
                    <div className="space-y-2">
                      {examLinks.map((link, i) => (
                        <div key={i} className="flex gap-2 items-center">
                          <input
                            type="text"
                            value={link.label}
                            onChange={e => updateLink(i, 'label', e.target.value)}
                            placeholder="Label (e.g. Official PDF)"
                            className="flex-[2] border border-gray-200 rounded-lg px-3 py-2 text-xs text-[#0F1C30] outline-none focus:border-[#1A3C6E] focus:ring-1 focus:ring-[#1A3C6E]/20 transition-all"
                          />
                          <input
                            type="url"
                            value={link.url}
                            onChange={e => updateLink(i, 'url', e.target.value)}
                            placeholder="https://..."
                            className="flex-[3] border border-gray-200 rounded-lg px-3 py-2 text-xs text-[#0F1C30] outline-none focus:border-[#1A3C6E] focus:ring-1 focus:ring-[#1A3C6E]/20 transition-all"
                          />
                          <button
                            type="button"
                            onClick={() => removeLink(i)}
                            className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors flex-shrink-0"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Job Type & Status Tags — Dynamic Pills Creator */}
                <Field label="Job Type & Status Tags">
                  <p className="text-xs text-[#5B6880] mb-2">
                    Add tags for job roles (e.g. Apprentice, Police, Clerk) and lifecycle status (Result Out, Admit Card Released).
                  </p>

                  {/* 1-Click Status Presets */}
                  <div className="mb-3">
                    <p className="text-[11px] font-bold text-[#1A3C6E] uppercase tracking-wider mb-1.5">
                      ⚡ Quick Status Presets (Click to toggle)
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {STATUS_TAG_PRESETS.map(preset => {
                        const active = postTags.some(t => t.name.toLowerCase() === preset.name.toLowerCase())
                        return (
                          <button
                            key={preset.slug}
                            type="button"
                            onClick={() => handleToggleStatusTag(preset)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold transition-all border cursor-pointer ${
                              active ? 'text-white' : 'bg-white hover:bg-gray-50'
                            }`}
                            style={
                              active
                                ? { backgroundColor: preset.color, borderColor: preset.color }
                                : { borderColor: preset.color + '50', color: preset.color }
                            }
                          >
                            <span>{active ? '✓' : '+'}</span>
                            <span>{preset.name}</span>
                          </button>
                        )
                      })}
                    </div>
                  </div>

                  <div className="flex gap-2 mb-3">
                    <input
                      type="text"
                      value={tagInput}
                      onChange={e => setTagInput(e.target.value)}
                      onKeyDown={e => {
                        if (e.key === 'Enter') {
                          e.preventDefault()
                          handleAddPostTag()
                        }
                      }}
                      placeholder="Enter custom tag name (e.g. Engineer, Constable)…"
                      className={`${INPUT_CLS} flex-1`}
                    />
                    <button
                      type="button"
                      onClick={handleAddPostTag}
                      disabled={!tagInput.trim()}
                      className="px-4 py-2 bg-[#1A3C6E] text-white text-xs font-bold rounded-lg hover:bg-[#FF7A00] transition-colors disabled:opacity-50 flex-shrink-0"
                    >
                      + Add Tag
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {postTags.length === 0 ? (
                      <p className="text-xs text-[#5B6880] italic">No tags added for this post yet.</p>
                    ) : (
                      postTags.map((t, idx) => (
                        <span
                          key={idx}
                          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold shadow-xs"
                          style={{ backgroundColor: t.color + '25', color: t.color }}
                        >
                          ● {t.name}
                          <button
                            type="button"
                            onClick={() => handleRemovePostTag(idx)}
                            className="hover:opacity-80 transition-opacity ml-0.5"
                            title="Remove tag"
                          >
                            <X size={13} />
                          </button>
                        </span>
                      ))
                    )}
                  </div>
                </Field>

                {/* All India toggle */}
                <Field label="Geographic Scope">
                  <label className="flex items-center gap-3 cursor-pointer p-3 border border-gray-200 rounded-lg hover:border-[#1A3C6E]/40 transition-colors">
                    <input
                      type="checkbox"
                      checked={examForm.is_all_india}
                      onChange={e => setExamField('is_all_india', e.target.checked)}
                      className="accent-[#1A3C6E] w-4 h-4"
                    />
                    <div>
                      <p className="text-sm font-semibold text-[#0F1C30]">All India / Central Govt exam</p>
                      <p className="text-xs text-[#5B6880]">Check this if the exam is not limited to specific states</p>
                    </div>
                  </label>
                </Field>

                {/* States multi-select */}
                {!examForm.is_all_india && (
                  <Field label="Applicable States / UTs">
                    <div className="border border-gray-200 rounded-lg p-3 max-h-48 overflow-y-auto grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {states.map(s => (
                        <label key={s.id} className="flex items-center gap-2 cursor-pointer text-sm">
                          <input
                            type="checkbox"
                            checked={selectedStates.includes(s.id)}
                            onChange={() => toggleState(s.id)}
                            className="accent-[#1A3C6E]"
                          />
                          <span className="text-[#0F1C30]">{s.name}</span>
                          <span className="text-gray-400 text-xs">({s.code})</span>
                        </label>
                      ))}
                    </div>
                    <p className="text-xs text-[#5B6880] mt-1">{selectedStates.length} state(s) selected</p>
                  </Field>
                )}
              </>
            )}

            {/* ── Notification form fields ── */}
            {isNotifFlow && (
              <>
                <PdfAiExtractor
                  onExtract={handleNotifAiExtract}
                  disabled={loading}
                  contentType={contentType || 'result'}
                />

                {/* Linked exam (required) */}
                <Field label="Linked Exam" required hint="Select which exam this notification is for">
                  <div className="relative">
                    {selectedExam ? (
                      <div className="flex items-center gap-2 border border-[#1A3C6E] bg-[#EEF2F8] rounded-lg px-3 py-2">
                        <span className="text-sm text-[#0F1C30] font-medium flex-1 truncate">{selectedExam.title}</span>
                        <button
                          type="button"
                          onClick={() => { setSelectedExam(null); setExamSearch('') }}
                          className="text-gray-400 hover:text-red-500 text-xs font-bold"
                        >
                          <X size={14} />
                        </button>
                      </div>
                    ) : (
                      <div className="relative">
                        <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                        <input
                          value={examSearch}
                          onChange={e => { setExamSearch(e.target.value); setShowExamDropdown(true) }}
                          onFocus={() => setShowExamDropdown(true)}
                          onBlur={() => setTimeout(() => setShowExamDropdown(false), 150)}
                          placeholder="Search exam…"
                          className={`${INPUT_CLS} pl-9`}
                        />
                        {showExamDropdown && filteredExams.length > 0 && (
                          <div className="absolute z-10 left-0 right-0 mt-1 bg-white border border-gray-200 rounded-lg shadow-lg max-h-48 overflow-y-auto">
                            {filteredExams.slice(0, 20).map(ex => (
                              <button
                                key={ex.id}
                                type="button"
                                onClick={() => { setSelectedExam(ex); setExamSearch(''); setShowExamDropdown(false) }}
                                onPointerDown={(evt) => { evt.preventDefault(); setSelectedExam(ex); setExamSearch(''); setShowExamDropdown(false) }}
                                className="w-full text-left px-4 py-2.5 text-sm text-[#0F1C30] hover:bg-[#EEF2F8] transition-colors border-b border-gray-50 last:border-0"
                              >
                                {ex.title}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </Field>

                {/* 2. Title */}
                <Field label="Notification Title" required>
                  <input
                    value={notifTitle}
                    onChange={e => setNotifTitle(e.target.value)}
                    required
                    placeholder={`${CONTENT_OPTIONS.find(o => o.value === contentType)?.label} — enter official title`}
                    className={INPUT_CLS}
                  />
                </Field>

                {/* 3. Release Date */}
                <Field label={getReleaseDateLabel(contentType)} hint="When this update was officially published / declared">
                  <input
                    type="date"
                    value={notifReleaseDate}
                    onChange={e => setNotifReleaseDate(e.target.value)}
                    className={INPUT_CLS}
                  />
                </Field>

                {/* 4. Action Link / Official Govt Source Link */}
                <Field label={getActionLinkLabel(contentType)} hint={getActionLinkHint(contentType)}>
                  <input
                    type="url"
                    value={notifActionLink}
                    onChange={e => setNotifActionLink(e.target.value)}
                    placeholder="https://ssc.gov.in/result (paste official government URL or official PDF source)"
                    className={INPUT_CLS}
                  />
                </Field>

                {/* 5. Deadline Date (conditionally shown for Admit Card & Answer Key) */}
                {shouldShowDeadline(contentType) && (
                  <Field label={getDeadlineLabel(contentType)} hint={getDeadlineHint(contentType)}>
                    <input
                      type="date"
                      value={notifDeadlineDate}
                      onChange={e => setNotifDeadlineDate(e.target.value)}
                      className={INPUT_CLS}
                    />
                  </Field>
                )}

                {/* 6. Additional Details / Instructions (Markdown) */}
                <Field
                  label="Additional Details (optional)"
                  hint="Free-form Markdown box for cutoff marks, exam center instructions, objection fee, or other specific details"
                >
                  <textarea
                    value={notifAdditionalDetails}
                    onChange={e => setNotifAdditionalDetails(e.target.value)}
                    placeholder={getAdditionalDetailsPlaceholder(contentType)}
                    className={`${INPUT_CLS} min-h-28 resize-y`}
                  />
                </Field>
              </>
            )}

            {/* Submit */}
            <div className="flex justify-end gap-3 pt-3 border-t border-gray-100">
              <Button type="button" variant="secondary" onClick={handleClose}>Cancel</Button>
              <Button type="submit" disabled={loading}>
                <Send size={14} />
                {loading ? 'Saving…' : isExamFlow ? 'Create Exam' : 'Post Notification'}
              </Button>
            </div>
          </div>
        )}
      </form>
    </Modal>
  )
}
