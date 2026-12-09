'use client'
export const dynamic = 'force-dynamic'
import { useEffect, useState, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import { FileText, Bell, TrendingUp, Clock, CheckCircle, RefreshCw, Archive } from 'lucide-react'
import { formatIndianDate, formatIndianNumber, isExamExpired } from '@/lib/formatters'
import ExamsTable from '@/components/exams/ExamsTable'

// ── Types ─────────────────────────────────────────────────────────────────────

interface Stats {
  activeExams: number
  totalExams: number
  weekNotifs: number
  closingSoon: number
  resultDeclared: number
  expiredDeletion: number
}

// ── Skeleton ──────────────────────────────────────────────────────────────────

function StatSkeleton() {
  return (
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5 flex items-center gap-4 animate-pulse">
      <div className="w-12 h-12 rounded-xl bg-gray-100 flex-shrink-0" />
      <div className="space-y-2">
        <div className="h-3 bg-gray-100 rounded w-24" />
        <div className="h-7 bg-gray-200 rounded w-16" />
      </div>
    </div>
  )
}

// ── Main Dashboard & Listings Page ─────────────────────────────────────────────

export default function DashboardPage() {
  const supabase = createClient()
  const [stats, setStats] = useState<Stats | null>(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [lastRefreshed, setLastRefreshed] = useState<Date>(new Date())
  const [activeSection, setActiveSection] = useState<'normal' | 'deletion'>('normal')

  const fetchStats = useCallback(async (showRefreshing = false) => {
    if (showRefreshing) setRefreshing(true)
    else setLoading(true)

    const oneWeekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString()
    const sevenDaysAhead = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
    const today = new Date().toISOString().split('T')[0]

    const [
      allExamsMetaRes, weekNotifsRes,
      closingSoonRes, resultDeclaredRes,
    ] = await Promise.all([
      // Fetch lightweight exam fields to compute active vs expired/deletion accurately
      supabase.from('exams')
        .select('id, status, application_end'),

      // Notifications posted in last 7 days
      supabase.from('notifications')
        .select('id', { count: 'exact', head: true })
        .gte('published_at', oneWeekAgo),

      // Closing in next 7 days
      supabase.from('exams')
        .select('id', { count: 'exact', head: true })
        .in('status', ['active', 'upcoming'])
        .lte('application_end', sevenDaysAhead)
        .gte('application_end', today),

      // Results declared
      supabase.from('exams')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'result_declared'),
    ])

    const examRows = allExamsMetaRes.data ?? []
    const expiredDeletion = examRows.filter(e => isExamExpired(e)).length
    const activeExams = examRows.filter(
      e => !isExamExpired(e) && (e.status === 'active' || e.status === 'upcoming')
    ).length

    setStats({
      activeExams,
      totalExams: examRows.length,
      weekNotifs: weekNotifsRes.count ?? 0,
      closingSoon: closingSoonRes.count ?? 0,
      resultDeclared: resultDeclaredRes.count ?? 0,
      expiredDeletion,
    })

    setLastRefreshed(new Date())
    setLoading(false)
    setRefreshing(false)
  }, [])

  useEffect(() => { fetchStats() }, [fetchStats])

  // Refetch on window focus
  useEffect(() => {
    const onFocus = () => fetchStats(true)
    window.addEventListener('focus', onFocus)
    return () => window.removeEventListener('focus', onFocus)
  }, [fetchStats])

  const cards = stats
    ? [
      { label: 'Live Open Exams', value: stats.activeExams, icon: FileText, color: 'text-emerald-600', light: 'bg-emerald-50', section: 'normal' as const },
      { label: 'Notifications (7d)', value: stats.weekNotifs, icon: Bell, color: 'text-orange-600', light: 'bg-orange-50', section: 'normal' as const },
      { label: 'Closing Soon (7d)', value: stats.closingSoon, icon: Clock, color: 'text-amber-600', light: 'bg-amber-50', section: 'normal' as const },
      { label: 'Total Exam Posts', value: stats.totalExams, icon: TrendingUp, color: 'text-[#1A3C6E]', light: 'bg-[#EEF2F8]', section: 'normal' as const },
      { label: 'Results Declared', value: stats.resultDeclared, icon: CheckCircle, color: 'text-purple-600', light: 'bg-purple-50', section: 'normal' as const },
      { label: 'Archived / Expired', value: stats.expiredDeletion, icon: Archive, color: 'text-amber-700', light: 'bg-amber-50', section: 'deletion' as const },
    ]
    : []

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-[#0F1C30] font-bold text-xl sm:text-2xl">Dashboard &amp; Job Listings</h1>
          <p className="text-[#5B6880] text-xs sm:text-sm mt-1">
            Unified management for all JobAlert posts &amp; system metrics — {formatIndianDate(new Date())}
          </p>
        </div>
        <button
          onClick={() => fetchStats(true)}
          disabled={refreshing}
          className="flex items-center gap-2 text-xs font-semibold text-[#5B6880] hover:text-[#1A3C6E] border border-gray-200 bg-white rounded-lg px-3 py-2 transition-colors disabled:opacity-50 shadow-xs"
        >
          <RefreshCw size={13} className={refreshing ? 'animate-spin' : ''} />
          {refreshing ? 'Refreshing…' : `Refreshed ${lastRefreshed.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}`}
        </button>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        {loading
          ? [1, 2, 3, 4, 5, 6].map(i => <StatSkeleton key={i} />)
          : cards.map(({ label, value, icon: Icon, color, light, section }) => (
            <button
              key={label}
              type="button"
              onClick={() => setActiveSection(section)}
              className={`bg-white rounded-xl border shadow-sm p-4 flex items-center gap-3.5 text-left transition-all cursor-pointer hover:shadow-md ${section === 'deletion' && activeSection === 'deletion'
                  ? 'border-amber-300 ring-2 ring-amber-100'
                  : 'border-gray-100 hover:border-gray-200'
                }`}
            >
              <div className={`w-11 h-11 rounded-xl ${light} flex items-center justify-center flex-shrink-0`}>
                <Icon size={20} className={color} />
              </div>
              <div className="min-w-0">
                <p className="text-[#5B6880] text-[11px] font-semibold truncate">{label}</p>
                <p className="text-[#0F1C30] font-bold text-xl mt-0.5">{formatIndianNumber(value)}</p>
              </div>
            </button>
          ))
        }
      </div>

      {/* Unified Listings with Normal & Deletion Sections */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 sm:p-6">
        <ExamsTable
          section={activeSection}
          onSectionChange={setActiveSection}
          onDataChange={() => fetchStats(true)}
        />
      </div>
    </div>
  )
}
