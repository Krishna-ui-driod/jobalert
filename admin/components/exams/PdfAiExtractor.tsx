'use client'

import { useState, useRef, useEffect, DragEvent } from 'react'
import { Sparkles, UploadCloud, Loader2, CheckCircle2, AlertCircle, RefreshCw, Key, Check, Zap, Globe, Link2, FileText, Clipboard, X } from 'lucide-react'

export interface ExtractedPdfData {
  title?: string
  department?: string
  qualification?: string
  age_limit?: string
  application_start?: string
  application_end?: string
  exam_date?: string
  total_posts?: string | number
  official_link?: string
  apply_link?: string
  direct_link?: string
  is_all_india?: boolean
  suggested_tags?: string[]
  applicable_states?: string[]
  linked_exam_hint?: string
  detected_type?: string
  details?: {
    overview?: string
    instructions?: string
    cutoff_details?: string
    exam_pattern?: string
    vacancy_details?: string
    eligibility?: string
    selection_process?: string
    how_to_apply?: string
    stipend_benefits?: string
    application_fee?: string
    important_dates_note?: string
  }
}

interface PdfAiExtractorProps {
  onExtract: (data: ExtractedPdfData, file: File | null) => void
  disabled?: boolean
  contentType?: string
  titleHint?: string
}

type AiProvider = 'gemini' | 'openai' | 'anthropic' | 'openrouter'

// Default models per provider
const PROVIDER_DEFAULTS: Record<AiProvider, string> = {
  gemini: 'gemini-3.6-flash',
  openrouter: 'google/gemini-2.5-flash',
  openai: 'gpt-4o-mini',
  anthropic: 'claude-3-5-sonnet-20241022',
}

function ensureOpenRouterModelPrefix(provider: AiProvider, model: string): string {
  if (provider !== 'openrouter') return model
  if (!model.includes('/')) {
    if (model.startsWith('gemini')) return `google/${model}`
    if (model.startsWith('gpt')) return `openai/${model}`
    if (model.startsWith('claude')) return `anthropic/${model}`
    if (model.startsWith('llama')) return `meta-llama/${model}`
  }
  return model
}

const PROVIDER_OPTIONS: { id: AiProvider; label: string; badge: string }[] = [
  { id: 'gemini', label: 'Google Gemini', badge: 'Free 1.5k/day ✓' },
  { id: 'openrouter', label: 'OpenRouter', badge: 'All Models' },
  { id: 'openai', label: 'OpenAI', badge: 'ChatGPT' },
  { id: 'anthropic', label: 'Claude', badge: 'Anthropic' },
]

