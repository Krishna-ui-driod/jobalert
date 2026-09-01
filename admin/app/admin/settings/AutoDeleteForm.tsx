'use client'

import { useState, useEffect } from 'react'
import { Trash2, RefreshCw, Check, AlertCircle, Eye, ShieldAlert } from 'lucide-react'

interface PreviewExam {
  id: string
  title: string
  reason: string
}

export default function AutoDeleteForm() {
  const [enabled, setEnabled] = useState(false)
  const [days, setDays] = useState(70)
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [running, setRunning] = useState(false)
  const [success, setSuccess] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [preview, setPreview] = useState<PreviewExam[] | null>(null)
  const [previewStats, setPreviewStats] = useState<{ total: number; would_delete: number } | null>(null)
  const [lastResult, setLastResult] = useState<{ deleted: number; exams: any[] } | null>(null)

  useEffect(() => {
    async function load() {
      setLoading(true)
      try {
        const res = await fetch('/api/settings/ai')
        const json = await res.json()
        if (json.success && json.data) {
          setEnabled(json.data.auto_delete_enabled ?? false)
          setDays(json.data.auto_delete_days ?? 70)
        }
      } catch {}
      setLoading(false)
    }
    load()
  }, [])

  const handleSave = async () => {
    setSaving(true)
    setError(null)
    setSuccess(null)
    try {
      const res = await fetch('/api/cleanup-exams', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ auto_delete_enabled: enabled, auto_delete_days: days }),
      })
      const json = await res.json()
      if (!res.ok || !json.ok) throw new Error(json.error || 'Save failed')
      setSuccess('Auto-delete settings saved successfully.')
      setTimeout(() => setSuccess(null), 4000)
    } catch (err: any) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  const handlePreview = async () => {
    setLoading(true)
    setError(null)
    setPreview(null)
    try {
      const res = await fetch('/api/cleanup-exams')
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'Preview failed')
      setPreview(json.preview)
      setPreviewStats({ total: json.total_exams, would_delete: json.would_delete })
    } catch (err: any) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const handleRunNow = async () => {
    if (!confirm(`Delete ${previewStats?.would_delete ?? '?'} exams permanently? This cannot be undone.`)) return
    setRunning(true)
    setError(null)
    setLastResult(null)
    try {
      const res = await fetch('/api/cleanup-exams', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ force: true }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'Deletion failed')
      setLastResult({ deleted: json.deleted, exams: json.exams ?? [] })
      setPreview(null)
      setPreviewStats(null)
    } catch (err: any) {
      setError(err.message)
    } finally {
      setRunning(false)
    }
  }

  if (loading && !previewStats) {
    return (
      <div className="bg-white rounded-2xl border border-red-100 shadow-sm p-6 animate-pulse">
        <div className="h-4 bg-gray-100 rounded w-48 mb-2" />
        <div className="h-3 bg-gray-50 rounded w-72" />
      </div>
    )
  }

  return (
    <div className="bg-white rounded-2xl border border-red-100 shadow-sm p-5 sm:p-7 space-y-5">
      {/* Header */}
      <div className="flex items-start justify-between gap-3 border-b border-gray-100 pb-4">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-red-50 text-red-500 flex items-center justify-center flex-shrink-0">
            <Trash2 size={17} />
          </div>
          <div>
            <h2 className="font-bold text-[#0F1C30] text-base sm:text-lg">Auto-Delete Expired Posts</h2>
            <p className="text-xs text-[#5B6880] mt-0.5">
              Automatically delete exam posts older than N days. Posts with no application end date are deleted based on creation date.
            </p>
          </div>
        </div>
        {/* Master ON/OFF Toggle */}
        <button
          type="button"
          onClick={() => setEnabled(v => !v)}
          className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 transition-colors duration-200 focus:outline-none ${
            enabled ? 'bg-red-500 border-red-500' : 'bg-gray-200 border-gray-200'
          }`}
          title={enabled ? 'Auto-delete ON — click to disable' : 'Auto-delete OFF — click to enable'}
        >
          <span className={`inline-block h-5 w-5 rounded-full bg-white shadow transform transition-transform duration-200 ${enabled ? 'translate-x-5' : 'translate-x-0'}`} />
        </button>
      </div>

      {/* Alerts */}
      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 text-xs px-4 py-3 rounded-xl flex items-center gap-2">
          <AlertCircle size={14} /> {error}
        </div>
      )}
      {success && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs px-4 py-3 rounded-xl flex items-center gap-2">
          <Check size={14} /> {success}
        </div>
      )}
      {lastResult && (
        <div className="bg-orange-50 border border-orange-200 text-orange-800 text-xs px-4 py-3 rounded-xl space-y-1">
          <p className="font-bold">🗑️ Deleted {lastResult.deleted} exam{lastResult.deleted !== 1 ? 's' : ''}</p>
          {lastResult.exams.map((e: any) => (
            <p key={e.id} className="pl-3 border-l border-orange-300">• {e.title} — {e.reason}</p>
          ))}
        </div>
      )}

      {/* Settings Row */}
      <div className="flex flex-wrap items-end gap-4">
        <div>
          <label className="block text-xs font-bold text-[#0F1C30] uppercase tracking-wider mb-1.5">
            Delete after (days)
          </label>
          <input
            type="number"
            min={1}
            max={365}
            value={days}
            onChange={e => setDays(Number(e.target.value))}
            className="w-28 border border-gray-200 rounded-lg px-3 py-2 text-sm text-[#0F1C30] outline-none focus:border-red-400 focus:ring-2 focus:ring-red-100 transition-all"
          />
        </div>
        <div className="text-xs text-[#5B6880] max-w-xs">
          <p>
            <span className="font-semibold">Rule 1:</span> Posts where <code className="bg-gray-100 px-1 rounded">auto_delete_at</code> has passed are always deleted.
          </p>
          <p className="mt-1">
            <span className="font-semibold">Rule 2:</span> Posts with <span className="text-red-600 font-semibold">no application end date</span> (AI didn't extract it) are deleted after <strong>{days} days</strong> from creation.
          </p>
        </div>
      </div>

      {!enabled && (
        <div className="flex items-start gap-2 bg-amber-50 border border-amber-200 text-amber-800 text-xs px-4 py-3 rounded-xl">
          <ShieldAlert size={14} className="flex-shrink-0 mt-0.5" />
          <span>Auto-delete is <strong>OFF</strong>. Toggle above to enable scheduled cleanup. You can still run it manually even when OFF.</span>
        </div>
      )}

      {/* Preview Panel */}
      {preview && (
        <div className="border border-red-100 rounded-xl overflow-hidden">
          <div className="bg-red-50 px-4 py-2 flex items-center justify-between">
            <span className="text-xs font-bold text-red-700">
              Preview: {previewStats?.would_delete} of {previewStats?.total} posts would be deleted
            </span>
            <button onClick={() => setPreview(null)} className="text-red-400 hover:text-red-600 text-xs">✕ Close</button>
          </div>
          <div className="max-h-52 overflow-y-auto divide-y divide-red-50">
            {preview.length === 0 ? (
              <p className="text-xs text-[#5B6880] px-4 py-3">✅ No posts match deletion criteria right now.</p>
            ) : (
              preview.map(e => (
                <div key={e.id} className="px-4 py-2.5">
                  <p className="text-xs font-semibold text-[#0F1C30] truncate">{e.title}</p>
                  <p className="text-[11px] text-red-500 mt-0.5">{e.reason}</p>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Action Buttons */}
      <div className="flex items-center justify-between flex-wrap gap-3 pt-2 border-t border-gray-100">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handlePreview}
            disabled={loading}
            className="inline-flex items-center gap-1.5 bg-gray-100 hover:bg-gray-200 text-[#0F1C30] font-bold text-xs px-4 py-2.5 rounded-xl transition-colors border border-gray-200 disabled:opacity-50 cursor-pointer"
          >
            {loading ? <RefreshCw size={13} className="animate-spin" /> : <Eye size={13} />}
            Preview What Would Be Deleted
          </button>

          {preview && preview.length > 0 && (
            <button
              type="button"
              onClick={handleRunNow}
              disabled={running}
              className="inline-flex items-center gap-1.5 bg-red-500 hover:bg-red-600 text-white font-bold text-xs px-4 py-2.5 rounded-xl transition-colors disabled:opacity-50 cursor-pointer"
            >
              {running ? <RefreshCw size={13} className="animate-spin" /> : <Trash2 size={13} />}
              {running ? 'Deleting…' : `Delete ${preview.length} Posts Now`}
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="bg-[#1A3C6E] hover:bg-[#FF7A00] text-white font-bold text-xs px-6 py-2.5 rounded-xl transition-all shadow-sm disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
        >
          {saving ? <RefreshCw size={14} className="animate-spin" /> : <Check size={14} />}
          Save Settings
        </button>
      </div>
    </div>
  )
}
