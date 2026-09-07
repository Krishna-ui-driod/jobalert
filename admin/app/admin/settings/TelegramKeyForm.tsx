'use client'

import { useState, useEffect } from 'react'
import {
  Send,
  Check,
  AlertCircle,
  Eye,
  EyeOff,
  ShieldCheck,
  RefreshCw,
  Plus,
  Trash2,
  Radio,
  CheckCircle2,
  XCircle,
} from 'lucide-react'

interface ChannelItem {
  id: string
  name: string
  chatId: string
  enabled: boolean
  testing?: boolean
  testStatus?: { ok: boolean; message: string } | null
}

export default function TelegramKeyForm() {
  const [botToken, setBotToken] = useState('')
  const [maskedToken, setMaskedToken] = useState('')
  const [hasSavedToken, setHasSavedToken] = useState(false)
  const [showToken, setShowToken] = useState(false)
  const [channels, setChannels] = useState<ChannelItem[]>([
    { id: '1', name: 'Job Alerts (Primary)', chatId: '-1001836454071', enabled: true },
    { id: '2', name: 'Jobalert.tech (Secondary)', chatId: '-1003858978389', enabled: true },
  ])
  const [loading, setLoading] = useState(false)
  const [broadcasting, setBroadcasting] = useState(false)
  const [success, setSuccess] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [broadcastResult, setBroadcastResult] = useState<{ success: boolean; message: string } | null>(null)

  useEffect(() => {
    async function loadSettings() {
      try {
        const res = await fetch('/api/settings/ai')
        const json = await res.json()
        if (json.success && json.data) {
          if (json.data.telegram_bot_token_masked) {
            setMaskedToken(json.data.telegram_bot_token_masked)
            setHasSavedToken(true)
          }
          if (json.data.telegram_chat_id) {
            const rawIds: string[] = json.data.telegram_chat_id
              .split(/[,;\n\r|]+/)
              .map((id: string) => id.trim())
              .filter(Boolean)

            if (rawIds.length > 0) {
              setChannels(
                rawIds.map((id: string, idx: number) => ({
                  id: String(idx + 1),
                  name: idx === 0 ? 'Primary Channel' : `Channel ${idx + 1}`,
                  chatId: id,
                  enabled: true,
                }))
              )
            }
          }
        }
      } catch (err) {
        console.warn('[TelegramKeyForm] Error fetching telegram settings:', err)
      }
    }
    loadSettings()
  }, [])

  const handleAddChannel = () => {
    setChannels((prev) => [
      ...prev,
      {
        id: String(Date.now()),
        name: `Channel ${prev.length + 1}`,
        chatId: '',
        enabled: true,
      },
    ])
  }

  const handleRemoveChannel = (id: string) => {
    setChannels((prev) => prev.filter((c) => c.id !== id))
  }

  const handleUpdateChannel = (id: string, field: keyof ChannelItem, value: any) => {
    setChannels((prev) =>
      prev.map((c) => (c.id === id ? { ...c, [field]: value, testStatus: null } : c))
    )
  }

  const handleTestSingleChannel = async (channel: ChannelItem) => {
    if (!channel.chatId.trim()) return

    setChannels((prev) =>
      prev.map((c) => (c.id === channel.id ? { ...c, testing: true, testStatus: null } : c))
    )

    try {
      const res = await fetch('/api/telegram-broadcast/test-channel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chatId: channel.chatId.trim(),
          token: botToken.trim() || undefined,
        }),
      })

      const json = await res.json()
      setChannels((prev) =>
        prev.map((c) =>
          c.id === channel.id
            ? {
                ...c,
                testing: false,
                name: json.chatTitle && c.name.startsWith('Channel ') ? json.chatTitle : c.name,
                testStatus: {
                  ok: json.ok,
                  message: json.ok ? json.description || 'Verified' : json.error || 'Connection failed',
                },
              }
            : c
        )
      )
    } catch (err: any) {
      setChannels((prev) =>
        prev.map((c) =>
          c.id === channel.id
            ? {
                ...c,
                testing: false,
                testStatus: { ok: false, message: err.message || 'Network error' },
              }
            : c
        )
      )
    }
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)
    setSuccess(null)
    setBroadcastResult(null)

    // Collect all enabled channels
    const activeChatIds = channels
      .filter((c) => c.enabled && c.chatId.trim().length > 0)
      .map((c) => c.chatId.trim())

    try {
      const res = await fetch('/api/settings/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          telegram_bot_token: botToken.trim() || (hasSavedToken ? maskedToken : ''),
          telegram_chat_id: activeChatIds.join(', '),
        }),
      })

      const json = await res.json()
      if (!res.ok || !json.success) throw new Error(json.error || 'Failed to save Telegram settings')

      setSuccess(`✅ Telegram settings saved! ${activeChatIds.length} active channel(s) configured.`)
      if (botToken.trim()) {
        setMaskedToken(`${botToken.slice(0, 6)}••••••••${botToken.slice(-4)}`)
        setHasSavedToken(true)
        setBotToken('')
      }
    } catch (err: any) {
      setError(err.message || 'Failed to save Telegram settings')
    } finally {
      setLoading(false)
      setTimeout(() => setSuccess(null), 5000)
    }
  }

  const handleBroadcastTest = async () => {
    setBroadcasting(true)
    setError(null)
    setSuccess(null)
    setBroadcastResult(null)

    try {
      const res = await fetch('/api/telegram-broadcast', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contentType: 'test',
          notification: {
            title: 'JobAlert Multi-Channel Live Broadcast Test',
            type: 'result',
            action_link: 'https://jobalety.me',
          },
        }),
      })

      const json = await res.json()
      if (res.ok && json.results && Array.isArray(json.results)) {
        const details = json.results
          .map((r: any) => `${r.chatId}: ${r.ok ? '✅ Delivered' : '❌ ' + (r.description || 'Failed')}`)
          .join(' | ')

        if (json.allOk) {
          setBroadcastResult({
            success: true,
            message: `✅ Test alert delivered to all ${json.total} active channel(s): ${details}`,
          })
        } else if (json.ok) {
          setBroadcastResult({
            success: false,
            message: `⚠️ Partial Delivery (${json.sent}/${json.total} channels reached): ${details}`,
          })
        } else {
          setBroadcastResult({
            success: false,
            message: `❌ Failed to broadcast to channels: ${details}`,
          })
        }
      } else if (res.ok && json.ok) {
        setBroadcastResult({ success: true, message: '✅ Test message sent to your Telegram channel!' })
      } else {
        setBroadcastResult({
          success: false,
          message: json.error || json.description || 'Failed to deliver broadcast.',
        })
      }
    } catch (err: any) {
      setBroadcastResult({ success: false, message: err.message || 'Network error broadcasting to Telegram.' })
    } finally {
      setBroadcasting(false)
    }
  }

  const inputCls =
    'w-full border border-gray-200 rounded-lg px-3 py-2 text-xs sm:text-sm text-[#0F1C30] outline-none focus:border-[#1A3C6E] focus:ring-2 focus:ring-[#1A3C6E]/10 transition-all font-mono'

  return (
    <div className="bg-white rounded-2xl border border-sky-100 shadow-sm p-5 sm:p-7 space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-3 border-b border-gray-100 pb-4">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center flex-shrink-0">
            <Send size={18} />
          </div>
          <div>
            <h2 className="font-bold text-[#0F1C30] text-base sm:text-lg">
              Telegram Channel Control Center
            </h2>
            <p className="text-xs text-[#5B6880] mt-0.5">
              Manage, test, and broadcast alerts across multiple Telegram channels simultaneously.
            </p>
          </div>
        </div>

        {hasSavedToken && (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 rounded-full">
            <ShieldCheck size={13} /> Bot Connected
          </span>
        )}
      </div>

      {/* Alerts */}
      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 text-xs px-4 py-3 rounded-xl flex items-center gap-2">
          <AlertCircle size={15} className="flex-shrink-0" /> {error}
        </div>
      )}

      {success && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs px-4 py-3 rounded-xl flex items-center gap-2 font-medium">
          <Check size={15} className="flex-shrink-0 text-emerald-600" /> {success}
        </div>
      )}

      {broadcastResult && (
        <div
          className={`border text-xs px-4 py-3 rounded-xl flex items-start gap-2 ${
            broadcastResult.success
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          {broadcastResult.success ? (
            <Check size={16} className="text-emerald-600 flex-shrink-0 mt-0.5" />
          ) : (
            <AlertCircle size={16} className="text-red-600 flex-shrink-0 mt-0.5" />
          )}
          <span className="leading-relaxed">{broadcastResult.message}</span>
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-6">
        {/* Bot Token */}
        <div>
          <label className="block text-xs font-bold text-[#0F1C30] uppercase tracking-wider mb-1.5">
            Telegram Bot Token
          </label>
          <div className="relative">
            <input
              type={showToken ? 'text' : 'password'}
              className={inputCls}
              value={botToken}
              onChange={(e) => setBotToken(e.target.value)}
              placeholder={
                hasSavedToken
                  ? `Saved: ${maskedToken} (Leave blank to keep current)`
                  : '8814717040:AAEk9Q3HtzZjn9p-smtvDLK-vBkxh22SNiM'
              }
            />
            <button
              type="button"
              onClick={() => setShowToken(!showToken)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 p-1 cursor-pointer"
            >
              {showToken ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
          <p className="text-[11px] text-[#5B6880] mt-1">
            Bot: <b>@jobalertmasterbot</b> — Add this bot as an Admin in your channels with &ldquo;Post Messages&rdquo; permission.
          </p>
        </div>

        {/* Channel List */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <label className="block text-xs font-bold text-[#0F1C30] uppercase tracking-wider">
              Connected Channels &amp; Groups ({channels.length})
            </label>
            <button
              type="button"
              onClick={handleAddChannel}
              className="inline-flex items-center gap-1 text-xs font-bold text-[#1A3C6E] hover:text-[#FF7A00] transition-colors cursor-pointer"
            >
              <Plus size={14} /> Add Channel
            </button>
          </div>

          <div className="space-y-3">
            {channels.map((channel, idx) => (
              <div
                key={channel.id}
                className={`p-3.5 sm:p-4 rounded-xl border transition-all ${
                  channel.enabled
                    ? 'bg-[#F8FAFC] border-gray-200/80 shadow-xs'
                    : 'bg-gray-50/60 border-gray-200 opacity-60'
                }`}
              >
                <div className="flex items-start sm:items-center justify-between gap-2 flex-wrap mb-2.5">
                  <div className="flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-[#1A3C6E] text-white text-[10px] font-bold flex items-center justify-center">
                      {idx + 1}
                    </span>
                    <input
                      type="text"
                      value={channel.name}
                      onChange={(e) => handleUpdateChannel(channel.id, 'name', e.target.value)}
                      placeholder="Channel Label (e.g. Job Alerts)"
                      className="text-xs sm:text-sm font-bold text-[#0F1C30] bg-transparent outline-none border-b border-dashed border-gray-300 focus:border-[#1A3C6E]"
                    />
                  </div>

                  <div className="flex items-center gap-2">
                    <label className="inline-flex items-center gap-1.5 cursor-pointer text-xs font-medium text-[#5B6880]">
                      <input
                        type="checkbox"
                        checked={channel.enabled}
                        onChange={(e) => handleUpdateChannel(channel.id, 'enabled', e.target.checked)}
                        className="rounded text-[#1A3C6E] focus:ring-0"
                      />
                      Active
                    </label>

                    {channels.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveChannel(channel.id)}
                        className="p-1 text-gray-400 hover:text-red-600 transition-colors cursor-pointer"
                        title="Remove Channel"
                      >
                        <Trash2 size={15} />
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-center">
                  <div className="sm:col-span-2">
                    <input
                      type="text"
                      className={inputCls}
                      value={channel.chatId}
                      onChange={(e) => handleUpdateChannel(channel.id, 'chatId', e.target.value)}
                      placeholder="e.g. -1001836454071 or @YourChannel"
                    />
                  </div>

                  <div>
                    <button
                      type="button"
                      onClick={() => handleTestSingleChannel(channel)}
                      disabled={channel.testing || !channel.chatId.trim()}
                      className="w-full inline-flex items-center justify-center gap-1.5 bg-white hover:bg-gray-100 text-[#0F1C30] font-semibold text-xs px-3 py-2 rounded-lg border border-gray-200 transition-colors disabled:opacity-50 cursor-pointer shadow-2xs"
                    >
                      {channel.testing ? (
                        <RefreshCw size={13} className="animate-spin text-[#1A3C6E]" />
                      ) : (
                        <Radio size={13} className="text-sky-600" />
                      )}
                      {channel.testing ? 'Testing…' : 'Test Connection'}
                    </button>
                  </div>
                </div>

                {/* Test status banner */}
                {channel.testStatus && (
                  <div
                    className={`mt-2.5 text-[11px] px-3 py-1.5 rounded-lg flex items-center gap-1.5 ${
                      channel.testStatus.ok
                        ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                        : 'bg-red-50 text-red-800 border border-red-200'
                    }`}
                  >
                    {channel.testStatus.ok ? (
                      <CheckCircle2 size={13} className="text-emerald-600 flex-shrink-0" />
                    ) : (
                      <XCircle size={13} className="text-red-600 flex-shrink-0" />
                    )}
                    <span>{channel.testStatus.message}</span>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="pt-4 border-t border-gray-100 flex items-center justify-between flex-wrap gap-3">
          <button
            type="button"
            onClick={handleBroadcastTest}
            disabled={broadcasting}
            className="inline-flex items-center gap-1.5 bg-gray-100 hover:bg-gray-200 text-[#0F1C30] font-bold text-xs px-4 py-2.5 rounded-xl transition-colors border border-gray-200 disabled:opacity-50 cursor-pointer"
          >
            <Send size={13} />
            {broadcasting ? 'Broadcasting Test…' : 'Send Test to All Channels'}
          </button>

          <button
            type="submit"
            disabled={loading}
            className="bg-[#1A3C6E] hover:bg-[#FF7A00] text-white font-bold text-xs px-6 py-2.5 rounded-xl transition-all shadow-sm disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
          >
            {loading ? <RefreshCw size={14} className="animate-spin" /> : <Check size={14} />}
            Save Channels &amp; Settings
          </button>
        </div>
      </form>
    </div>
  )
}
