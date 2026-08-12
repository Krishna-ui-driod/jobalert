'use client'

import { useState, useRef, useEffect, DragEvent } from 'react'
import { Sparkles, UploadCloud, FileText, Loader2, CheckCircle2, AlertCircle, RefreshCw, Key, ExternalLink, Check } from 'lucide-react'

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
  is_all_india?: boolean
  suggested_tags?: string[]
  applicable_states?: string[]
  details?: {
    overview?: string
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
  onExtract: (data: ExtractedPdfData, file: File) => void
  disabled?: boolean
}

export default function PdfAiExtractor({ onExtract, disabled = false }: PdfAiExtractorProps) {
  const [isDragging, setIsDragging] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [successFile, setSuccessFile] = useState<string | null>(null)
  const [showKeyConfig, setShowKeyConfig] = useState(false)
  const [customKey, setCustomKey] = useState('')
  const [keySavedMessage, setKeySavedMessage] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const saved = localStorage.getItem('gemini_api_key') || ''
    setCustomKey(saved)
  }, [])

  const handleSaveKey = (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = customKey.trim()
    if (trimmed) {
      localStorage.setItem('gemini_api_key', trimmed)
    } else {
      localStorage.removeItem('gemini_api_key')
    }
    setKeySavedMessage(true)
    setTimeout(() => setKeySavedMessage(false), 3000)
    setError(null)
  }

  const ALLOWED_EXTENSIONS = ['.pdf', '.jpg', '.jpeg', '.png', '.webp', '.doc', '.docx', '.txt', '.rtf']

  const processFile = async (file: File) => {
    const fileName = file.name.toLowerCase()
    const ext = '.' + fileName.split('.').pop()
    const mime = (file.type || '').toLowerCase()

    const isValid = ALLOWED_EXTENSIONS.includes(ext) ||
      mime.startsWith('image/') ||
      mime === 'application/pdf' ||
      mime.includes('word') ||
      mime.includes('officedocument') ||
      mime.startsWith('text/')

    if (!isValid) {
      setError('Please select a valid document or image file (PDF, JPG, PNG, WEBP, DOCX, TXT).')
      return
    }

    setLoading(true)
    setError(null)
    setSuccessFile(null)

    try {
      const formData = new FormData()
      formData.append('file', file)

      const activeKey = localStorage.getItem('gemini_api_key') || ''
      const headers: Record<string, string> = {}
      if (activeKey) {
        headers['x-gemini-api-key'] = activeKey
      }

      const res = await fetch('/api/extract-pdf', {
        method: 'POST',
        headers,
        body: formData,
      })

      const result = await res.json()

      if (!res.ok || !result.success) {
        throw new Error(result.error || 'Failed to extract data from file')
      }

      setSuccessFile(file.name)
      onExtract(result.data, file)
    } catch (err: any) {
      console.error('AI Extraction error:', err)
      setError(err.message || 'Something went wrong while processing the notification file.')
    } finally {
      setLoading(false)
    }
  }

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    e.stopPropagation()
    if (!disabled && !loading) {
      setIsDragging(true)
    }
  }

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(false)
  }

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(false)

    if (disabled || loading) return

    const files = e.dataTransfer.files
    if (files && files.length > 0) {
      processFile(files[0])
    }
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (files && files.length > 0) {
      processFile(files[0])
    }
  }

  return (
    <div className="mb-6">
      {/* File Input */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,.jpg,.jpeg,.png,.webp,.doc,.docx,.txt,.rtf"
        onChange={handleFileChange}
        className="hidden"
        disabled={disabled || loading}
      />

      {/* Main Container */}
      <div
        onClick={() => !loading && !disabled && fileInputRef.current?.click()}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`relative border-2 border-dashed rounded-xl p-4 sm:p-5 transition-all cursor-pointer group ${
          isDragging
            ? 'border-indigo-600 bg-indigo-50/80 scale-[1.01]'
            : loading
            ? 'border-indigo-300 bg-indigo-50/40 cursor-wait'
            : successFile
            ? 'border-emerald-300 bg-emerald-50/30 hover:border-emerald-400'
            : error
            ? 'border-red-300 bg-red-50/30 hover:border-red-400'
            : 'border-indigo-200/80 bg-gradient-to-br from-indigo-50/50 via-white to-purple-50/30 hover:border-indigo-400 hover:shadow-sm'
        } ${disabled ? 'opacity-60 cursor-not-allowed' : ''}`}
      >
        {loading ? (
          <div className="flex flex-col items-center justify-center py-3 text-center space-y-2">
            <div className="relative flex items-center justify-center">
              <Loader2 className="w-8 h-8 text-indigo-600 animate-spin" />
              <Sparkles className="w-3.5 h-3.5 text-[#FF7A00] absolute animate-pulse" />
            </div>
            <p className="text-sm font-semibold text-[#0F1C30]">
              Analyzing document details with Gemini Multimodal AI...
            </p>
            <p className="text-xs text-[#5B6880]">
              Extracting title, dates, vacancies, eligibility, fees, and tables. Please wait 10–15s.
            </p>
          </div>
        ) : successFile ? (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 py-1 text-left">
            <div className="flex items-center space-x-3 truncate">
              <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center flex-shrink-0">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div className="truncate">
                <p className="text-sm font-bold text-emerald-950 flex items-center gap-2">
                  <span>Form Auto-Filled Successfully!</span>
                  <span className="text-[10px] bg-emerald-100 text-emerald-800 font-semibold px-2 py-0.5 rounded-full">
                    Gemini AI
                  </span>
                </p>
                <p className="text-xs text-emerald-700 font-mono mt-0.5 truncate max-w-xs sm:max-w-md">
                  {successFile}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                fileInputRef.current?.click()
              }}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800 bg-emerald-100/80 hover:bg-emerald-200 px-3 py-1.5 rounded-lg transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Re-upload File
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
                  <p className="text-xs text-red-700 mt-0.5">{error}</p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1 text-xs font-semibold text-red-800 bg-red-100 hover:bg-red-200 px-3 py-1.5 rounded-lg transition-colors flex-shrink-0"
              >
                Try Again
              </button>
            </div>

            {/* Inline Key Configuration Box */}
            <div className="bg-white border border-red-200 rounded-lg p-3 text-xs space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-[#0F1C30] flex items-center gap-1.5">
                  <Key size={14} className="text-indigo-600" /> Enter / Update Gemini API Key (No redeploy required):
                </span>
                <a
                  href="https://aistudio.google.com/app/apikey"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-indigo-600 hover:underline font-medium text-[11px] flex items-center gap-1"
                >
                  Get Key <ExternalLink size={10} />
                </a>
              </div>

              <form onSubmit={handleSaveKey} className="flex items-center gap-2">
                <input
                  type="password"
                  value={customKey}
                  onChange={(e) => setCustomKey(e.target.value)}
                  placeholder="Paste AIzaSy... key here"
                  className="flex-1 border border-gray-300 rounded px-2.5 py-1.5 text-xs font-mono outline-none focus:border-indigo-600"
                />
                <button
                  type="submit"
                  className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold px-3 py-1.5 rounded text-xs transition-colors flex items-center gap-1"
                >
                  <Check size={13} /> Save Key
                </button>
              </form>
              {keySavedMessage && (
                <p className="text-emerald-600 font-semibold text-[11px]">
                  ✅ Key saved to browser! Click "Try Again" to re-process file.
                </p>
              )}
            </div>
          </div>
        ) : (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 py-1">
            <div className="flex items-center space-x-3 text-left">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-[#1A3C6E] to-indigo-600 text-white flex items-center justify-center flex-shrink-0 shadow-sm">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <p className="text-sm font-bold text-[#0F1C30] flex items-center gap-2 flex-wrap">
                  <span>AI Smart Auto-Fill</span>
                  <span className="text-[10px] font-bold uppercase tracking-wider bg-indigo-100 text-indigo-800 px-2 py-0.5 rounded-md border border-indigo-200">
                    PDF, Image, Word &amp; Text
                  </span>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      setShowKeyConfig(!showKeyConfig)
                    }}
                    className="text-[11px] font-semibold text-indigo-700 bg-white hover:bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200 flex items-center gap-1 transition-colors"
                    title="Configure custom Gemini API key"
                  >
                    <Key size={11} /> {customKey ? 'Key Set ✅' : 'Set Key 🔑'}
                  </button>
                </p>
                <p className="text-xs text-[#5B6880] mt-0.5">
                  Drag &amp; drop notification (PDF, JPG, PNG, WEBP, DOCX) here or click to browse.
                </p>
              </div>
            </div>

            <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-white border border-indigo-100 shadow-xs text-xs font-semibold text-[#1A3C6E] group-hover:border-[#1A3C6E] transition-all flex-shrink-0">
              <UploadCloud className="w-4 h-4 text-indigo-600" />
              <span>Upload Document / Image</span>
            </div>
          </div>
        )}
      </div>

      {/* Expandable Key Drawer */}
      {showKeyConfig && !loading && !error && (
        <div className="mt-2 bg-indigo-50/80 border border-indigo-200 rounded-xl p-3 text-xs space-y-2 animate-in fade-in slide-in-from-top-1 duration-200">
          <div className="flex items-center justify-between">
            <span className="font-bold text-[#0F1C30] flex items-center gap-1.5">
              <Key size={14} className="text-indigo-600" /> Custom Gemini API Key (Saved in Browser Memory):
            </span>
            <a
              href="https://aistudio.google.com/app/apikey"
              target="_blank"
              rel="noopener noreferrer"
              className="text-indigo-600 hover:underline font-medium text-[11px] flex items-center gap-1"
            >
              Get Free Key <ExternalLink size={10} />
            </a>
          </div>

          <form onSubmit={handleSaveKey} className="flex items-center gap-2">
            <input
              type="password"
              value={customKey}
              onChange={(e) => setCustomKey(e.target.value)}
              placeholder="Paste AIzaSy... API key"
              className="flex-1 border border-gray-300 rounded-lg px-3 py-1.5 text-xs font-mono outline-none focus:border-indigo-600 bg-white"
            />
            <button
              type="submit"
              className="bg-[#1A3C6E] hover:bg-[#0F1C30] text-white font-bold px-3.5 py-1.5 rounded-lg text-xs transition-colors shadow-xs"
            >
              Save Key
            </button>
          </form>

          {keySavedMessage && (
            <p className="text-emerald-700 font-semibold text-[11px]">
              ✅ API Key saved! AI Auto-Fill will use this key for document processing.
            </p>
          )}
        </div>
      )}
    </div>
  )
}