export default function PdfAiExtractor({ onExtract, disabled = false, contentType = 'new_job', titleHint }: PdfAiExtractorProps) {
  // Input modes: file upload or URL
  const [mode, setMode] = useState<'file' | 'url'>('file')
  const [inputUrl, setInputUrl] = useState('')

  const [isDragging, setIsDragging] = useState(false)
  const [loading, setLoading] = useState(false)
  const [loadingStep, setLoadingStep] = useState<string>('')
  const [error, setError] = useState<string | null>(null)
  const [successItem, setSuccessItem] = useState<{ type: 'file' | 'url'; name: string } | null>(null)
  const [showKeyConfig, setShowKeyConfig] = useState(false)

  // Provider and model
  const [provider, setProvider] = useState<AiProvider>('gemini')
  const [activeModel, setActiveModel] = useState('gemini-3.6-flash')
  const [hasSavedServerKey, setHasSavedServerKey] = useState(false)
  const [savedMaskedKey, setSavedMaskedKey] = useState('')

  // Key form state
  const [customKey, setCustomKey] = useState('')
  const [keySavedMessage, setKeySavedMessage] = useState(false)

  const userChoseProvider = useRef(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    async function initSettings() {
      try {
        const res = await fetch('/api/settings/ai')
        const json = await res.json()
        if (json.success && json.data) {
          const { ai_provider, ai_model, ai_api_key_masked, has_api_key } = json.data
          const serverProvider = (ai_provider as AiProvider) || 'gemini'
          const serverModel = ai_model || PROVIDER_DEFAULTS[serverProvider]

          setSavedMaskedKey(ai_api_key_masked || '')
          setHasSavedServerKey(Boolean(has_api_key))

          const sessionProvider = userChoseProvider.current
            ? (sessionStorage.getItem('xai_session_provider') as AiProvider)
            : null
          const sessionModel = userChoseProvider.current
            ? sessionStorage.getItem('xai_session_model')
            : null

          setProvider(sessionProvider || serverProvider)
          setActiveModel(sessionModel || serverModel)
        }
      } catch (err) {
        console.warn('[PdfAiExtractor] Settings load failed:', err)
        setProvider('gemini')
        setActiveModel('gemini-3.6-flash')
      }
    }

    initSettings()
  }, [])

  const handleProviderSwitch = async (p: AiProvider) => {
    const model = PROVIDER_DEFAULTS[p]
    setProvider(p)
    setActiveModel(model)
    setError(null)
    userChoseProvider.current = true
    sessionStorage.setItem('xai_session_provider', p)
    sessionStorage.setItem('xai_session_model', model)

    try {
      await fetch('/api/settings/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ai_provider: p, ai_model: model }),
      })
    } catch (_) {}
  }

  const handleSaveKey = async (e: React.FormEvent) => {
    e.preventDefault()
    const trimmedKey = customKey.trim()
    const trimmedModel = activeModel.trim()
    const isRealKey = trimmedKey.length > 0 && !trimmedKey.includes('••••')

    try {
      const res = await fetch('/api/settings/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ai_provider: provider,
          ai_api_key: isRealKey ? trimmedKey : '',
          ai_model: trimmedModel,
        }),
      })
      const json = await res.json()
      if (json.success) {
        setHasSavedServerKey(Boolean(json.data?.has_api_key))
        if (json.data?.ai_api_key_masked) setSavedMaskedKey(json.data.ai_api_key_masked)
      }
    } catch (err) {
      console.warn('[PdfAiExtractor] Failed to save key:', err)
    }

    setCustomKey('')
    setKeySavedMessage(true)
    setTimeout(() => setKeySavedMessage(false), 4000)
    setError(null)
  }

  const ALLOWED_EXTENSIONS = ['.pdf', '.jpg', '.jpeg', '.png', '.webp', '.doc', '.docx', '.txt', '.rtf']

  const processFile = async (file: File) => {
    const fileName = file.name.toLowerCase()
    const ext = '.' + fileName.split('.').pop()
    const mime = (file.type || '').toLowerCase()

    const isValid = ALLOWED_EXTENSIONS.includes(ext) ||
      mime.startsWith('image/') || mime === 'application/pdf' ||
      mime.includes('word') || mime.includes('officedocument') || mime.startsWith('text/')

    if (!isValid) {
      setError('Please select a valid file (PDF, JPG, PNG, WEBP, DOCX, TXT).')
      return
    }

    setLoading(true)
    setLoadingStep('Uploading & extracting notification with AI...')
    setError(null)
    setSuccessItem(null)

    try {
      const formData = new FormData()
      formData.append('file', file)
      formData.append('contentType', contentType)

      const sendModel = ensureOpenRouterModelPrefix(provider, activeModel)
      const headers: Record<string, string> = {
        'x-ai-provider': provider,
        'x-ai-model': sendModel,
      }

      const res = await fetch('/api/extract-pdf', { method: 'POST', headers, body: formData })
      const rawText = await res.text()
      let result: any = {}
      try { result = JSON.parse(rawText) } catch {
        throw new Error(`Server error (${res.status}): API returned non-JSON response. Check server logs.`)
      }

      if (!res.ok || !result.success) {
        throw new Error(result.error || 'Failed to extract data from file')
      }

      setSuccessItem({ type: 'file', name: file.name })
      onExtract(result.data, file)
    } catch (err: any) {
      console.error('AI Extraction error:', err)
      setError(err.message || 'Something went wrong while extracting data.')
    } finally {
      setLoading(false)
      setLoadingStep('')
    }
  }

  const processUrl = async (e?: React.FormEvent) => {
    if (e) e.preventDefault()
    const trimmed = inputUrl.trim()
    if (!trimmed || !trimmed.startsWith('http')) {
      setError('Please enter a valid webpage URL starting with http:// or https://')
      return
    }

    setLoading(true)
    setLoadingStep('Fetching webpage content & extracting details with AI...')
    setError(null)
    setSuccessItem(null)

    try {
      const sendModel = ensureOpenRouterModelPrefix(provider, activeModel)
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'x-ai-provider': provider,
        'x-ai-model': sendModel,
      }

      const res = await fetch('/api/extract-url', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          url: trimmed,
          contentType,
        }),
      })

      const rawText = await res.text()
      let result: any = {}
      try { result = JSON.parse(rawText) } catch {
        throw new Error(`Server error (${res.status}): API returned non-JSON response. Check server logs.`)
      }
      if (!res.ok || !result.success) {
        throw new Error(result.error || 'Failed to extract data from webpage URL')
      }

      setSuccessItem({ type: 'url', name: trimmed })
      onExtract(result.data, null)
    } catch (err: any) {
      console.error('URL Extraction error:', err)
      setError(err.message || 'Could not extract data from the provided URL.')
    } finally {
      setLoading(false)
      setLoadingStep('')
    }
  }

  const handlePasteClipboard = async () => {
    try {
      const text = await navigator.clipboard.readText()
      if (text && text.trim().startsWith('http')) {
        setInputUrl(text.trim())
        setError(null)
      } else if (text) {
        setInputUrl(text.trim())
      }
    } catch (_) {}
  }

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => { e.preventDefault(); e.stopPropagation(); if (!disabled && !loading) setIsDragging(true) }
  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => { e.preventDefault(); e.stopPropagation(); setIsDragging(false) }
  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault(); e.stopPropagation(); setIsDragging(false)
    if (disabled || loading) return
    const files = e.dataTransfer.files
    if (files && files.length > 0) {
      setMode('file')
      processFile(files[0])
    }
  }
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (files && files.length > 0) processFile(files[0])
  }

  const getModeInfo = () => {
    if (titleHint) return { title: titleHint, desc: 'Upload notice PDF or paste webpage URL to auto-fill form.' }
    switch (contentType) {
      case 'result': case 'cut_off': return { title: 'AI Result & Cut-off Extractor', desc: 'Upload Result PDF or paste Result page URL — AI auto-fills title, cutoff table & instructions.' }
      case 'admit_card': case 'exam_date': return { title: 'AI Admit Card Extractor', desc: 'Upload Admit Card PDF or paste Hall Ticket URL — AI auto-fills dates & download link.' }
      case 'answer_key': return { title: 'AI Answer Key Extractor', desc: 'Upload Answer Key PDF or paste URL — AI auto-fills objection dates, fees & tables.' }
      case 'syllabus': return { title: 'AI Syllabus Extractor', desc: 'Upload Syllabus document or paste URL — AI auto-fills scheme of exam & topics.' }
      default: return { title: 'AI Smart Auto-Fill Extractor', desc: 'Upload official notification (PDF/Image) or paste webpage URL to auto-fill all fields.' }
    }
  }

  const modeInfo = getModeInfo()

  return (
    <div className="mb-6 space-y-2">

      {/* ── Engine Selector Bar ─────────────────────────────────────────────── */}
      <div className="flex items-center gap-2 flex-wrap bg-gray-50 border border-gray-200 rounded-xl px-3 py-2">
        <span className="text-[11px] font-bold text-[#5B6880] uppercase tracking-wider flex-shrink-0 mr-1">
          AI Engine:
        </span>

        {PROVIDER_OPTIONS.map((opt) => {
          const isActive = provider === opt.id
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => handleProviderSwitch(opt.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer border ${
                isActive
                  ? 'bg-[#1A3C6E] text-white border-[#1A3C6E] shadow-sm'
                  : 'bg-white text-[#5B6880] border-gray-200 hover:border-[#1A3C6E] hover:text-[#1A3C6E]'
              }`}
            >
              {isActive && <Zap size={10} className="text-yellow-300" />}
              {opt.label}
              {isActive && <span className="text-[9px] opacity-70 font-normal">{opt.badge}</span>}
            </button>
          )
        })}

        <div className="ml-auto flex items-center gap-2 flex-shrink-0">
          <span className="text-[10px] font-mono text-[#5B6880] hidden sm:block truncate max-w-[180px]" title={activeModel}>
            {activeModel}
          </span>
          {hasSavedServerKey && (
            <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded">
              Key ✓
            </span>
          )}
          <button
            type="button"
            onClick={() => setShowKeyConfig(!showKeyConfig)}
            className="text-[10px] font-semibold text-indigo-600 hover:bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200 flex items-center gap-1 transition-colors cursor-pointer"
          >
            <Key size={10} /> Settings
          </button>
        </div>
      </div>

      {/* ── Settings Drawer ──────────────────────────────────────────────────── */}
      {showKeyConfig && !loading && (
        <div
          className="bg-indigo-50/80 border border-indigo-200 rounded-xl p-3.5 text-xs space-y-2.5"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between">
            <span className="font-bold text-[#0F1C30] flex items-center gap-1.5">
              <Key size={12} className="text-indigo-600" />
              Settings for <span className="text-indigo-700">{PROVIDER_OPTIONS.find(o=>o.id===provider)?.label}</span>
            </span>
            <span className="text-[10px] text-emerald-700">{hasSavedServerKey ? `Key saved: ${savedMaskedKey}` : 'No key saved'}</span>
          </div>

          <form onSubmit={handleSaveKey} className="space-y-2">
            <div className="flex items-center gap-2">
              <input
                type="password"
                value={customKey}
                onChange={(e) => setCustomKey(e.target.value)}
                placeholder={hasSavedServerKey ? `Active: ${savedMaskedKey} — paste to replace` : `Paste your ${provider} API key`}
                className="flex-1 border border-gray-300 rounded-lg px-3 py-1.5 text-xs font-mono outline-none focus:border-indigo-600 bg-white"
              />
              <button type="submit" className="bg-[#1A3C6E] hover:bg-[#0F1C30] text-white font-bold px-3 py-1.5 rounded-lg text-xs transition-colors cursor-pointer flex items-center gap-1 flex-shrink-0">
                <Check size={12} /> Save Key
              </button>
            </div>

            <div>
              <label className="text-[10px] font-bold text-[#5B6880] uppercase tracking-wider block mb-1">Active Model:</label>
              <input
                type="text"
                value={activeModel}
                onChange={(e) => {
                  setActiveModel(e.target.value)
                  sessionStorage.setItem('xai_session_model', e.target.value)
                  userChoseProvider.current = true
                }}
                placeholder="e.g. gemini-3.6-flash or google/gemini-2.5-flash"
                className="w-full border border-gray-200 rounded-lg px-3 py-1.5 text-xs font-mono outline-none focus:border-indigo-600 bg-white"
              />
            </div>

            {/* Presets */}
            {provider === 'gemini' && (
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 'gemini-3.6-flash', label: '3.6 Flash (Fast & Stable) ⭐' },
                  { id: 'gemini-3.7-flash', label: '3.7 Flash' },
                  { id: 'gemini-3.5-flash', label: '3.5 Flash' },
                  { id: 'gemini-flash-latest', label: 'Flash Latest' },
                ].map((m) => (
                  <button key={m.id} type="button" onClick={() => {
                    setActiveModel(m.id)
                    sessionStorage.setItem('xai_session_model', m.id)
                    userChoseProvider.current = true
                  }}
                    className={`px-2 py-0.5 rounded text-[10px] font-medium border transition-colors cursor-pointer ${activeModel === m.id ? 'bg-blue-600 text-white border-blue-600 font-bold' : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-100'}`}
                  >{m.label}</button>
                ))}
              </div>
            )}

            {provider === 'openrouter' && (
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 'google/gemini-2.0-flash-exp:free', label: 'Gemini (Free) 🎁' },
                  { id: 'meta-llama/llama-3.3-70b-instruct:free', label: 'Llama 70B (Free) 🎁' },
                  { id: 'google/gemini-2.5-flash', label: 'Gemini 2.5 Flash' },
                  { id: 'deepseek/deepseek-chat', label: 'DeepSeek V3' },
                  { id: 'openai/gpt-4o-mini', label: 'GPT-4o Mini' },
                  { id: 'anthropic/claude-3.5-sonnet', label: 'Claude 3.5' },
                ].map((m) => (
                  <button key={m.id} type="button" onClick={() => {
                    setActiveModel(m.id)
                    sessionStorage.setItem('xai_session_model', m.id)
                    userChoseProvider.current = true
                  }}
                    className={`px-2 py-0.5 rounded text-[10px] font-medium border transition-colors cursor-pointer ${activeModel === m.id ? 'bg-indigo-600 text-white border-indigo-600 font-bold' : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-100'}`}
                  >{m.label}</button>
                ))}
              </div>
            )}
          </form>

          {keySavedMessage && (
            <p className="text-emerald-700 font-semibold text-[11px]">✅ Saved! Using [{activeModel}] via {provider}.</p>
          )}
        </div>
      )}

      {/* ── Mode Switcher Tabs (File vs URL) ─────────────────────────────────── */}
      <div className="flex items-center gap-1.5 bg-white border border-gray-200 rounded-xl p-1 shadow-2xs">
        <button
          type="button"
          onClick={() => { setMode('file'); setError(null) }}
          className={`flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer ${
            mode === 'file'
              ? 'bg-[#1A3C6E] text-white shadow-xs'
              : 'text-[#5B6880] hover:text-[#0F1C30] hover:bg-gray-100'
          }`}
        >
          <FileText size={14} />
          <span>Upload PDF / Image Notice</span>
        </button>

        <button
          type="button"
          onClick={() => { setMode('url'); setError(null) }}
          className={`flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer ${
            mode === 'url'
              ? 'bg-[#1A3C6E] text-white shadow-xs'
              : 'text-[#5B6880] hover:text-[#0F1C30] hover:bg-gray-100'
          }`}
        >
          <Globe size={14} />
          <span>Extract from Web Link (URL)</span>
          <span className="text-[9px] bg-[#FF7A00] text-white px-1.5 py-0.2 rounded font-semibold uppercase tracking-wider">Fast</span>
        </button>
      </div>

      {/* ── Hidden file input ────────────────────────────────────────────────── */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,.jpg,.jpeg,.png,.webp,.doc,.docx,.txt,.rtf"
        onChange={handleFileChange}
        className="hidden"
        disabled={disabled || loading}
      />

      {/* ── Main Extraction Box ──────────────────────────────────────────────── */}
      <div
        className={`border-2 rounded-xl p-4 sm:p-5 transition-all ${
          mode === 'file' ? 'border-dashed cursor-pointer' : 'border-solid'
        } ${
          isDragging
            ? 'border-indigo-600 bg-indigo-50/80 scale-[1.01]'
            : loading
            ? 'border-indigo-300 bg-indigo-50/40 cursor-wait'
            : successItem
            ? 'border-emerald-300 bg-emerald-50/30'
            : error
            ? 'border-red-300 bg-red-50/30'
            : 'border-indigo-200/80 bg-gradient-to-br from-indigo-50/40 via-white to-purple-50/30'
        } ${disabled ? 'opacity-60 cursor-not-allowed' : ''}`}
        onClick={() => {
          if (mode === 'file' && !loading && !disabled) {
            fileInputRef.current?.click()
          }
        }}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        {loading ? (
          <div className="flex flex-col items-center justify-center py-3 text-center space-y-2">
            <div className="relative flex items-center justify-center">
              <Loader2 className="w-8 h-8 text-indigo-600 animate-spin" />
              <Sparkles className="w-3.5 h-3.5 text-[#FF7A00] absolute animate-pulse" />
            </div>
            <p className="text-sm font-semibold text-[#0F1C30]">
              {loadingStep || `Analyzing with ${PROVIDER_OPTIONS.find(o=>o.id===provider)?.label} (${activeModel})...`}
            </p>
            <p className="text-xs text-[#5B6880]">
              {mode === 'url' ? 'Scraping webpage, parsing tables & extracting links in 2–5s...' : 'Extracting title, dates, tables & PDF links. Please wait...'}
            </p>
          </div>
        ) : successItem ? (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 py-1 text-left">
            <div className="flex items-center space-x-3 truncate">
              <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center flex-shrink-0">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div className="truncate">
                <p className="text-sm font-bold text-emerald-950 flex items-center gap-2">
                  Form Auto-Filled Successfully!
                  <span className="text-[10px] bg-emerald-100 text-emerald-800 font-semibold px-2 py-0.5 rounded-full uppercase">
                    {successItem.type === 'url' ? 'Webpage' : 'Document'} · {provider}
                  </span>
                </p>
                <p className="text-xs text-emerald-700 font-mono mt-0.5 truncate max-w-xs sm:max-w-md">
                  {successItem.name}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                setSuccessItem(null)
                if (mode === 'file') fileInputRef.current?.click()
              }}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800 bg-emerald-100/80 hover:bg-emerald-200 px-3 py-1.5 rounded-lg transition-colors cursor-pointer flex-shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" /> {mode === 'file' ? 'Re-upload File' : 'Extract Another URL'}
            </button>
          </div>
        ) : error ? (
          <div className="space-y-3 py-1 px-1 text-left" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start space-x-3">
                <div className="w-10 h-10 rounded-lg bg-red-100 text-red-600 flex items-center justify-center flex-shrink-0 mt-0.5">
                  <AlertCircle className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-xs font-bold text-red-900">Extraction Failed</p>
                  <p className="text-xs text-red-700 mt-0.5 break-words max-w-sm">{error}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setError(null)
                  if (mode === 'file') fileInputRef.current?.click()
                  else processUrl()
                }}
                className="inline-flex items-center gap-1 text-xs font-semibold text-red-800 bg-red-100 hover:bg-red-200 px-3 py-1.5 rounded-lg transition-colors flex-shrink-0 cursor-pointer"
              >
                Try Again
              </button>
            </div>
          </div>
        ) : mode === 'url' ? (
          /* ── URL Mode View ───────────────────────────────────────────────── */
          <div className="space-y-3" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-left">
                <div className="w-8 h-8 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center flex-shrink-0">
                  <Globe className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-xs font-bold text-[#0F1C30]">Extract directly from Job Alert Page / Official Link</p>
                  <p className="text-[11px] text-[#5B6880]">Paste URL from SarkariResult, FreeJobAlert, SSC, UPSC, etc. AI scrapes all tables & links.</p>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Link2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input
                  type="url"
                  value={inputUrl}
                  onChange={(e) => setInputUrl(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      e.stopPropagation()
                      processUrl()
                    }
                  }}
                  placeholder="https://example.com/job-recruitment-notification-2026..."
                  className="w-full pl-9 pr-16 py-2 border border-gray-300 rounded-lg text-xs font-mono outline-none focus:border-indigo-600 bg-white shadow-2xs"
                  disabled={loading || disabled}
                />
                <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
                  {inputUrl ? (
                    <button
                      type="button"
                      onClick={() => setInputUrl('')}
                      className="p-1 text-gray-400 hover:text-gray-600 rounded cursor-pointer"
                      title="Clear"
                    >
                      <X size={12} />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handlePasteClipboard}
                      className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-semibold text-gray-600 hover:text-indigo-600 bg-gray-100 hover:bg-indigo-50 rounded border border-gray-200 cursor-pointer"
                      title="Paste URL from clipboard"
                    >
                      <Clipboard size={10} /> Paste
                    </button>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={(e) => { e.preventDefault(); e.stopPropagation(); processUrl() }}
                disabled={!inputUrl.trim() || loading || disabled}
                className="bg-[#1A3C6E] hover:bg-[#0F1C30] disabled:bg-gray-300 disabled:cursor-not-allowed text-white font-bold px-4 py-2 rounded-lg text-xs transition-colors shadow-xs flex items-center gap-1.5 flex-shrink-0 cursor-pointer"
              >
                <Sparkles size={13} className="text-yellow-300" />
                <span>Extract from URL</span>
              </button>
            </div>
          </div>
        ) : (
          /* ── File Mode View ──────────────────────────────────────────────── */
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 py-1">
            <div className="flex items-center space-x-3 text-left">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-[#1A3C6E] to-indigo-600 text-white flex items-center justify-center flex-shrink-0 shadow-sm">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <p className="text-sm font-bold text-[#0F1C30] flex items-center gap-2 flex-wrap">
                  <span>{modeInfo.title}</span>
                  <span className="text-[10px] font-bold uppercase tracking-wider bg-indigo-100 text-indigo-800 px-2 py-0.5 rounded-md border border-indigo-200">
                    PDF · Image · Word
                  </span>
                </p>
                <p className="text-xs text-[#5B6880] mt-0.5">{modeInfo.desc}</p>
              </div>
            </div>
            <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-white border border-indigo-100 shadow-xs text-xs font-semibold text-[#1A3C6E] group-hover:border-[#1A3C6E] transition-all flex-shrink-0">
              <UploadCloud className="w-4 h-4 text-indigo-600" />
              <span>Upload Document</span>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
