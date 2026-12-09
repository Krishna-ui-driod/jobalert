/**
 * Shared Indian locale formatting utilities for JobAlert Public Frontend.
 */

/**
 * Safely parses string or Date into a valid Date object.
 * Handles ISO strings, timestamps, and DD-MM-YYYY / DD/MM/YYYY formats.
 */
export function parseDateSafe(d?: string | number | Date | null): Date | null {
  if (!d) return null
  if (d instanceof Date) return isNaN(d.getTime()) ? null : d
  if (typeof d === 'number') {
    const date = new Date(d)
    return isNaN(date.getTime()) ? null : date
  }

  const str = String(d).trim()
  if (!str) return null

  // Try standard parse
  let date = new Date(str)
  if (!isNaN(date.getTime())) return date

  // Try DD-MM-YYYY or DD/MM/YYYY
  const parts = str.split(/[-/]/)
  if (parts.length === 3) {
    const day = parseInt(parts[0], 10)
    const month = parseInt(parts[1], 10) - 1
    const year = parseInt(parts[2], 10)
    if (!isNaN(day) && !isNaN(month) && !isNaN(year) && year > 1900) {
      date = new Date(year, month, day)
      if (!isNaN(date.getTime())) return date
    }
  }

  return null
}

/**
 * Converts any date representation (DD-MM-YYYY, DD/MM/YYYY, DD Mon YYYY, ISO string, Date object)
 * into standard YYYY-MM-DD format for database storage.
 * Returns null if input is empty or unparseable.
 */
export function formatToIsoDate(d?: string | number | Date | null): string | null {
  if (!d) return null
  const date = parseDateSafe(d)
  if (!date) return null

  const year = date.getFullYear()
  const month = (date.getMonth() + 1).toString().padStart(2, '0')
  const day = date.getDate().toString().padStart(2, '0')

  return `${year}-${month}-${day}`
}

/**
 * Computes single unified status across Admin and User panel.
 */
export function computeUnifiedJobStatus(exam: {
  status?: string | null
  application_start?: string | null
  application_end?: string | null
}): 'upcoming' | 'active' | 'closed' | 'result_declared' {
  const currentStatus = exam.status

  // Explicit status set by admin is the primary source of truth
  if (currentStatus === 'result_declared') return 'result_declared'
  if (currentStatus === 'closed') return 'closed'
  if (currentStatus === 'upcoming') return 'upcoming'
  if (currentStatus === 'active') return 'active'

  // Fallback date-based calculation if status is null or unassigned
  const today = new Date()
  today.setHours(0, 0, 0, 0)

  if (exam.application_end && exam.application_end.trim()) {
    const end = parseDateSafe(exam.application_end)
    if (end) {
      end.setHours(23, 59, 59, 999)
      if (today.getTime() > end.getTime()) {
        return 'closed'
      }
    }
  }

  if (exam.application_start && exam.application_start.trim()) {
    const start = parseDateSafe(exam.application_start)
    if (start) {
      start.setHours(0, 0, 0, 0)
      if (today.getTime() < start.getTime()) {
        return 'upcoming'
      }
    }
  }

  return 'active'
}

/**
 * Returns true if an exam is archived/closed or its application end date has passed.
 */
export function isExamExpired(exam: {
  status?: string | null
  application_end?: string | null
}): boolean {
  if (exam.status === 'closed') return true
  if (exam.application_end && exam.application_end.trim()) {
    const end = parseDateSafe(exam.application_end)
    if (end) {
      end.setHours(23, 59, 59, 999)
      if (Date.now() > end.getTime()) {
        return true
      }
    }
  }
  return false
}

/**
 * Always formats dates as "DD Mon YYYY" (e.g. "21 Aug 2026").
 * Returns "—" if input is empty or invalid.
 */
export function formatIndianDate(d?: string | number | Date | null): string {
  const date = parseDateSafe(d)
  if (!date) return "—"
  
  const day = date.getDate().toString().padStart(2, '0')
  const month = date.toLocaleDateString("en-IN", { month: "short" })
  const year = date.getFullYear()
  
  return `${day} ${month} ${year}`
}

/**
 * Formats numbers into Indian digit grouping style (e.g., 1,00,000).
 */
export function formatIndianNumber(num?: number | string | null): string {
  if (num === null || num === undefined || num === '') return '0'
  const val = typeof num === 'string' ? parseFloat(num.replace(/,/g, '')) : num
  if (isNaN(val)) return String(num)
  
  return new Intl.NumberFormat('en-IN').format(val)
}

/**
 * Formats currency values into Indian style with ₹ symbol and Indian grouping (e.g. ₹1,00,000).
 * Handles string ranges like "25000 - 50000" or raw text containing numbers.
 */
export function formatIndianCurrency(val?: number | string | null): string {
  if (val === null || val === undefined || val === '') return '—'
  
  if (typeof val === 'number') {
    return `₹${formatIndianNumber(val)}`
  }

  const str = String(val).trim()
  if (!str) return '—'

  // If already starts with ₹, Rs., INR, clean it up
  const cleanStr = str.replace(/^(₹|Rs\.?|INR)\s*/i, '')
  
  // Check if numeric string
  const num = parseFloat(cleanStr.replace(/,/g, ''))
  if (!isNaN(num) && String(num) === cleanStr.replace(/,/g, '').trim()) {
    return `₹${formatIndianNumber(num)}`
  }

  // Handle ranges like "25,000 - 50,000"
  if (cleanStr.includes('-')) {
    const parts = cleanStr.split('-')
    const formattedParts = parts.map(p => {
      const pNum = parseFloat(p.trim().replace(/,/g, ''))
      return !isNaN(pNum) ? `₹${formatIndianNumber(pNum)}` : p.trim()
    })
    return formattedParts.join(' - ')
  }

  return `₹${cleanStr}`
}

/**
 * Formats relative timestamps naturally for Indian users (e.g. "Today", "Yesterday", "2 hours ago").
 */
export function formatRelativeTime(d?: string | number | Date | null): string {
  const date = parseDateSafe(d)
  if (!date) return '—'

  const now = new Date()
  const diffMs = now.getTime() - date.getTime()
  const diffSec = Math.floor(diffMs / 1000)
  const diffMin = Math.floor(diffSec / 60)
  const diffHours = Math.floor(diffMin / 60)

  // Same calendar day
  if (
    date.getDate() === now.getDate() &&
    date.getMonth() === now.getMonth() &&
    date.getFullYear() === now.getFullYear()
  ) {
    if (diffMin < 1) return 'Just now'
    if (diffMin < 60) return `${diffMin} min ago`
    return `${diffHours} ${diffHours === 1 ? 'hour' : 'hours'} ago`
  }

  // Yesterday
  const yesterday = new Date(now)
  yesterday.setDate(now.getDate() - 1)
  if (
    date.getDate() === yesterday.getDate() &&
    date.getMonth() === yesterday.getMonth() &&
    date.getFullYear() === yesterday.getFullYear()
  ) {
    return 'Yesterday'
  }

  // Older: format as DD Mon YYYY
  return formatIndianDate(date)
}
