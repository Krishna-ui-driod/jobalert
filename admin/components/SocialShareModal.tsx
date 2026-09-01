'use client'

import { useState, useEffect } from 'react'
import Modal from '@/components/ui/Modal'
import { Copy, Check, Share2, Send, ExternalLink, Sparkles, MessageCircle, Globe } from 'lucide-react'
import { UnifiedListing } from './exams/ExamsTable'

interface SocialShareModalProps {
  open: boolean
  onClose: () => void
  listing: UnifiedListing | null
}

export type ShareLang = 'hi' | 'en'

export function generateSocialPostText(listing: UnifiedListing, lang: ShareLang = 'hi'): string {
  const domain = 'https://jobalety.me'

  if (listing.source === 'exam' && listing.originalExam) {
    const e = listing.originalExam
    const examUrl = `${domain}/exam/${e.slug}`

    if (lang === 'hi') {
      const lines = [
        `🚨 नई सरकारी भर्ती नोटिफिकेशन 🚨`,
        ``,
        `📌 पद का नाम: ${e.title}`,
      ]

      if (e.department) lines.push(`🏢 विभाग: ${e.department}`)
      if (e.qualification) lines.push(`🎓 योग्यता: ${e.qualification}`)
      if (e.age_limit) lines.push(`🔞 आयु सीमा: ${e.age_limit}`)
      if (e.application_end) lines.push(`📅 आवेदन की अंतिम तिथि: ${e.application_end}`)

      lines.push(
        ``,
        `👇 पूरी जानकारी देखें और ऑनलाइन आवेदन करें:`,
        `${examUrl}`,
        ``,
        `━━━━━━━━━━━━━━━━━━━`,
        `📢 दोस्तों के साथ शेयर करें और रोजाना Sarkari Job Alerts पाएं!`,
        `#सरकारी_नौकरी #SarkariNaukri #GovtJobs #JobAlert`
      )

      return lines.join('\n')
    } else {
      const lines = [
        `🚨 NEW RECRUITMENT NOTIFICATION 🚨`,
        ``,
        `📌 Job Title: ${e.title}`,
      ]

      if (e.department) lines.push(`🏢 Department: ${e.department}`)
      if (e.qualification) lines.push(`🎓 Qualification: ${e.qualification}`)
      if (e.age_limit) lines.push(`🔞 Age Limit: ${e.age_limit}`)
      if (e.application_end) lines.push(`📅 Last Date to Apply: ${e.application_end}`)

      lines.push(
        ``,
        `👇 Read Full Details & Apply Online:`,
        `${examUrl}`,
        ``,
        `━━━━━━━━━━━━━━━━━━━`,
        `📢 Share with friends & Join for Daily Sarkari Job Alerts!`,
        `#SarkariNaukri #GovtJobs #JobAlert`
      )

      return lines.join('\n')
    }
  } else if (listing.originalNotif) {
    const n = listing.originalNotif
    const typeUpper = (n.type || '').toUpperCase().replace('_', ' ')
    const examSlug = (n.exams as any)?.slug
    const itemUrl = examSlug ? `${domain}/exam/${examSlug}` : (n.link_url || n.pdf_url || domain)

    if (lang === 'hi') {
      let icon = '📢'
      let titleHi = 'महत्वपूर्ण सूचना जारी!'

      if (n.type === 'result') {
        icon = '✅'
        titleHi = 'नया रिजल्ट जारी! (RESULT OUT)'
      } else if (n.type === 'admit_card') {
        icon = '📄'
        titleHi = 'एडमिट कार्ड जारी! (ADMIT CARD OUT)'
      } else if (n.type === 'answer_key') {
        icon = '🔑'
        titleHi = 'आंसर की जारी! (ANSWER KEY OUT)'
      }

      const lines = [
        `🚨 ${icon} ${titleHi} 🚨`,
        ``,
        `📌 शीर्षक: ${n.title}`,
      ]

      if ((n.exams as any)?.title) {
        lines.push(`🏢 संबंधित परीक्षा: ${(n.exams as any).title}`)
      }
      if (n.description) {
        const cleanDesc = n.description.replace(/\\n/g, ' ').substring(0, 150)
        lines.push(`📝 विवरण: ${cleanDesc}${n.description.length > 150 ? '...' : ''}`)
      }

      lines.push(
        ``,
        `👇 डायरेक्ट लिंक और पूरी जानकारी:`,
        `${itemUrl}`,
        ``,
        `━━━━━━━━━━━━━━━━━━━`,
        `📢 दोस्तों के साथ शेयर करें और रोजाना Sarkari Job Alerts पाएं!`,
        `#SarkariResult #SarkariNaukri #JobAlert`
      )

      return lines.join('\n')
    } else {
      const icon = n.type === 'result' ? '✅' : n.type === 'admit_card' ? '📄' : n.type === 'answer_key' ? '🔑' : '📢'

      const lines = [
        `🚨 ${icon} OFFICIAL ${typeUpper} OUT! 🚨`,
        ``,
        `📌 Title: ${n.title}`,
      ]

      if ((n.exams as any)?.title) {
        lines.push(`🏢 Exam: ${(n.exams as any).title}`)
      }
      if (n.description) {
        const cleanDesc = n.description.replace(/\\n/g, ' ').substring(0, 150)
        lines.push(`📝 Info: ${cleanDesc}${n.description.length > 150 ? '...' : ''}`)
      }

      lines.push(
        ``,
        `👇 Direct Link & Details:`,
        `${itemUrl}`,
        ``,
        `━━━━━━━━━━━━━━━━━━━`,
        `📢 Share with friends & Join for Daily Sarkari Job Alerts!`,
        `#SarkariNaukri #JobAlert`
      )

      return lines.join('\n')
    }
  }

  return lang === 'hi'
    ? `🚨 ${listing.title}\n\n👇 पूरी जानकारी देखें:\n${domain}`
    : `🚨 ${listing.title}\n\n👇 Read Details:\n${domain}`
}

