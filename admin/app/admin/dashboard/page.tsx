'use client'
export const dynamic = 'force-dynamic'
import { useEffect, useState, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import { FileText, Bell, TrendingUp, Clock, CheckCircle, RefreshCw, Trash2 } from 'lucide-react'
import { formatIndianDate, formatIndianNumber } from '@/lib/formatters'
import ExamsTable from '@/components/exams/ExamsTable'

// ── Types ─────────────────────────────────────────────────────────────────────

interface Stats {
  activeExams: number
  totalExams: number
  weekNotifs: number
  closingSoon: number
  resultDeclared: number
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
  const [deletionLogs, setDeletionLogs] = useState<any[]>([])

  const fetchStats = useCallback(async (showRefreshing = false) => {
    if (showRefreshing) setRefreshing(true)
    else setLoading(true)

    const oneWeekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString()
    const sevenDaysAhead = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
    const today = new Date().toISOString().split('T')[0]

    const [
      activeExamsRes, totalExamsRes, weekNotifsRes,
      closingSoonRes, resultDeclaredRes,
      deletionLogsRes,
    ] = await Promise.all([
      // Active Exams: count 'active' AND 'upcoming'
      supabase.from('exams')
        .select('id', { count: 'exact', head: true })
        .in('status', ['active', 'upcoming']),

      // Total exams
      supabase.from('exams')
        .select('id', { count: 'exact', head: true }),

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

      // Auto-deleted post logs
      supabase.from('deletion_logs')
        .select('*')
        .order('deleted_at', { ascending: false })
        .limit(5),
    ])

    setStats({
      activeExams:    activeExamsRes.count  ?? 0,
      totalExams:     totalExamsRes.count   ?? 0,
      weekNotifs:     weekNotifsRes.count   ?? 0,
      closingSoon:    closingSoonRes.count  ?? 0,
      resultDeclared: resultDeclaredRes.count ?? 0,
    })

    setDeletionLogs(deletionLogsRes?.data ?? [])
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
      { label: 'Live Open Exams',             value: stats.activeExams,    icon: FileText,   color: 'text-emerald-600', light: 'bg-emerald-50' },
      { label: 'Notifications (7d)',           value: stats.weekNotifs,     icon: Bell,       color: 'text-orange-600',  light: 'bg-orange-50' },
      { label: 'Closing Soon (7d)',            value: stats.closingSoon,    icon: Clock,      color: 'text-red-600',     light: 'bg-red-50' },
      { label: 'Total Exam Posts',             value: stats.totalExams,     icon: TrendingUp, color: 'text-[#1A3C6E]',   light: 'bg-[#EEF2F8]' },
      { label: 'Results Declared',             value: stats.resultDeclared, icon: CheckCircle,color: 'text-purple-600',  light: 'bg-purple-50' },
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
          : cards.map(({ label, value, icon: Icon, color, light }) => (
            <div key={label} className="bg-white rounded-xl border border-gray-100 shadow-sm p-4 flex items-center gap-3.5">
              <div className={`w-11 h-11 rounded-xl ${light} flex items-center justify-center flex-shrink-0`}>
                <Icon size={20} className={color} />
              </div>
              <div className="min-w-0">
                <p className="text-[#5B6880] text-[11px] font-semibold truncate">{label}</p>
                <p className="text-[#0F1C30] font-bold text-xl mt-0.5">{formatIndianNumber(value)}</p>
              </div>
            </div>
          ))
        }
      </div>

      {/* Auto-deleted job posts notification banner */}
      {deletionLogs.length > 0 && (
        <div className="bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-200/80 rounded-2xl p-4 sm:p-5 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Trash2 size={16} className="text-amber-700" />
              <h3 className="font-bold text-sm text-amber-950">Auto-Deleted Job Posts (+10 Days Post Deadline)</h3>
            </div>
            <span className="text-[11px] font-bold bg-amber-200/60 text-amber-900 px-2.5 py-0.5 rounded-full">
              {deletionLogs.length} recent
            </span>
          </div>
          <div className="space-y-2">
            {deletionLogs.map((log) => (
              <div key={log.id} className="bg-white/90 border border-amber-100 rounded-xl p-3 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 shadow-xs">
                <div>
                  <p className="font-bold text-[#0F1C30]">{log.exam_title}</p>
                  <p className="text-[#5B6880] text-[11px] mt-0.5">
                    ℹ️ Post was automatically deleted 10 days after last date ({log.application_end || 'N/A'})
                  </p>
                </div>
                <span className="text-[10px] font-medium text-amber-700 whitespace-nowrap bg-amber-50 px-2 py-1 rounded-md border border-amber-200/50">
                  Deleted {formatIndianDate(log.deleted_at)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Full Interactive Listings Table */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 sm:p-6">
        <ExamsTable />
      </div>
    </div>
  )
}
