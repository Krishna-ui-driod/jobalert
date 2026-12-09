'use client'
import { useEffect, useState, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Exam, Notification } from '@/lib/types'
import Badge from '@/components/ui/Badge'
import Button from '@/components/ui/Button'
import Modal from '@/components/ui/Modal'
import ExamForm from './ExamForm'
import NotificationForm from '../notifications/NotificationForm'
import SocialShareModal from '../SocialShareModal'
import { computeExamStatus } from '@/lib/utils'
import { formatIndianDate, formatIndianNumber, isExamExpired } from '@/lib/formatters'
import { Search, Pencil, Trash2, RefreshCw, FileText, Bell, Download, Share2, ExternalLink, Tag as TagIcon, Plus, Check, AlertTriangle, Archive, RotateCcw } from 'lucide-react'

export interface TagItem {
  id?: string
  name: string
  slug?: string
  color: string
}

export interface UnifiedListing {
  id: string
  source: 'exam' | 'notification'
  contentType: string // 'exam' | 'result' | 'admit_card' | 'answer_key' | 'syllabus' | 'new_job'
  typeLabel: string
  title: string
  subtitle?: string
  dateDisplay: string
  status?: string
  pdf_url?: string
  official_link?: string
  created_at: string
  isExpired: boolean
  tags?: TagItem[]
  originalExam?: Exam
  originalNotif?: Notification
}

export interface ExamsTableProps {
  section?: 'normal' | 'deletion'
  onSectionChange?: (section: 'normal' | 'deletion') => void
  onDataChange?: () => void
}

const STATUS_TAG_PRESETS: { name: string; slug: string; color: string }[] = [
  { name: 'Result Out',             slug: 'result-out',           color: '#059669' },
  { name: 'Admit Card Released',    slug: 'admit-card-released',  color: '#2563EB' },
  { name: 'Answer Key Released',    slug: 'answer-key-released',  color: '#7C3AED' },
  { name: 'Syllabus Available',     slug: 'syllabus-available',   color: '#0891B2' },
  { name: 'New Job',               slug: 'new-job',              color: '#FF7A00' },
]

function slugify(s: string) {
  return s.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
}

const TYPE_OPTIONS = [
  { value: 'all', label: 'All Types' },
  { value: 'exam', label: 'All Exams' },
  { value: 'result', label: 'Results' },
  { value: 'admit_card', label: 'Admit Cards' },
  { value: 'syllabus', label: 'Syllabus' },
  { value: 'answer_key', label: 'Answer Keys' },
  { value: 'new_job', label: 'New Jobs' },
]

