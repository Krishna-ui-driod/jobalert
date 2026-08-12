'use client'
import { useState, useEffect } from 'react'
import { Key, Check, AlertCircle, Eye, EyeOff, Sparkles, ExternalLink } from 'lucide-react'

export default function GeminiKeyForm() {
  const [apiKey, setApiKey] = useState('')
  const [showKey, setShowKey] = useState(false)
  const [loading, setLoading] = useState(false)
  const [testing, setTesting] = useState(false)
  const [success, setSuccess] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    // Load from localStorage if present
    const saved = localStorage.getItem('gemini_api_key') || ''
    setApiKey(saved)
  }, [])

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)
    setSuccess(null)

    const trimmed = apiKey.trim()
    if (trimmed) {
      if (!trimmed.startsWith('AIzaSy')) {
        setError('Warning: Standard Google Gemini API keys usually start with "AIzaSy...". Make sure you pasted a valid key from Google AI Studio.')
      }
      localStorage.setItem('gemini_api_key', trimmed)
      setSuccess('Gemini API key saved to browser memory! AI Auto-Fill will use this key.')
    } else {
      localStorage.removeItem('gemini_api_key')
      setSuccess('Custom API key cleared. AI Auto-Fill will fall back to server environment default.')
    }
    setLoading(false)
    setTimeout(() => setSuccess(null), 4000)
  }

  const handleTestKey = async () => {
    setTesting(true)
    setError(null)
    setSuccess(null)

    const keyToTest = apiKey.trim() || localStorage.getItem('gemini_api_key') || ''

    if (!keyToTest) {
      setError('Please enter an API Key to test.')
      setTesting(false)
      return
    }

    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${keyToTest}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: 'Hello, respond with OK' }] }],
          }),
        }
      )

      if (res.ok) {
        setSuccess('✅ Key test successful! Google Gemini API accepted your API key.')
      } else {
        const errJson = await res.json().catch(() => ({}))
        const msg = errJson?.error?.message || `HTTP ${res.status} error`
        setError(`❌ Key test failed: ${msg}`)
      }
    } catch (err: any) {
      setError(`❌ Connection error: ${err?.message || 'Failed to connect to Google API'}`)
    } finally {
      setTesting(false)
    }
  }

  const inputCls =
    'w-full border border-gray-200 rounded-lg px-3 py-2 text-sm text-[#0F1C30] outline-none focus:border-[#1A3C6E] focus:ring-2 focus:ring-[#1A3C6E]/10 transition-all font-mono'

  return (
    <div className="bg-white rounded-xl border border-indigo-100 shadow-sm p-6">
      <div className="flex items-center justify-between gap-3 mb-3">
        <h2 className="font-bold text-[#0F1C30] text-sm flex items-center gap-2">
          <Key size={16} className="text-indigo-600" /> Google Gemini AI API Key
        </h2>
        <span className="text-[11px] font-semibold bg-indigo-50 text-indigo-700 px-2.5 py-1 rounded-md border border-indigo-100 flex items-center gap-1">
          <Sparkles size={12} /> AI Auto-Fill Engine
        </span>
      </div>

      <p className="text-xs text-[#5B6880] mb-4">
        Set your custom Google Gemini API Key here so AI PDF & Image extraction works instantly without needing to update server code or redeploy.
      </p>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 text-xs px-3.5 py-2.5 rounded-lg mb-4 flex items-center gap-2">
          <AlertCircle size={14} className="flex-shrink-0" /> {error}
        </div>
      )}

      {success && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs px-3.5 py-2.5 rounded-lg mb-4 flex items-center gap-2 font-medium">
          <Check size={14} className="flex-shrink-0 text-emerald-600" /> {success}
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-4">
        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="block text-xs font-bold text-[#0F1C30] uppercase tracking-wider">
              Gemini API Key
            </label>
            <a
              href="https://aistudio.google.com/app/apikey"
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs text-indigo-600 hover:text-indigo-800 font-semibold flex items-center gap-1 hover:underline"
            >
              Get Free Key (Google AI Studio) <ExternalLink size={12} />
            </a>
          </div>

          <div className="relative">
            <input
              type={showKey ? 'text' : 'password'}
              className={inputCls}
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder="AIzaSy..."
            />
            <button
              type="button"
              onClick={() => setShowKey(!showKey)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 p-1"
              title={showKey ? 'Hide key' : 'Show key'}
            >
              {showKey ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
          <p className="text-[11px] text-[#5B6880] mt-1.5">
            Keys are saved in your browser and sent securely for AI document parsing. Starts with <code className="font-bold">AIzaSy...</code>
          </p>
        </div>

        <div className="pt-1 flex items-center justify-between flex-wrap gap-2">
          <button
            type="button"
            onClick={handleTestKey}
            disabled={testing}
            className="inline-flex items-center gap-1.5 bg-gray-100 hover:bg-gray-200 text-[#0F1C30] font-semibold text-xs px-4 py-2 rounded-lg transition-colors border border-gray-200 disabled:opacity-50"
          >
            {testing ? 'Testing Key…' : 'Test API Key'}
          </button>

          <button
            type="submit"
            disabled={loading}
            className="bg-[#1A3C6E] hover:bg-[#0F1C30] text-white font-bold text-xs px-5 py-2 rounded-lg transition-colors shadow-sm disabled:opacity-50"
          >
            {loading ? 'Saving…' : 'Save API Key'}
          </button>
        </div>
      </form>
    </div>
  )
}
