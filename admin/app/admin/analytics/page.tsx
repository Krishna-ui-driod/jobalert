'use client'

export const dynamic = 'force-dynamic'

import { useEffect, useState, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import {
  TrendingUp,
  Eye,
  Users,
  Calendar,
  Clock,
  RefreshCw,
  Globe,
  Flame,
  Activity,
  ArrowUpRight,
} from 'lucide-react'
import { formatIndianDate, formatIndianNumber, formatRelativeTime } from '@/lib/formatters'
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts'

interface AnalyticsStats {
  totalVisits: number
  uniqueToday: number
  uniqueWeek: number
  uniqueMonth: number
  pageviewsToday: number
  pageviewsWeek: number
  pageviewsMonth: number
}

interface TopPage {
  path: string
  totalVisits: number
  uniqueVisitors: number
}

interface DailyTrend {
  date: string
  pageviews: number
  uniqueVisitors: number
}

interface RecentVisit {
  id: string
  path: string
  session_id: string
  visited_at: string
}

export default function AnalyticsPage() {
  const supabase = createClient()
  const [stats, setStats] = useState<AnalyticsStats | null>(null)
  const [topPages, setTopPages] = useState<TopPage[]>([])
  const [dailyTrends, setDailyTrends] = useState<DailyTrend[]>([])
  const [recentVisits, setRecentVisits] = useState<RecentVisit[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [lastRefreshed, setLastRefreshed] = useState<Date>(new Date())

  const fetchAnalytics = useCallback(async (showRefreshing = false) => {
    if (showRefreshing) setRefreshing(true)
    else setLoading(true)

    try {
      const now = new Date()
      const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString()
      const weekStart = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString()
      const monthStart = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString()

      // Fetch Recent 1000 Visits for aggregation (client-side aggregation avoids complex RPC functions)
      const { data: visitsData, count: totalCount } = await supabase
        .from('page_visits')
        .select('*', { count: 'exact' })
        .order('visited_at', { ascending: false })
        .limit(2000)

      const visits = visitsData || []

      // 1. Calculate Stats
      let uniqueTodaySet = new Set<string>()
      let uniqueWeekSet = new Set<string>()
      let uniqueMonthSet = new Set<string>()
      let pvToday = 0
      let pvWeek = 0
      let pvMonth = 0

      const todayTime = new Date(todayStart).getTime()
      const weekTime = new Date(weekStart).getTime()
      const monthTime = new Date(monthStart).getTime()

      // Path aggregation map
      const pathMap: Record<string, { total: number; sessions: Set<string> }> = {}
      // Daily trend map (last 30 days)
      const daysMap: Record<string, { pageviews: number; sessions: Set<string> }> = {}

      // Pre-fill last 14 days in daily map for smooth chart
      for (let i = 13; i >= 0; i--) {
        const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000)
        const dateKey = d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })
        daysMap[dateKey] = { pageviews: 0, sessions: new Set() }
      }

      visits.forEach((v) => {
        const vTime = new Date(v.visited_at).getTime()
        const dateKey = new Date(v.visited_at).toLocaleDateString('en-IN', {
          day: '2-digit',
          month: 'short',
        })

        // Filter intervals
        if (vTime >= todayTime) {
          pvToday++
          if (v.session_id) uniqueTodaySet.add(v.session_id)
        }
        if (vTime >= weekTime) {
          pvWeek++
          if (v.session_id) uniqueWeekSet.add(v.session_id)
        }
        if (vTime >= monthTime) {
          pvMonth++
          if (v.session_id) uniqueMonthSet.add(v.session_id)
        }

        // Top pages
        if (!pathMap[v.path]) {
          pathMap[v.path] = { total: 0, sessions: new Set() }
        }
        pathMap[v.path].total++
        if (v.session_id) pathMap[v.path].sessions.add(v.session_id)

        // Daily chart data
        if (daysMap[dateKey]) {
          daysMap[dateKey].pageviews++
          if (v.session_id) daysMap[dateKey].sessions.add(v.session_id)
        }
      })

      setStats({
        totalVisits: totalCount ?? visits.length,
        uniqueToday: uniqueTodaySet.size,
        uniqueWeek: uniqueWeekSet.size,
        uniqueMonth: uniqueMonthSet.size,
        pageviewsToday: pvToday,
        pageviewsWeek: pvWeek,
        pageviewsMonth: pvMonth,
      })

      // Top 10 Pages
      const sortedPaths: TopPage[] = Object.entries(pathMap)
        .map(([path, info]) => ({
          path,
          totalVisits: info.total,
          uniqueVisitors: info.sessions.size,
        }))
        .sort((a, b) => b.totalVisits - a.totalVisits)
        .slice(0, 10)

      setTopPages(sortedPaths)

      // Daily Trend Array
      const trendArray: DailyTrend[] = Object.entries(daysMap).map(([date, info]) => ({
        date,
        pageviews: info.pageviews,
        uniqueVisitors: info.sessions.size,
      }))

      setDailyTrends(trendArray)
      setRecentVisits(visits.slice(0, 12))
      setLastRefreshed(new Date())
    } catch (err) {
      console.error('Failed to load analytics:', err)
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [])

  useEffect(() => {
    fetchAnalytics()
  }, [fetchAnalytics])

  // Real-time subscription for live visit updates
  useEffect(() => {
    const channel = supabase
      .channel('realtime-page-visits')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'page_visits' }, () => {
        fetchAnalytics(true)
      })
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [fetchAnalytics])

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-[#0F1C30] font-bold text-xl sm:text-2xl flex items-center gap-2">
            <TrendingUp className="text-[#FF7A00]" /> Visitor Analytics
          </h1>
          <p className="text-[#5B6880] text-xs sm:text-sm mt-1">
            Real-time traffic metrics, unique visitors, and popular recruitment pages.
          </p>
        </div>

        <button
          onClick={() => fetchAnalytics(true)}
          disabled={refreshing}
          className="flex items-center gap-2 text-xs font-semibold text-[#5B6880] hover:text-[#1A3C6E] border border-gray-200 bg-white rounded-lg px-3 py-2 transition-colors disabled:opacity-50 shadow-xs"
        >
          <RefreshCw size={13} className={refreshing ? 'animate-spin' : ''} />
          {refreshing
            ? 'Refreshing…'
            : `Refreshed ${lastRefreshed.toLocaleTimeString('en-IN', {
                hour: '2-digit',
                minute: '2-digit',
              })}`}
        </button>
      </div>

      {/* Metrics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4 sm:p-5 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center flex-shrink-0">
            <Eye size={22} />
          </div>
          <div>
            <p className="text-[#5B6880] text-xs font-semibold">Total Visits (All Time)</p>
            <p className="text-[#0F1C30] font-bold text-2xl mt-0.5">
              {loading ? '—' : formatIndianNumber(stats?.totalVisits ?? 0)}
            </p>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-emerald-100 shadow-sm p-4 sm:p-5 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center flex-shrink-0">
            <Users size={22} />
          </div>
          <div>
            <p className="text-[#5B6880] text-xs font-semibold">Today's Unique Visitors</p>
            <div className="flex items-baseline gap-2 mt-0.5">
              <span className="text-[#0F1C30] font-bold text-2xl">
                {loading ? '—' : formatIndianNumber(stats?.uniqueToday ?? 0)}
              </span>
              <span className="text-[11px] text-emerald-700 font-semibold">
                ({formatIndianNumber(stats?.pageviewsToday ?? 0)} views)
              </span>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-indigo-100 shadow-sm p-4 sm:p-5 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center flex-shrink-0">
            <Calendar size={22} />
          </div>
          <div>
            <p className="text-[#5B6880] text-xs font-semibold">This Week (7 Days)</p>
            <div className="flex items-baseline gap-2 mt-0.5">
              <span className="text-[#0F1C30] font-bold text-2xl">
                {loading ? '—' : formatIndianNumber(stats?.uniqueWeek ?? 0)}
              </span>
              <span className="text-[11px] text-indigo-700 font-semibold">
                ({formatIndianNumber(stats?.pageviewsWeek ?? 0)} views)
              </span>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-purple-100 shadow-sm p-4 sm:p-5 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center flex-shrink-0">
            <Activity size={22} />
          </div>
          <div>
            <p className="text-[#5B6880] text-xs font-semibold">This Month (30 Days)</p>
            <div className="flex items-baseline gap-2 mt-0.5">
              <span className="text-[#0F1C30] font-bold text-2xl">
                {loading ? '—' : formatIndianNumber(stats?.uniqueMonth ?? 0)}
              </span>
              <span className="text-[11px] text-purple-700 font-semibold">
                ({formatIndianNumber(stats?.pageviewsMonth ?? 0)} views)
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Traffic Chart */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 sm:p-6">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2 className="font-bold text-[#0F1C30] text-base flex items-center gap-2">
              <Activity size={18} className="text-[#FF7A00]" /> Daily Traffic Trend (Last 14 Days)
            </h2>
            <p className="text-xs text-[#5B6880] mt-0.5">
              Pageviews vs Unique Visitors trend over time.
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs font-semibold">
            <span className="flex items-center gap-1.5 text-indigo-600">
              <span className="w-3 h-3 rounded-full bg-indigo-500 inline-block" /> Pageviews
            </span>
            <span className="flex items-center gap-1.5 text-emerald-600">
              <span className="w-3 h-3 rounded-full bg-emerald-500 inline-block" /> Unique Visitors
            </span>
          </div>
        </div>

        <div className="h-64 w-full">
          {loading ? (
            <div className="h-full w-full bg-gray-50 rounded-xl animate-pulse flex items-center justify-center text-xs text-gray-400">
              Loading Traffic Chart...
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={dailyTrends} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorPv" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#4F46E5" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#4F46E5" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="colorUv" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10B981" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#10B981" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1F5F9" />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0F1C30',
                    borderRadius: '12px',
                    color: '#fff',
                    border: 'none',
                    fontSize: '12px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="pageviews"
                  name="Pageviews"
                  stroke="#4F46E5"
                  strokeWidth={2.5}
                  fillOpacity={1}
                  fill="url(#colorPv)"
                />
                <Area
                  type="monotone"
                  dataKey="uniqueVisitors"
                  name="Unique Visitors"
                  stroke="#10B981"
                  strokeWidth={2.5}
                  fillOpacity={1}
                  fill="url(#colorUv)"
                />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Grid: Top 10 Pages & Real-time Live Log */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Top 10 Visited Pages Table */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-bold text-[#0F1C30] text-base flex items-center gap-2">
              <Flame size={18} className="text-[#FF7A00]" /> Top 10 Most Visited Pages
            </h2>
            <span className="text-xs text-[#5B6880]">Ranked by total pageviews</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-gray-100 text-[#5B6880] uppercase tracking-wider bg-gray-50/50">
                  <th className="py-2.5 px-3 rounded-l-lg">Page Path</th>
                  <th className="py-2.5 px-3 text-right">Total Visits</th>
                  <th className="py-2.5 px-3 text-right rounded-r-lg">Unique Visitors</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {loading ? (
                  [1, 2, 3, 4, 5].map((i) => (
                    <tr key={i} className="animate-pulse">
                      <td className="py-3 px-3">
                        <div className="h-3 bg-gray-100 rounded w-48" />
                      </td>
                      <td className="py-3 px-3 text-right">
                        <div className="h-3 bg-gray-100 rounded w-12 ml-auto" />
                      </td>
                      <td className="py-3 px-3 text-right">
                        <div className="h-3 bg-gray-100 rounded w-12 ml-auto" />
                      </td>
                    </tr>
                  ))
                ) : topPages.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="text-center py-8 text-[#5B6880]">
                      No page visit data recorded yet. Browse the public website to see live stats!
                    </td>
                  </tr>
                ) : (
                  topPages.map((tp, index) => (
                    <tr key={tp.path} className="hover:bg-gray-50/60 transition-colors">
                      <td className="py-3 px-3 font-mono font-medium text-[#1A3C6E] truncate max-w-xs sm:max-w-md">
                        <a
                          href={`https://jobalety.me${tp.path}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="hover:underline flex items-center gap-1.5"
                        >
                          <span className="text-[10px] font-bold text-gray-400 w-4">
                            #{index + 1}
                          </span>
                          <span className="truncate">{tp.path}</span>
                          <ArrowUpRight size={12} className="text-gray-400 flex-shrink-0" />
                        </a>
                      </td>
                      <td className="py-3 px-3 text-right font-bold text-[#0F1C30]">
                        {formatIndianNumber(tp.totalVisits)}
                      </td>
                      <td className="py-3 px-3 text-right font-semibold text-emerald-700">
                        {formatIndianNumber(tp.uniqueVisitors)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Live Recent Pageviews Feed */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-bold text-[#0F1C30] text-base flex items-center gap-2">
              <Globe size={18} className="text-indigo-600 animate-pulse" /> Live Pageviews Feed
            </h2>
            <span className="text-[10px] font-bold uppercase tracking-wider bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-md">
              Real-Time
            </span>
          </div>

          <div className="space-y-3">
            {loading ? (
              [1, 2, 3, 4].map((i) => (
                <div key={i} className="p-3 bg-gray-50 rounded-xl animate-pulse space-y-2">
                  <div className="h-3 bg-gray-200 rounded w-3/4" />
                  <div className="h-2 bg-gray-100 rounded w-1/2" />
                </div>
              ))
            ) : recentVisits.length === 0 ? (
              <p className="text-xs text-[#5B6880] text-center py-6">No recent visits recorded.</p>
            ) : (
              recentVisits.map((rv) => (
                <div
                  key={rv.id}
                  className="p-2.5 rounded-xl border border-gray-100 bg-gradient-to-r from-gray-50/50 to-white text-xs space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-semibold text-[#1A3C6E] truncate max-w-[180px]">
                      {rv.path}
                    </span>
                    <span className="text-[10px] text-gray-400 whitespace-nowrap">
                      {formatRelativeTime(rv.visited_at)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[10px] text-gray-500">
                    <span>Session: {rv.session_id.slice(0, 14)}...</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
