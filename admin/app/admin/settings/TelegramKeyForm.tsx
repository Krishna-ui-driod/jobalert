'use client'

import { useState, useEffect } from 'react'
import { Send, Check, AlertCircle, Eye, EyeOff, ShieldCheck, RefreshCw } from 'lucide-react'

export default function TelegramKeyForm() {
  const [botToken, setBotToken] = useState('')
  const [chatId, setChatId] = useState('')
  const [maskedToken, setMaskedToken] = useState('')
  const [hasSavedToken, setHasSavedToken] = useState(false)
  const [showToken, setShowToken] = useState(false)
  const [loading, setLoading] = useState(false)
  const [testing, setTesting] = useState(false)
  const [success, setSuccess] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null)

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
            setChatId(json.data.telegram_chat_id)
          }
        }
      } catch (err) {
        console.warn('[TelegramKeyForm] Error fetching telegram settings:', err)
      }
    }
    loadSettings()
  }, [])

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)
    setSuccess(null)
    setTestResult(null)

    try {
      const res = await fetch('/api/settings/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          telegram_bot_token: botToken.trim() || (hasSavedToken ? maskedToken : ''),
          telegram_chat_id: chatId.trim(),
        }),
      })

      const json = await res.json()
      if (!res.ok || !json.success) throw new Error(json.error || 'Failed to save Telegram settings')

      setSuccess('✅ Telegram credentials saved permanently! Broadcasts will use these credentials.')
      if (botToken.trim()) {
        setMaskedToken(`${botToken.slice(0, 6)}••••••••${botToken.slice(-4)}`)
        setHasSavedToken(true)
        setBotToken('')
      }
    } catch (err: any) {
      setError(err.message || 'Failed to save Telegram credentials')
    } finally {
      setLoading(false)
      setTimeout(() => setSuccess(null), 5000)
    }
  }

  const handleTestBroadcast = async () => {
    setTesting(true)
    setError(null)
    setSuccess(null)
    setTestResult(null)

    try {
      const res = await fetch('/api/telegram-broadcast', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contentType: 'test',
          notification: {
            title: 'JobAlert Telegram Multi-Channel Integration Test',
            type: 'result',
            action_link: 'https://jobalety.me',
          },
        }),
      })

      const json = await res.json()
      if (res.ok && json.results && Array.isArray(json.results)) {
        const details = json.results
          .map((r: any) => `${r.chatId}: ${r.ok ? '✅ ' + (r.description || 'Delivered') : '❌ ' + (r.description || 'Failed')}`)
          .join(' | ')

        if (json.allOk) {
          setTestResult({
            success: true,
            message: `✅ Test message delivered to all ${json.total} channel(s): ${details}`,
          })
        } else if (json.ok) {
          setTestResult({
            success: false,
            message: `⚠️ Partial Delivery (${json.sent}/${json.total} channels reached): ${details}`,
          })
        } else {
          setTestResult({
            success: false,
            message: `❌ Failed to deliver to channels: ${details}`,
          })
        }
      } else if (res.ok && (json.ok || json.status === 200)) {
        setTestResult({ success: true, message: '✅ Test message sent successfully to your Telegram channel!' })
      } else {
        setTestResult({
          success: false,
          message: json.error || json.description || 'Failed to deliver test message to Telegram.',
        })
      }
    } catch (err: any) {
      setTestResult({ success: false, message: err.message || 'Network error sending to Telegram.' })
    } finally {
      setTesting(false)
    }
  }

  const inputCls =
    'w-full border border-gray-200 rounded-lg px-3.5 py-2.5 text-sm text-[#0F1C30] outline-none focus:border-[#1A3C6E] focus:ring-2 focus:ring-[#1A3C6E]/10 transition-all font-mono'

  return (
    <div className="bg-white rounded-2xl border border-sky-100 shadow-sm p-5 sm:p-7 space-y-6">
      <div className="flex items-start justify-between gap-3 border-b border-gray-100 pb-4">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-sky-50 text-sky-600 flex items-center justify-center flex-shrink-0">
            <Send size={18} />
          </div>
          <div>
            <h2 className="font-bold text-[#0F1C30] text-base sm:text-lg">
              Telegram Broadcast Settings
            </h2>
            <p className="text-xs text-[#5B6880] mt-0.5">
              Enter your Bot Token and one or more Channel / Group IDs (comma-separated) to broadcast to multiple channels simultaneously.
            </p>
          </div>
        </div>

        {hasSavedToken && (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 rounded-full">
            <ShieldCheck size={13} /> Configured
          </span>
        )}
      </div>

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

      {testResult && (
        <div
          className={`border text-xs px-4 py-3 rounded-xl flex items-start gap-2 ${
            testResult.success
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          {testResult.success ? (
            <Check size={16} className="text-emerald-600 flex-shrink-0 mt-0.5" />
          ) : (
            <AlertCircle size={16} className="text-red-600 flex-shrink-0 mt-0.5" />
          )}
          <span className="leading-relaxed">{testResult.message}</span>
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-4">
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
                  ? `Saved: ${maskedToken} (Paste new token to replace)`
                  : 'e.g. 8814717040:AAEk9Q3HtzZjn9p-smtvDLK-vBkxh22SNiM'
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
        </div>

        <div>
          <label className="block text-xs font-bold text-[#0F1C30] uppercase tracking-wider mb-1.5">
            Telegram Channel / Group IDs
            <span className="ml-2 normal-case font-normal text-[#5B6880]">(multiple channels: separate with commas)</span>
          </label>
          <input
            type="text"
            className={inputCls}
            value={chatId}
            onChange={(e) => setChatId(e.target.value)}
            placeholder="e.g. -1003858978389, -1001234567890, @yourchannel"
          />
          {chatId.trim().length > 0 && (
            <div className="flex items-center gap-1.5 flex-wrap pt-1.5">
              <span className="text-[11px] font-semibold text-[#1A3C6E]">Target Channels:</span>
              {chatId
                .split(/[,;\n\r|]+/)
                .map((id) => id.trim())
                .filter(Boolean)
                .map((id, idx) => (
                  <span
                    key={idx}
                    className="inline-flex items-center text-[11px] font-mono bg-sky-50 border border-sky-200 text-sky-800 px-2 py-0.5 rounded-md"
                  >
                    {id}
                  </span>
                ))}
            </div>
          )}
          <p className="text-[11px] text-[#5B6880] mt-1">
            💡 Add multiple IDs separated by commas, semicolons, or newlines (e.g. <code>-1003858978389, @Jobalerttech</code>). Broadcasts will be sent to <b>all channels simultaneously</b>.
          </p>
        </div>

        <div className="pt-3 border-t border-gray-100 flex items-center justify-between flex-wrap gap-3">
          <button
            type="button"
            onClick={handleTestBroadcast}
            disabled={testing || (!hasSavedToken && !botToken)}
            className="inline-flex items-center gap-1.5 bg-gray-100 hover:bg-gray-200 text-[#0F1C30] font-bold text-xs px-4 py-2.5 rounded-xl transition-colors border border-gray-200 disabled:opacity-50 cursor-pointer"
          >
            <Send size={13} />
            {testing ? 'Sending Test Message…' : 'Send Test Broadcast'}
          </button>

          <button
            type="submit"
            disabled={loading}
            className="bg-[#1A3C6E] hover:bg-[#FF7A00] text-white font-bold text-xs px-6 py-2.5 rounded-xl transition-all shadow-sm disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
          >
            {loading ? <RefreshCw size={14} className="animate-spin" /> : <Check size={14} />}
            Save Telegram Settings
          </button>
        </div>
      </form>
    </div>
  )
}
