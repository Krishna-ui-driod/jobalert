// lib/utils.ts — cn() helper & markdown table sanitization helpers
import { type ClassValue, clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/**
 * Detects if Markdown text contains malformed table patterns.
 * Returns true if table-like lines exist but fail GFM table specifications.
 */
export function detectMalformedTable(text: string | null | undefined): boolean {
  if (!text || typeof text !== 'string' || !text.includes('|')) {
    return false
  }

  const lines = text.split('\n')
  let i = 0

  // Regex to match GFM table delimiter row (e.g. |---|---| or | --- | :---: | or --- | ---)
  const delimiterRegex = /^\|?\s*:?-+:?\s*(?:\|\s*:?-+:?\s*)+\|?$/

  while (i < lines.length) {
    const trimmedLine = lines[i].trim()

    // Check if line contains '|' and has actual content
    if (trimmedLine.includes('|') && trimmedLine.length > 1) {
      const block: string[] = []

      while (i < lines.length && lines[i].trim().includes('|') && lines[i].trim().length > 1) {
        block.push(lines[i].trim())
        i++
      }

      // If 2 or more consecutive lines contain '|', check validity
      if (block.length >= 2) {
        // 1. Check if index 1 (second line of block) is a valid delimiter separator row
        const hasDelimiter = delimiterRegex.test(block[1])

        if (!hasDelimiter) {
          return true
        }

        // Helper to count pipe-separated columns in a row
        const getColumnCount = (line: string) => {
          const normalized = line.replace(/^\|/, '').replace(/\|$/, '')
          return normalized.split('|').length
        }

        const headerCols = getColumnCount(block[0])
        const delimiterCols = getColumnCount(block[1])

        if (headerCols !== delimiterCols) {
          return true
        }

        // Check each data row (index 2 onwards)
        for (let r = 2; r < block.length; r++) {
          const rowCols = getColumnCount(block[r])
          if (rowCols !== headerCols) {
            return true
          }
        }
      }
    } else {
      i++
    }
  }

  return false
}

/**
 * Safely parses any date string format (ISO YYYY-MM-DD, DD-MM-YYYY, DD/MM/YYYY, etc.) into a valid Date object.
 */
export function parseDateSafe(d?: string | null): Date | null {
  if (!d || typeof d !== 'string' || !d.trim()) return null
  const str = d.trim()

  // Try standard parse first (handles ISO strings and standard dates)
  let date = new Date(str)
  if (!isNaN(date.getTime())) return date

  // Try parsing Indian / European numeric formats (DD-MM-YYYY or DD/MM/YYYY)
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
 * Calculates auto_delete_at date by adding specified days (default 10) to application_end date.
 * E.g. application_end = '2026-08-20' -> auto_delete_at = '2026-08-30'
 */
export function calculateAutoDeleteDate(appEnd?: string | null, daysOffset: number = 10): string {
  if (!appEnd || !appEnd.trim()) return ''
  try {
    const d = parseDateSafe(appEnd)
    if (!d) return ''
    d.setDate(d.getDate() + daysOffset)
    return d.toISOString().split('T')[0]
  } catch {
    return ''
  }
}

/**
 * Automatically fixes malformed Markdown tables by inserting a missing delimiter row (|---|---|) if missing.
 */
export function ensureValidMarkdownTable(text: string | null | undefined): string {
  if (!text || typeof text !== 'string' || !text.includes('|')) {
    return text ?? ''
  }

  const lines = text.split('\n')
  const resultLines: string[] = []
  const delimiterRegex = /^\|?\s*:?-+:?\s*(?:\|\s*:?-+:?\s*)+\|?$/

  let i = 0
  while (i < lines.length) {
    const trimmedLine = lines[i].trim()

    if (trimmedLine.includes('|') && trimmedLine.length > 1) {
      const block: string[] = []
      while (i < lines.length && lines[i].trim().includes('|') && lines[i].trim().length > 1) {
        block.push(lines[i].trim())
        i++
      }

      if (block.length >= 1) {
        const firstLine = block[0]
        const hasDelimiter = block.length > 1 && delimiterRegex.test(block[1])

        if (!hasDelimiter) {
          const colCount = firstLine.replace(/^\|/, '').replace(/\|$/, '').split('|').length
          const generatedDelimiter = '| ' + Array(colCount).fill('---').join(' | ') + ' |'
          resultLines.push(firstLine)
          resultLines.push(generatedDelimiter)
          for (let k = 1; k < block.length; k++) {
            resultLines.push(block[k])
          }
        } else {
          block.forEach(line => resultLines.push(line))
        }
      }
    } else {
      resultLines.push(lines[i])
      i++
    }
  }

  return resultLines.join('\n')
}

/**
 * Computes status ('upcoming' | 'active' | 'closed' | 'result_declared') based on dates.
 * - If status is 'result_declared', keeps 'result_declared'
 * - If status is explicitly 'active', keeps 'active'
 * - If today < application_start => 'upcoming'
 * - If today > application_end => 'closed'
 */
import { computeUnifiedJobStatus } from './formatters'

/**
 * Computes status ('upcoming' | 'active' | 'closed' | 'result_declared') using unified rules.
 */
export function computeExamStatus(
  appStart?: string | null,
  appEnd?: string | null,
  currentStatus?: string | null
): 'upcoming' | 'active' | 'closed' | 'result_declared' {
  return computeUnifiedJobStatus({
    status: currentStatus,
    application_start: appStart,
    application_end: appEnd,
  })
}