export default function ExamsTable({ section, onSectionChange, onDataChange }: ExamsTableProps) {
  const supabase = createClient()
  const [listings, setListings] = useState<UnifiedListing[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [typeFilter, setTypeFilter] = useState('all')
  const [internalSection, setInternalSection] = useState<'normal' | 'deletion'>('normal')
  const activeSection = section ?? internalSection
  const setActiveSection = (next: 'normal' | 'deletion') => {
    setInternalSection(next)
    setSelectedIds([])
    onSectionChange?.(next)
  }

  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false)
  const [bulkDeleteLoading, setBulkDeleteLoading] = useState(false)

  const [modalOpen, setModalOpen] = useState(false)
  const [editExam, setEditExam] = useState<Exam | null>(null)
  
  const [notifModalOpen, setNotifModalOpen] = useState(false)
  const [editNotif, setEditNotif] = useState<Notification | null>(null)

  const [deleteTarget, setDeleteTarget] = useState<{ id: string; source: 'exam' | 'notification'; title: string } | null>(null)
  const [deleteLoading, setDeleteLoading] = useState(false)
  const [archiveTarget, setArchiveTarget] = useState<{ id: string; title: string } | null>(null)
  const [archiveLoading, setArchiveLoading] = useState(false)
  const [shareTarget, setShareTarget] = useState<UnifiedListing | null>(null)

  // Quick Tag State
  const [quickTagTarget, setQuickTagTarget] = useState<{ id: string; title: string; tags: TagItem[] } | null>(null)
  const [quickTagList, setQuickTagList] = useState<TagItem[]>([])
  const [customTagInput, setCustomTagInput] = useState('')
  const [savingTags, setSavingTags] = useState(false)

  const fetchData = useCallback(async () => {
    setLoading(true)
    try {
      const [examsRes, notifsRes] = await Promise.all([
        supabase
          .from('exams')
          .select('*, categories(id,name,slug), exam_job_tags(job_tags(id,name,slug,color))')
          .order('created_at', { ascending: false }),
        supabase.from('notifications').select('*, exams(title)').order('published_at', { ascending: false }),
      ])

      const examItems: UnifiedListing[] = (examsRes.data ?? []).map(e => {
        const computedStatus = computeExamStatus(e.application_start, e.application_end, e.status)
        const expired = isExamExpired(e)
        const tags: TagItem[] = (e.exam_job_tags ?? [])
          .map((r: any) => r.job_tags)
          .filter(Boolean)

        return {
          id: e.id,
          source: 'exam',
          contentType: 'exam',
          typeLabel: 'Exam Notification',
          title: e.title,
          subtitle: e.categories?.name || 'Recruitment Exam',
          dateDisplay: e.application_end
            ? `End: ${e.application_end}`
            : 'Date: Pending',
          status: expired && computedStatus !== 'result_declared' ? 'closed' : computedStatus,
          official_link: e.official_link,
          created_at: e.created_at,
          isExpired: expired,
          tags,
          originalExam: { ...e, status: computedStatus },
        }
      })

      const notifItems: UnifiedListing[] = (notifsRes.data ?? []).map(n => {
        let label = 'Notification'
        if (n.type === 'result') label = 'Result'
        else if (n.type === 'admit_card') label = 'Admit Card'
        else if (n.type === 'answer_key') label = 'Answer Key'
        else if (n.type === 'syllabus') label = 'Syllabus'
        else if (n.type === 'new_job') label = 'New Job Alert'

        return {
          id: n.id,
          source: 'notification',
          contentType: n.type,
          typeLabel: label,
          title: n.title,
          subtitle: (n as any).exams?.title ? `Linked to: ${(n as any).exams.title}` : 'General Alert',
          dateDisplay: `Published: ${formatIndianDate(n.published_at)}`,
          pdf_url: n.pdf_url,
          official_link: n.action_link || n.link_url,
          created_at: n.published_at,
          isExpired: false,
          tags: [],
          originalNotif: n,
        }
      })

      const combined = [...examItems, ...notifItems].sort(
        (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      )

      setListings(combined)
    } catch (err: any) {
      console.error('Failed to load unified listings:', err)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  const normalCount = listings.filter(item => !item.isExpired).length
  const deletionCount = listings.filter(item => item.isExpired).length

  const filtered = listings.filter(item => {
    const matchesSection = activeSection === 'deletion' ? item.isExpired : !item.isExpired

    const matchesSearch =
      item.title.toLowerCase().includes(search.toLowerCase()) ||
      (item.subtitle ?? '').toLowerCase().includes(search.toLowerCase()) ||
      (item.tags ?? []).some(t => t.name.toLowerCase().includes(search.toLowerCase()))

    let matchesType = true
    if (typeFilter === 'exam') {
      matchesType = item.source === 'exam'
    } else if (typeFilter === 'result') {
      matchesType = item.contentType === 'result' || (item.tags ?? []).some(t => t.slug === 'result-out' || t.name.toLowerCase() === 'result out')
    } else if (typeFilter === 'admit_card') {
      matchesType = item.contentType === 'admit_card' || (item.tags ?? []).some(t => t.slug === 'admit-card-released' || t.name.toLowerCase() === 'admit card released')
    } else if (typeFilter === 'syllabus') {
      matchesType = item.contentType === 'syllabus' || (item.tags ?? []).some(t => t.slug === 'syllabus-available' || t.name.toLowerCase() === 'syllabus available')
    } else if (typeFilter === 'answer_key') {
      matchesType = item.contentType === 'answer_key' || (item.tags ?? []).some(t => t.slug === 'answer-key-released' || t.name.toLowerCase() === 'answer key released')
    } else if (typeFilter === 'new_job') {
      matchesType = item.contentType === 'new_job' || (item.tags ?? []).some(t => t.slug === 'new-job' || t.name.toLowerCase() === 'new job')
    }

    return matchesSection && matchesSearch && matchesType
  })

  const toggleSelectId = (id: string) => {
    setSelectedIds(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]))
  }

  const allFilteredSelected =
    filtered.length > 0 && filtered.every(item => selectedIds.includes(item.id))

  const toggleSelectAllFiltered = () => {
    if (allFilteredSelected) {
      const filteredSet = new Set(filtered.map(i => i.id))
      setSelectedIds(prev => prev.filter(id => !filteredSet.has(id)))
    } else {
      setSelectedIds(Array.from(new Set([...selectedIds, ...filtered.map(i => i.id)])))
    }
  }

  // Quick Tag Handlers
  const handleOpenQuickTag = (item: UnifiedListing) => {
    setQuickTagTarget({
      id: item.id,
      title: item.title,
      tags: item.tags || [],
    })
    setQuickTagList([...(item.tags || [])])
    setCustomTagInput('')
  }

  const handleToggleStatusTag = (preset: { name: string; slug: string; color: string }) => {
    setQuickTagList(prev => {
      const exists = prev.some(t => t.name.toLowerCase() === preset.name.toLowerCase() || t.slug === preset.slug)
      if (exists) {
        return prev.filter(t => t.name.toLowerCase() !== preset.name.toLowerCase() && t.slug !== preset.slug)
      } else {
        return [...prev, { name: preset.name, slug: preset.slug, color: preset.color }]
      }
    })
  }

  const handleAddCustomTag = () => {
    const trimmed = customTagInput.trim()
    if (!trimmed) return
    if (quickTagList.some(t => t.name.toLowerCase() === trimmed.toLowerCase())) {
      setCustomTagInput('')
      return
    }
    const colorPresets = ['#1A3C6E', '#FF7A00', '#059669', '#7C3AED', '#DC2626', '#DB2777', '#0284C7', '#D97706']
    const color = colorPresets[quickTagList.length % colorPresets.length]
    setQuickTagList(prev => [...prev, { name: trimmed, slug: slugify(trimmed), color }])
    setCustomTagInput('')
  }

  const handleRemoveTag = (index: number) => {
    setQuickTagList(prev => prev.filter((_, i) => i !== index))
  }

  const handleSaveQuickTags = async () => {
    if (!quickTagTarget) return
    setSavingTags(true)
    try {
      const examId = quickTagTarget.id
      // 1. Delete current relations
      await supabase.from('exam_job_tags').delete().eq('exam_id', examId)

      // 2. Resolve/Insert tags
      const tagIds: string[] = []
      for (const t of quickTagList) {
        const slug = t.slug || slugify(t.name)
        const { data: existing } = await supabase.from('job_tags').select('id').eq('slug', slug).maybeSingle()
        if (existing) {
          tagIds.push(existing.id)
        } else {
          const { data: created } = await supabase
            .from('job_tags')
            .insert({ name: t.name, slug, color: t.color })
            .select('id')
            .single()
          if (created) tagIds.push(created.id)
        }
      }

      // 3. Link tags
      if (tagIds.length > 0) {
        await supabase.from('exam_job_tags').insert(
          tagIds.map(job_tag_id => ({ exam_id: examId, job_tag_id }))
        )
      }

      // 4. Update local listing state immediately
      setListings(prev =>
        prev.map(item =>
          item.id === examId ? { ...item, tags: [...quickTagList] } : item
        )
      )

      setQuickTagTarget(null)
    } catch (err: any) {
      alert(`Failed to save tags: ${err.message}`)
    } finally {
      setSavingTags(false)
    }
  }

  const handleArchiveExam = async () => {
    if (!archiveTarget) return
    setArchiveLoading(true)
    try {
      const { error } = await supabase.from('exams').update({ status: 'closed' }).eq('id', archiveTarget.id)
      if (error) throw error
      setArchiveTarget(null)
      await fetchData()
      onDataChange?.()
    } catch (err: any) {
      alert(`Archive failed: ${err.message}`)
    } finally {
      setArchiveLoading(false)
    }
  }

  const handleRestoreExam = async (exam: Exam) => {
    try {
      const nextStatus = computeExamStatus(exam.application_start, exam.application_end, 'active')
      const { error } = await supabase.from('exams').update({ status: nextStatus }).eq('id', exam.id)
      if (error) throw error
      await fetchData()
      onDataChange?.()
    } catch (err: any) {
      alert(`Restore failed: ${err.message}`)
    }
  }

  const handleDelete = async () => {
    if (!deleteTarget) return
    setDeleteLoading(true)
    try {
      if (deleteTarget.source === 'exam') {
        await supabase.from('exams').delete().eq('id', deleteTarget.id)
      } else {
        await supabase.from('notifications').delete().eq('id', deleteTarget.id)
      }
      setSelectedIds(prev => prev.filter(id => id !== deleteTarget.id))
      setDeleteTarget(null)
      await fetchData()
      onDataChange?.()
    } catch (err: any) {
      alert(`Delete failed: ${err.message}`)
    } finally {
      setDeleteLoading(false)
    }
  }

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return
    setBulkDeleteLoading(true)
    try {
      const selectedItems = listings.filter(l => selectedIds.includes(l.id))
      const examIds = selectedItems.filter(l => l.source === 'exam').map(l => l.id)
      const notifIds = selectedItems.filter(l => l.source === 'notification').map(l => l.id)

      if (examIds.length > 0) {
        const { error } = await supabase.from('exams').delete().in('id', examIds)
        if (error) throw error
      }
      if (notifIds.length > 0) {
        const { error } = await supabase.from('notifications').delete().in('id', notifIds)
        if (error) throw error
      }

      setSelectedIds([])
      setBulkDeleteOpen(false)
      await fetchData()
      onDataChange?.()
    } catch (err: any) {
      alert(`Bulk delete failed: ${err.message}`)
    } finally {
      setBulkDeleteLoading(false)
    }
  }

  const renderBadge = (item: UnifiedListing) => {
    if (item.source === 'exam') {
      if (item.isExpired) {
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold border bg-red-100 text-red-700 border-red-200">
            Expired
          </span>
        )
      }
      return <Badge status={item.status as any} />
    }
    const colors: Record<string, string> = {
      result: 'bg-green-100 text-green-700 border-green-200',
      admit_card: 'bg-blue-100 text-blue-700 border-blue-200',
      answer_key: 'bg-purple-100 text-purple-700 border-purple-200',
      syllabus: 'bg-amber-100 text-amber-800 border-amber-200',
      new_job: 'bg-orange-100 text-orange-700 border-orange-200',
    }
    return (
      <span className={`px-2.5 py-1 rounded-full text-xs font-bold border ${colors[item.contentType] ?? 'bg-gray-100 text-gray-700'}`}>
        ● {item.typeLabel}
      </span>
    )
  }

  return (
    <div className="p-2 sm:p-4">
      {/* Header & Section Switcher */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-5">
        <div>
          <h1 className="text-[#0F1C30] font-bold text-xl sm:text-2xl">
            {activeSection === 'deletion' ? 'Archived / Expired Posts' : 'Normal Posts'}
          </h1>
          <p className="text-[#5B6880] text-xs sm:text-sm mt-1">
            {activeSection === 'deletion'
              ? `Archived or deadline-passed posts (${filtered.length} item${filtered.length !== 1 ? 's' : ''}). Kept live at their URL with an "Expired" badge and excluded from sitemap.`
              : `Active, upcoming, and ongoing listings (${filtered.length} item${filtered.length !== 1 ? 's' : ''}).`}
          </p>
        </div>

        {/* Two Separate Sections: Normal vs Archived / Expired */}
        <div className="inline-flex bg-[#F4F5F7] p-1 rounded-xl border border-gray-200 self-start">
          <button
            type="button"
            onClick={() => setActiveSection('normal')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition-all cursor-pointer ${
              activeSection === 'normal'
                ? 'bg-[#1A3C6E] text-white shadow-sm'
                : 'text-[#5B6880] hover:text-[#0F1C30]'
            }`}
          >
            <FileText size={15} />
            <span>Normal</span>
            <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
              activeSection === 'normal' ? 'bg-white/20 text-white' : 'bg-gray-200 text-[#0F1C30]'
            }`}>
              {normalCount}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setActiveSection('deletion')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition-all cursor-pointer ${
              activeSection === 'deletion'
                ? 'bg-amber-600 text-white shadow-sm'
                : 'text-[#5B6880] hover:text-amber-700'
            }`}
          >
            <Archive size={15} />
            <span>Archived / Expired</span>
            <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
              activeSection === 'deletion' ? 'bg-white/20 text-white' : 'bg-amber-100 text-amber-800'
            }`}>
              {deletionCount}
            </span>
          </button>
        </div>
      </div>

      {/* Archived / Expired Info Banner */}
      {activeSection === 'deletion' && (
        <div className="mb-5 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start sm:items-center gap-2.5 text-xs text-amber-950">
            <AlertTriangle size={16} className="text-amber-600 flex-shrink-0 mt-0.5 sm:mt-0" />
            <span>
              <strong>Archive Mode (No Auto-Delete):</strong> Expired &amp; archived posts stay live on their URL with an <strong>Expired</strong> badge, and are removed from <code className="bg-amber-100 px-1 rounded">sitemap.xml</code>.
            </span>
          </div>
          {selectedIds.length > 0 && (
            <Button
              variant="danger"
              size="sm"
              onClick={() => setBulkDeleteOpen(true)}
              className="gap-1.5 flex-shrink-0"
            >
              <Trash2 size={14} /> Permanently Delete ({selectedIds.length})
            </Button>
          )}
        </div>
      )}

      {/* Filters */}
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-3.5 sm:p-4 mb-5 flex flex-col sm:flex-row flex-wrap gap-3">
        <div className="relative flex-1 min-w-full sm:min-w-52">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search by title, tag, or linked exam…"
            className="w-full pl-9 pr-4 py-2 border border-gray-200 rounded-lg text-sm outline-none focus:border-[#1A3C6E] focus:ring-2 focus:ring-[#1A3C6E]/10"
          />
        </div>
        
        {/* Content Type Filter */}
        <div className="flex items-center gap-2">
          <select
            value={typeFilter}
            onChange={e => setTypeFilter(e.target.value)}
            className="flex-1 sm:flex-initial border border-gray-200 rounded-lg px-3 py-2 text-sm text-[#0F1C30] outline-none focus:border-[#1A3C6E] font-medium bg-white"
          >
            {TYPE_OPTIONS.map(t => (
              <option key={t.value} value={t.value}>{t.label}</option>
            ))}
          </select>

          <Button variant="ghost" size="sm" onClick={fetchData} className="gap-1.5 flex-shrink-0">
            <RefreshCw size={14} /> Refresh
          </Button>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-16 text-[#5B6880] text-sm">Loading listings…</div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 gap-2 text-[#5B6880] text-sm">
            <FileText size={32} className="text-gray-300 mb-1" />
            <p className="font-semibold text-[#0F1C30]">No matching listings found.</p>
            <p className="text-xs text-[#5B6880]">Try adjusting your search query or type filter.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px]">
              <thead>
                <tr className="bg-[#EEF2F8] border-b border-gray-100">
                  {activeSection === 'deletion' && (
                    <th className="w-10 px-4 py-3.5 text-center">
                      <input
                        type="checkbox"
                        checked={allFilteredSelected}
                        onChange={toggleSelectAllFiltered}
                        aria-label="Select all expired posts"
                        className="accent-red-600 w-4 h-4 cursor-pointer"
                      />
                    </th>
                  )}
                  <th className="text-left text-xs font-bold text-[#1A3C6E] uppercase tracking-wider px-5 py-3.5">
                    Listing Title &amp; Tags
                  </th>
                  <th className="text-left text-xs font-bold text-[#1A3C6E] uppercase tracking-wider px-4 py-3.5">
                    Status
                  </th>
                  <th className="text-left text-xs font-bold text-[#1A3C6E] uppercase tracking-wider px-4 py-3.5">
                    Application Dates
                  </th>
                  <th className="text-left text-xs font-bold text-[#1A3C6E] uppercase tracking-wider px-4 py-3.5">
                    Posted On
                  </th>
                  <th className="px-4 py-3.5" />
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {filtered.map((item, i) => (
                  <tr key={`${item.source}-${item.id}`} className={`group hover:bg-[#FFF7F0] transition-colors ${i % 2 ? 'bg-[#FAFBFD]' : ''}`}>
                    {activeSection === 'deletion' && (
                      <td className="px-4 py-4 text-center">
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(item.id)}
                          onChange={() => toggleSelectId(item.id)}
                          aria-label={`Select ${item.title}`}
                          className="accent-red-600 w-4 h-4 cursor-pointer"
                        />
                      </td>
                    )}
                    <td className="px-5 py-4">
                      <div className="flex items-start gap-2.5">
                        <div className={`w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5 ${
                          item.source === 'exam' ? 'bg-[#1A3C6E]/10 text-[#1A3C6E]' : 'bg-[#FF7A00]/10 text-[#FF7A00]'
                        }`}>
                          {item.source === 'exam' ? <FileText size={14} /> : <Bell size={14} />}
                        </div>
                        <div className="space-y-1 max-w-xl">
                          <p className="font-bold text-[#0F1C30] text-sm leading-snug">{item.title}</p>
                          <p className="text-[#5B6880] text-xs">{item.subtitle}</p>
                          
                          {/* Tags Display + Quick +Tag Action */}
                          <div className="flex flex-wrap items-center gap-1.5 pt-1">
                            {item.tags?.map((t, idx) => (
                              <span
                                key={idx}
                                className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold"
                                style={{
                                  backgroundColor: t.color + '15',
                                  color: t.color,
                                  border: `1px solid ${t.color}30`,
                                }}
                              >
                                ● {t.name}
                              </span>
                            ))}

                            {item.source === 'exam' && (
                              <button
                                type="button"
                                onClick={() => handleOpenQuickTag(item)}
                                className="inline-flex items-center gap-1 text-[11px] font-bold text-[#1A3C6E] hover:text-[#FF7A00] bg-gray-100 hover:bg-[#FFF3E8] px-2 py-0.5 rounded-full border border-gray-200 hover:border-[#FF7A00]/30 transition-all cursor-pointer"
                                title="Quickly add or toggle status tags (Result Out, Admit Card, etc.)"
                              >
                                <Plus size={11} /> Tag
                              </button>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-2 pt-0.5">
                            {item.official_link && (
                              <a
                                href={item.official_link}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-[11px] font-bold text-[#1A3C6E] hover:text-[#FF7A00] transition-colors"
                              >
                                <ExternalLink size={11} /> Official Link
                              </a>
                            )}
                            {item.pdf_url && (
                              <div className="flex items-center gap-1.5">
                                <a
                                  href={item.pdf_url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-gray-500 hover:underline"
                                >
                                  <Download size={11} /> View Hosted PDF
                                </a>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-4">{renderBadge(item)}</td>
                    <td className="px-4 py-4 text-xs font-medium text-[#5B6880]">{item.dateDisplay}</td>
                    <td className="px-4 py-4 text-xs text-[#5B6880]">
                      {formatIndianDate(item.created_at)}
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex items-center justify-end gap-2 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                        {item.source === 'exam' && (
                          <button
                            onClick={() => handleOpenQuickTag(item)}
                            className="p-1.5 text-[#1A3C6E] hover:bg-[#EEF2F8] rounded-lg transition-colors"
                            title="Manage Tags / Status"
                          >
                            <TagIcon size={15} />
                          </button>
                        )}
                        <button
                          onClick={() => setShareTarget(item)}
                          className="p-1.5 text-[#FF7A00] hover:bg-[#FFF3E8] rounded-lg transition-colors"
                          title="Generate & Copy Social Media Post"
                        >
                          <Share2 size={15} />
                        </button>
                        <button
                          onClick={() => {
                            if (item.source === 'exam') {
                              setEditExam(item.originalExam!)
                              setModalOpen(true)
                            } else {
                              setEditNotif(item.originalNotif!)
                              setNotifModalOpen(true)
                            }
                          }}
                          className="p-1.5 text-[#1A3C6E] hover:bg-[#EEF2F8] rounded-lg transition-colors"
                          title={item.source === 'exam' ? 'Edit Exam' : 'Edit Notification'}
                        >
                          <Pencil size={15} />
                        </button>
                        {activeSection === 'normal' && item.source === 'exam' ? (
                          <button
                            onClick={() => setArchiveTarget({ id: item.id, title: item.title })}
                            className="p-1.5 text-amber-600 hover:bg-amber-50 rounded-lg transition-colors"
                            title="Archive Exam (keeps URL live with Expired badge)"
                          >
                            <Archive size={15} />
                          </button>
                        ) : activeSection === 'deletion' && item.source === 'exam' && item.originalExam ? (
                          <>
                            <button
                              onClick={() => handleRestoreExam(item.originalExam!)}
                              className="p-1.5 text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors"
                              title="Restore to Normal"
                            >
                              <RotateCcw size={15} />
                            </button>
                            <button
                              onClick={() => setDeleteTarget({ id: item.id, source: item.source, title: item.title })}
                              className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                              title="Permanently Delete (returns 404/410)"
                            >
                              <Trash2 size={15} />
                            </button>
                          </>
                        ) : (
                          <button
                            onClick={() => setDeleteTarget({ id: item.id, source: item.source, title: item.title })}
                            className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                            title="Delete Listing"
                          >
                            <Trash2 size={15} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Quick Tag Manager Modal */}
      <Modal
        open={!!quickTagTarget}
        onClose={() => setQuickTagTarget(null)}
        title="Quick Manage Status & Tags"
        width="max-w-lg"
      >
        {quickTagTarget && (
          <div className="space-y-5">
            <div>
              <p className="text-xs font-bold text-[#5B6880] uppercase tracking-wider">Exam</p>
              <p className="text-sm font-bold text-[#0F1C30] mt-0.5">{quickTagTarget.title}</p>
            </div>

            {/* 1-Click Status Tag Toggles */}
            <div>
              <label className="block text-xs font-bold text-[#0F1C30] uppercase tracking-wider mb-2">
                ⚡ Quick Status Tags (1-Click Toggle)
              </label>
              <p className="text-xs text-[#5B6880] mb-2.5">
                Toggle to instantly mark when Result is declared, Admit Card released, Answer Key out, etc.
              </p>
              <div className="flex flex-wrap gap-2">
                {STATUS_TAG_PRESETS.map(preset => {
                  const active = quickTagList.some(
                    t => t.name.toLowerCase() === preset.name.toLowerCase() || t.slug === preset.slug
                  )
                  return (
                    <button
                      key={preset.slug}
                      type="button"
                      onClick={() => handleToggleStatusTag(preset)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold transition-all border shadow-xs cursor-pointer ${
                        active
                          ? 'text-white'
                          : 'bg-white hover:bg-gray-50'
                      }`}
                      style={
                        active
                          ? { backgroundColor: preset.color, borderColor: preset.color }
                          : { borderColor: preset.color + '60', color: preset.color }
                      }
                    >
                      {active && <Check size={12} strokeWidth={3} />}
                      <span>{preset.name}</span>
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Current Active Tags */}
            <div>
              <label className="block text-xs font-bold text-[#0F1C30] uppercase tracking-wider mb-2">
                Active Tags on this Exam ({quickTagList.length})
              </label>
              {quickTagList.length === 0 ? (
                <p className="text-xs text-gray-400 italic">No tags assigned. Click a status tag above or type below.</p>
              ) : (
                <div className="flex flex-wrap gap-2 p-3 bg-gray-50 rounded-xl border border-gray-200">
                  {quickTagList.map((tag, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold shadow-2xs"
                      style={{
                        backgroundColor: tag.color + '20',
                        color: tag.color,
                        border: `1px solid ${tag.color}40`,
                      }}
                    >
                      <span>● {tag.name}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveTag(idx)}
                        className="hover:opacity-75 cursor-pointer ml-0.5"
                        title="Remove tag"
                      >
                        ✕
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Custom Tag Input */}
            <div>
              <label className="block text-xs font-bold text-[#0F1C30] uppercase tracking-wider mb-1.5">
                Add Role / Custom Tag
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={customTagInput}
                  onChange={e => setCustomTagInput(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      handleAddCustomTag()
                    }
                  }}
                  placeholder="e.g. Police, Constable, Engineer, Clerk..."
                  className="flex-1 border border-gray-200 rounded-lg px-3 py-2 text-sm text-[#0F1C30] outline-none focus:border-[#1A3C6E] focus:ring-2 focus:ring-[#1A3C6E]/10"
                />
                <button
                  type="button"
                  onClick={handleAddCustomTag}
                  disabled={!customTagInput.trim()}
                  className="px-4 py-2 bg-[#1A3C6E] text-white text-xs font-bold rounded-lg hover:bg-[#FF7A00] transition-colors disabled:opacity-50"
                >
                  + Add
                </button>
              </div>
            </div>

            {/* Actions */}
            <div className="flex justify-end gap-3 pt-3 border-t border-gray-100">
              <Button variant="secondary" onClick={() => setQuickTagTarget(null)}>
                Cancel
              </Button>
              <Button
                variant="primary"
                onClick={handleSaveQuickTags}
                disabled={savingTags}
                className="bg-[#1A3C6E] text-white font-bold"
              >
                {savingTags ? 'Saving Tags…' : 'Save Tags'}
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Edit Modal (for Exam edits) */}
      <Modal
        open={modalOpen}
        onClose={() => { setModalOpen(false); setEditExam(null) }}
        title="Edit Exam Listing"
        width="max-w-3xl"
      >
        <ExamForm
          exam={editExam}
          categories={[]}
          onSuccess={() => { setModalOpen(false); setEditExam(null); fetchData(); onDataChange?.() }}
          onCancel={() => { setModalOpen(false); setEditExam(null) }}
        />
      </Modal>

      {/* Edit Modal (for Notification edits) */}
      <Modal
        open={notifModalOpen}
        onClose={() => { setNotifModalOpen(false); setEditNotif(null) }}
        title="Edit Notification"
        width="max-w-xl"
      >
        <NotificationForm
          notification={editNotif}
          onSuccess={() => { setNotifModalOpen(false); setEditNotif(null); fetchData() }}
          onCancel={() => { setNotifModalOpen(false); setEditNotif(null) }}
        />
      </Modal>

      {/* Archive Confirmation Modal */}
      <Modal open={!!archiveTarget} onClose={() => setArchiveTarget(null)} title="Archive Exam Post">
        <p className="text-[#5B6880] text-sm mb-2 font-medium">
          Archive <span className="font-bold text-[#0F1C30]">{archiveTarget?.title}</span> instead of deleting?
        </p>
        <p className="text-xs text-amber-700 mb-6">
          The page will stay live at its URL with an <strong>Expired</strong> badge on top, and will be removed from the sitemap.
        </p>
        <div className="flex justify-end gap-3">
          <Button variant="secondary" onClick={() => setArchiveTarget(null)}>Cancel</Button>
          <Button variant="primary" onClick={handleArchiveExam} disabled={archiveLoading}>
            {archiveLoading ? 'Archiving…' : 'Archive Post'}
          </Button>
        </div>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal open={!!deleteTarget} onClose={() => setDeleteTarget(null)} title="Delete Listing">
        <p className="text-[#5B6880] text-sm mb-2 font-medium">
          Are you sure you want to delete: <span className="font-bold text-[#0F1C30]">{deleteTarget?.title}</span>?
        </p>
        <p className="text-xs text-red-500 mb-6">
          This action will permanently delete this {deleteTarget?.source} record.
        </p>
        <div className="flex justify-end gap-3">
          <Button variant="secondary" onClick={() => setDeleteTarget(null)}>Cancel</Button>
          <Button variant="danger" onClick={handleDelete} disabled={deleteLoading}>
            {deleteLoading ? 'Deleting…' : 'Delete'}
          </Button>
        </div>
      </Modal>

      {/* Bulk Delete Confirmation Modal */}
      <Modal open={bulkDeleteOpen} onClose={() => setBulkDeleteOpen(false)} title="Delete Selected Expired Posts">
        <p className="text-[#5B6880] text-sm mb-2 font-medium">
          Are you sure you want to permanently delete <span className="font-bold text-[#0F1C30]">{selectedIds.length}</span> selected expired post{selectedIds.length !== 1 ? 's' : ''}?
        </p>
        <p className="text-xs text-red-500 mb-6">
          This action cannot be undone and will remove these posts from the public website as well.
        </p>
        <div className="flex justify-end gap-3">
          <Button variant="secondary" onClick={() => setBulkDeleteOpen(false)}>Cancel</Button>
          <Button variant="danger" onClick={handleBulkDelete} disabled={bulkDeleteLoading}>
            {bulkDeleteLoading ? 'Deleting…' : `Delete ${selectedIds.length} Post${selectedIds.length !== 1 ? 's' : ''}`}
          </Button>
        </div>
      </Modal>

      {/* Social Media Share / Copy Modal */}
      <SocialShareModal
        open={!!shareTarget}
        onClose={() => setShareTarget(null)}
        listing={shareTarget}
      />
    </div>
  )
}

