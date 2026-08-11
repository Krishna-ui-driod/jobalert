'use client'

import { useState, useRef, DragEvent } from 'react'
import { Sparkles, UploadCloud, FileText, Loader2, CheckCircle2, AlertCircle, RefreshCw } from 'lucide-react'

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
  const fileInputRef = useRef<HTMLInputElement>(null)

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

      const res = await fetch('/api/extract-pdf', {
        method: 'POST',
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

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (files && files.length > 0) {
      processFile(files[0])
    }
  }

  return (
    <div className="w-full mb-6">
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => !loading && fileInputRef.current?.click()}
        className={`relative group cursor-pointer overflow-hidden rounded-xl border-2 border-dashed transition-all p-5 text-center ${
          isDragging
            ? 'border-[#1A3C6E] bg-[#1A3C6E]/5 scale-[1.01] shadow-md'
            : successFile
            ? 'border-emerald-300 bg-emerald-50/40 hover:bg-emerald-50/70'
            : error
            ? 'border-red-300 bg-red-50/30 hover:bg-red-50/50'
            : 'border-indigo-200 hover:border-[#1A3C6E] bg-gradient-to-r from-indigo-50/50 via-sky-50/30 to-purple-50/40 hover:shadow-md'
        }`}
      >
        <input
          type="file"
          ref={fileInputRef}
          onChange={handleFileSelect}
          accept=".pdf,.jpg,.jpeg,.png,.webp,.doc,.docx,.txt,.rtf,image/*"
          className="hidden"
          disabled={disabled || loading}
        />

        {/* Ambient AI Glow background effect */}
        <div className="absolute -right-12 -top-12 w-36 h-36 bg-gradient-to-br from-indigo-400/10 via-purple-400/10 to-pink-400/10 rounded-full blur-2xl pointer-events-none group-hover:scale-150 transition-transform duration-500" />

        {loading ? (
          <div className="flex flex-col items-center justify-center py-4 space-y-3">
            <div className="relative">
              <div className="w-12 h-12 rounded-full bg-gradient-to-tr from-[#1A3C6E] via-indigo-600 to-purple-600 flex items-center justify-center animate-pulse">
                <Sparkles className="w-6 h-6 text-white animate-spin" style={{ animationDuration: '3s' }} />
              </div>
              <Loader2 className="w-14 h-14 text-indigo-600 animate-spin absolute -top-1 -left-1 opacity-75" />
            </div>
            <div>
              <p className="text-sm font-bold bg-gradient-to-r from-[#1A3C6E] via-indigo-700 to-purple-700 bg-clip-text text-transparent">
                Processing with Gemini AI...
              </p>
              <p className="text-xs text-gray-500 mt-0.5">
                Extracting job details, eligibility, fees & dates from document/image
              </p>
            </div>
          </div>
        ) : successFile ? (
          <div className="flex items-center justify-between py-1 px-2">
            <div className="flex items-center space-x-3 text-left">
              <div className="w-10 h-10 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center flex-shrink-0">
                <CheckCircle2 className="w-6 h-6 text-emerald-600" />
              </div>
              <div>
                <p className="text-xs font-bold text-emerald-950 flex items-center gap-1.5">
                  <span>AI Auto-Filled from Document!</span>
                  <span className="text-[10px] bg-emerald-200/60 text-emerald-900 px-2 py-0.5 rounded-full font-medium">
                    Gemini Multimodal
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
          <div className="flex items-center justify-between py-1 px-2 text-left">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 rounded-lg bg-red-100 text-red-600 flex items-center justify-center flex-shrink-0">
                <AlertCircle className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs font-bold text-red-900">Extraction Failed</p>
                <p className="text-xs text-red-700 mt-0.5">{error}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                fileInputRef.current?.click()
              }}
              className="inline-flex items-center gap-1 text-xs font-semibold text-red-800 bg-red-100 hover:bg-red-200 px-3 py-1.5 rounded-lg transition-colors flex-shrink-0"
            >
              Try Again
            </button>
          </div>
        ) : (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 py-1">
            <div className="flex items-center space-x-3 text-left">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-[#1A3C6E] to-indigo-600 text-white flex items-center justify-center flex-shrink-0 shadow-sm">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <p className="text-sm font-bold text-[#0F1C30] flex items-center gap-2">
                  <span>AI Smart Auto-Fill</span>
                  <span className="text-[10px] font-bold uppercase tracking-wider bg-indigo-100 text-indigo-800 px-2 py-0.5 rounded-md border border-indigo-200">
                    PDF, Image, Word &amp; Text
                  </span>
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
    </div>
  )
}
