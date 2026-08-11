'use client'

import { useState, useEffect } from 'react'
import Modal from '@/components/ui/Modal'
import { Copy, Check, Share2, Send, ExternalLink, Sparkles, MessageCircle } from 'lucide-react'
import { UnifiedListing } from './exams/ExamsTable'

interface SocialShareModalProps {
  open: boolean
  onClose: () => void
  listing: UnifiedListing | null
}

export function generateSocialPostText(listing: UnifiedListing): string {
  const domain = 'https://jobalety.me'
  
  if (listing.source === 'exam' && listing.originalExam) {
    const e = listing.originalExam
    const examUrl = `${domain}/exam/${e.slug}`
    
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
  } else if (listing.originalNotif) {
    const n = listing.originalNotif
    const typeUpper = (n.type || '').toUpperCase().replace('_', ' ')
    const icon = n.type === 'result' ? '✅' : n.type === 'admit_card' ? '📄' : n.type === 'answer_key' ? '🔑' : '📢'
    
    const examSlug = (n.exams as any)?.slug
    const itemUrl = examSlug ? `${domain}/exam/${examSlug}` : (n.link_url || n.pdf_url || domain)
    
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
  
  return `🚨 ${listing.title}\n\n👇 Read Details:\n${domain}`
}

export default function SocialShareModal({ open, onClose, listing }: SocialShareModalProps) {
  const [postText, setPostText] = useState('')
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (listing) {
      setPostText(generateSocialPostText(listing))
      setCopied(false)
    }
  }, [listing])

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
      title="📢 Social Media Post Generator"
      width="max-w-xl"
    >
      <div className="space-y-4">
        <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-100 rounded-xl p-3.5 flex items-start gap-3">
          <div className="w-8 h-8 rounded-lg bg-[#1A3C6E] text-white flex items-center justify-center flex-shrink-0 font-bold text-xs mt-0.5">
            <Sparkles size={16} />
          </div>
          <div>
            <p className="text-xs font-bold text-[#0F1C30]">
              Ready-to-Post Social Media Notification
            </p>
            <p className="text-xs text-[#5B6880] mt-0.5">
              Copy this formatted message and post directly to Telegram, WhatsApp, Twitter, or Instagram. Includes direct page link: <code className="bg-white/80 px-1 py-0.5 rounded text-blue-700 font-mono text-[11px]">https://jobalety.me/exam/...</code>
            </p>
          </div>
        </div>

        {/* Editable Text Area */}
        <div>
          <label className="block text-xs font-bold text-[#0F1C30] uppercase tracking-wider mb-1.5">
            Post Preview &amp; Editor
          </label>
          <textarea
            value={postText}
            onChange={(e) => setPostText(e.target.value)}
            rows={10}
            className="w-full border border-gray-200 rounded-xl p-3.5 text-xs text-[#0F1C30] font-mono leading-relaxed outline-none focus:border-[#1A3C6E] focus:ring-2 focus:ring-[#1A3C6E]/10 bg-gray-50/50"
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
            <span>{copied ? 'Copied to Clipboard! ✓' : '📋 Copy Post Text'}</span>
          </button>

          {/* Social Quick Share Links */}
          <div className="flex items-center gap-2 justify-center">
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 bg-[#25D366] hover:bg-[#20bd5a] text-white px-3 py-2.5 rounded-xl text-xs font-bold transition-all shadow-sm"
              title="Share to WhatsApp"
            >
              <MessageCircle size={15} />
              <span className="hidden sm:inline">WhatsApp</span>
            </a>
            <a
              href={telegramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 bg-[#229ED9] hover:bg-[#1d8cb0] text-white px-3 py-2.5 rounded-xl text-xs font-bold transition-all shadow-sm"
              title="Share to Telegram"
            >
              <Send size={15} />
              <span className="hidden sm:inline">Telegram</span>
            </a>
            <a
              href={twitterUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 bg-[#1DA1F2] hover:bg-[#1a91da] text-white px-3 py-2.5 rounded-xl text-xs font-bold transition-all shadow-sm"
              title="Share to Twitter / X"
            >
              <Share2 size={15} />
              <span className="hidden sm:inline">X / Twitter</span>
            </a>
          </div>
        </div>
      </div>
    </Modal>
  )
}