export default function SocialShareModal({ open, onClose, listing }: SocialShareModalProps) {
  const [lang, setLang] = useState<ShareLang>('hi')
  const [postText, setPostText] = useState('')
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (listing) {
      setPostText(generateSocialPostText(listing, lang))
      setCopied(false)
    }
  }, [listing, lang])

  if (!listing) return null

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(postText)
      setCopied(true)
      setTimeout(() => setCopied(false), 2500)
    } catch (err) {
      console.error('Failed to copy:', err)
    }
  }

  const encodedText = encodeURIComponent(postText)

  const whatsappUrl = `https://api.whatsapp.com/send?text=${encodedText}`
  const telegramUrl = `https://t.me/share/url?url=${encodeURIComponent(
    listing.source === 'exam' && listing.originalExam
      ? `https://jobalety.me/exam/${listing.originalExam.slug}`
      : 'https://jobalety.me'
  )}&text=${encodedText}`
  const twitterUrl = `https://twitter.com/intent/tweet?text=${encodedText}`

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="📢 Social Media Post Generator (Hindi / English)"
      width="max-w-xl"
    >
      <div className="space-y-4">
        {/* Info Header */}
        <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-100 rounded-xl p-3 flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-[#1A3C6E] text-white flex items-center justify-center flex-shrink-0 font-bold text-xs">
            <Sparkles size={16} />
          </div>
          <div>
            <p className="text-xs font-bold text-[#0F1C30]">
              Social Media Notification Post Generator
            </p>
            <p className="text-[11px] text-[#5B6880]">
              Direct copy text for WhatsApp, Telegram, Instagram &amp; Twitter.
            </p>
          </div>
        </div>

        {/* Prominent Language Switcher Bar */}
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-2.5 flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-amber-950 flex items-center gap-1.5">
            <Globe size={15} className="text-[#FF7A00]" /> Choose Post Language:
          </span>
          <div className="flex items-center gap-1.5 bg-white p-1 rounded-lg border border-amber-200 shadow-xs">
            <button
              type="button"
              onClick={() => setLang('hi')}
              className={`px-3 py-1.5 text-xs font-bold rounded-md transition-all flex items-center gap-1 ${
                lang === 'hi'
                  ? 'bg-[#FF7A00] text-white shadow-xs scale-[1.02]'
                  : 'text-gray-700 hover:bg-gray-100'
              }`}
            >
              <span>🇮🇳</span> हिंदी (Hindi)
            </button>
            <button
              type="button"
              onClick={() => setLang('en')}
              className={`px-3 py-1.5 text-xs font-bold rounded-md transition-all flex items-center gap-1 ${
                lang === 'en'
                  ? 'bg-[#1A3C6E] text-white shadow-xs scale-[1.02]'
                  : 'text-gray-700 hover:bg-gray-100'
              }`}
            >
              <span>🇬🇧</span> English
            </button>
          </div>
        </div>

        {/* Editable Text Area */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="block text-xs font-bold text-[#0F1C30] uppercase tracking-wider">
              POST PREVIEW &amp; EDITOR
            </label>
            <span className="text-[11px] font-bold text-[#FF7A00]">
              {lang === 'hi' ? '🇮🇳 Hindi Post Active' : '🇬🇧 English Post Active'}
            </span>
          </div>

          <textarea
            value={postText}
            onChange={(e) => setPostText(e.target.value)}
            rows={11}
            className="w-full border border-gray-200 rounded-xl p-3.5 text-xs text-[#0F1C30] font-sans leading-relaxed outline-none focus:border-[#1A3C6E] focus:ring-2 focus:ring-[#1A3C6E]/10 bg-gray-50/50"
          />
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2">
          {/* Copy Button */}
          <button
            onClick={handleCopy}
            className={`flex-1 flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl font-bold text-xs transition-all shadow-sm ${
              copied
                ? 'bg-emerald-600 text-white'
                : 'bg-[#1A3C6E] hover:bg-[#122C52] text-white'
            }`}
          >
            {copied ? <Check size={16} /> : <Copy size={16} />}
            <span>{copied ? 'Copied to Clipboard! ✓' : '📋 Copy Hindi Post Text'}</span>
          </button>

          {/* Social Quick Share Links */}
          <div className="flex items-center gap-2 justify-center">
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 bg-[#25D366] hover:bg-[#20bd5a] text-white px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all shadow-sm"
              title="Share to WhatsApp"
            >
              <MessageCircle size={15} />
              <span>WhatsApp</span>
            </a>
            <a
              href={telegramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 bg-[#229ED9] hover:bg-[#1d8cb0] text-white px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all shadow-sm"
              title="Share to Telegram"
            >
              <Send size={15} />
              <span>Telegram</span>
            </a>
            <a
              href={twitterUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 bg-[#1DA1F2] hover:bg-[#1a91da] text-white px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all shadow-sm"
              title="Share to Twitter / X"
            >
              <Share2 size={15} />
              <span className="hidden sm:inline">X</span>
            </a>
          </div>
        </div>
      </div>
    </Modal>
  )
}
