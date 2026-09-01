import { NextRequest, NextResponse } from 'next/server'
import { getAiSettings, getKeyForProvider } from '@/lib/aiSettings'

export const runtime = 'nodejs'
export const maxDuration = 25 // Netlify cap: 10s free / 26s pro. Inner abort controller handles user-facing timeout.

function extractJsonFromText(rawResponse: string): any {
  if (!rawResponse || !rawResponse.trim()) return null

  let clean = rawResponse.trim()
  clean = clean.replace(/```json\s*/gi, '').replace(/```\s*/g, '').trim()

  const firstBrace = clean.indexOf('{')
  const lastBrace = clean.lastIndexOf('}')

  if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
    clean = clean.substring(firstBrace, lastBrace + 1)
  }

  try {
    return JSON.parse(clean)
  } catch (err1) {
    try {
      const sanitized = clean
        .replace(/[\x00-\x1F\x7F-\x9F]/g, (match) => {
          if (match === '\n') return '\\n'
          if (match === '\r') return '\\r'
          if (match === '\t') return '\\t'
          return ''
        })
        .replace(/,\s*([\}\]])/g, '$1')

      return JSON.parse(sanitized)
    } catch (err2) {
      console.warn('[extract-url] Sanitized JSON parse failed:', err2)
      return null
    }
  }
}

/**
 * Extracts and cleans text and relevant links from raw HTML
 */
function cleanHtmlForAi(html: string, baseUrl: string): { text: string; links: string[] } {
  // 1. Extract links with anchor texts
  const linkMatches: string[] = []
  const linkRegex = /<a\s+[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi
  let match: RegExpExecArray | null

  while ((match = linkRegex.exec(html)) !== null) {
    const rawHref = match[1].trim()
    const anchorText = match[2].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()

    // Ignore anchors, javascript: links, tel/mailto, or empty links
    if (!rawHref || rawHref.startsWith('#') || rawHref.startsWith('javascript:') || rawHref.startsWith('mailto:') || rawHref.startsWith('tel:')) {
      continue
    }

    try {
      const absoluteUrl = new URL(rawHref, baseUrl).toString()
      // Prioritize relevant job/exam links
      const lower = (anchorText + ' ' + absoluteUrl).toLowerCase()
      if (
        lower.includes('apply') ||
        lower.includes('notification') ||
        lower.includes('pdf') ||
        lower.includes('official') ||
        lower.includes('portal') ||
        lower.includes('result') ||
        lower.includes('admit') ||
        lower.includes('answer') ||
        lower.includes('syllabus') ||
        lower.includes('website') ||
        lower.includes('download') ||
        lower.includes('link')
      ) {
        linkMatches.push(`- "${anchorText || 'Direct Link'}": ${absoluteUrl}`)
      }
    } catch (_) {}
  }

  // 2. Clean HTML content
  let clean = html
    // Remove unwanted heavy/non-content tags
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, ' ')
    .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, ' ')
    .replace(/<svg\b[^<]*(?:(?!<\/svg>)<[^<]*)*<\/svg>/gi, ' ')
    .replace(/<noscript\b[^<]*(?:(?!<\/noscript>)<[^<]*)*<\/noscript>/gi, ' ')
    .replace(/<iframe\b[^<]*(?:(?!<\/iframe>)<[^<]*)*<\/iframe>/gi, ' ')
    .replace(/<header\b[^<]*(?:(?!<\/header>)<[^<]*)*<\/header>/gi, ' ')
    .replace(/<footer\b[^<]*(?:(?!<\/footer>)<[^<]*)*<\/footer>/gi, ' ')
    .replace(/<nav\b[^<]*(?:(?!<\/nav>)<[^<]*)*<\/nav>/gi, ' ')

  // Convert table cells and headers to readable text
  clean = clean
    .replace(/<th\b[^>]*>([\s\S]*?)<\/th>/gi, ' | $1')
    .replace(/<td\b[^>]*>([\s\S]*?)<\/td>/gi, ' | $1')
    .replace(/<\/tr>/gi, ' |\n')
    .replace(/<\/p>|<\/div>|<br\s*\/?>|<li>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n\s*\n+/g, '\n\n')
    .trim()

  // Truncate to ~25,000 characters for token efficiency
  if (clean.length > 25000) {
    clean = clean.substring(0, 25000) + '\n\n[Content truncated for length]'
  }

  // Deduplicate and cap extracted links to top 30
  const uniqueLinks = Array.from(new Set(linkMatches)).slice(0, 30)

  return { text: clean, links: uniqueLinks }
}

// ── Google Gemini REST API ──────────────────────────────────────────────────
async function callGemini(apiKey: string, modelName: string, prompt: string, signal?: AbortSignal) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${apiKey}`
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { responseMimeType: 'application/json' },
    }),
    signal,
  })

  if (!res.ok) {
    const errBody = await res.text()
    const lowerErr = errBody.toLowerCase()
    if (
      (res.status === 401 || res.status === 403) &&
      (lowerErr.includes('api key') || lowerErr.includes('api_key') || lowerErr.includes('permission_denied'))
    ) {
      const keyErr: any = new Error('Invalid Google Gemini API Key. Please check your key in Admin Settings.')
      keyErr.isApiKeyError = true
      throw keyErr
    }
    throw new Error(`[Gemini ${res.status}] ${modelName}: ${errBody}`)
  }

  const json = await res.json()
  return json?.candidates?.[0]?.content?.parts?.[0]?.text ?? ''
}

// ── OpenAI REST API ─────────────────────────────────────────────────────────
async function callOpenAI(apiKey: string, modelName: string, prompt: string, signal?: AbortSignal) {
  const targetModel = modelName || 'gpt-4o-mini'
  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: targetModel,
      messages: [
        { role: 'system', content: 'You are an AI specialized in returning ONLY structured JSON responses.' },
        { role: 'user', content: prompt },
      ],
      response_format: { type: 'json_object' },
      temperature: 0.1,
    }),
    signal,
  })

  if (!res.ok) {
    const errText = await res.text()
    throw new Error(`[OpenAI ${res.status}] ${errText}`)
  }

  const json = await res.json()
  return json?.choices?.[0]?.message?.content ?? ''
}

// ── OpenRouter Unified API ──────────────────────────────────────────────────
async function callOpenRouter(apiKey: string, modelName: string, prompt: string, signal?: AbortSignal) {
  let targetModel = modelName || 'google/gemini-2.5-flash'
  const JSON_MODE_SUPPORTED = ['openai/', 'mistralai/', 'anthropic/']
  const supportsJsonMode = JSON_MODE_SUPPORTED.some(prefix => targetModel.startsWith(prefix))

  const headers = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${apiKey}`,
    'HTTP-Referer': 'https://jobalert.in',
    'X-Title': 'JobAlert Admin AI Extractor',
  }

  let res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model: targetModel,
      messages: [
        { role: 'system', content: 'You are an AI specialized in returning ONLY valid JSON responses.' },
        { role: 'user', content: prompt },
      ],
      temperature: 0.1,
      max_tokens: 5000,
      ...(supportsJsonMode ? { response_format: { type: 'json_object' } } : {}),
    }),
    signal,
  })

  if (!res.ok) {
    const errText = await res.text()
    throw new Error(`[OpenRouter ${res.status}] ${targetModel}: ${errText}`)
  }

  const json = await res.json()
  return json?.choices?.[0]?.message?.content ?? ''
}

export async function POST(req: NextRequest) {
  const abortController = new AbortController()
  const timeoutId = setTimeout(() => abortController.abort(), 120000) // 2 min timeout

  try {
    const body = await req.json()
    const targetUrl = (body.url || '').trim()
    const contentType = (body.contentType || 'new_job').trim().toLowerCase()

    if (!targetUrl || !targetUrl.startsWith('http')) {
      clearTimeout(timeoutId)
      return NextResponse.json({ error: 'Please enter a valid webpage URL (starting with http:// or https://).' }, { status: 400 })
    }

    // 1. Fetch webpage with browser-like headers
    console.log(`[extract-url] Fetching webpage: ${targetUrl}`)
    let htmlContent = ''
    try {
      const pageRes = await fetch(targetUrl, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.9,hi;q=0.8',
          'Cache-Control': 'no-cache',
        },
        signal: abortController.signal,
      })

      if (!pageRes.ok) {
        throw new Error(`Webpage returned HTTP ${pageRes.status} (${pageRes.statusText})`)
      }

      htmlContent = await pageRes.text()
    } catch (fetchErr: any) {
      clearTimeout(timeoutId)
      return NextResponse.json(
        { error: `Could not fetch the webpage: ${fetchErr.message || 'Connection failed'}. Please check the URL or upload a PDF instead.` },
        { status: 400 }
      )
    }

    if (!htmlContent || htmlContent.length < 100) {
      clearTimeout(timeoutId)
      return NextResponse.json({ error: 'The webpage returned empty content. Please verify the URL.' }, { status: 400 })
    }

    // 2. Parse and clean HTML
    const { text: cleanedText, links: foundLinks } = cleanHtmlForAi(htmlContent, targetUrl)

    // 3. Resolve AI Provider and Keys
    const savedSettings = await getAiSettings()
    const headerProvider = (req.headers.get('x-ai-provider') || '').trim().toLowerCase()
    const headerModel = (req.headers.get('x-ai-model') || '').trim()

    let provider = headerProvider || savedSettings.ai_provider || 'gemini'
    let apiKey = getKeyForProvider(provider, savedSettings) || savedSettings.ai_api_key

    if (!apiKey) {
      clearTimeout(timeoutId)
      return NextResponse.json(
        { error: `No API key configured for ${provider.toUpperCase()}. Please configure your key in Admin Settings.` },
        { status: 401 }
      )
    }

    const modelName = headerModel || (provider === savedSettings.ai_provider ? savedSettings.ai_model : '') || ''

    // 4. Build Extraction Prompt
    const linksSection = foundLinks.length > 0
      ? `\n\n--- EXTRACTED WEBPAGE HYPERLINKS ---\nUse these exact URLs to populate "official_link", "direct_link", and table links:\n${foundLinks.join('\n')}\n---`
      : ''

    const prompt = `You are an expert Indian government job data extractor.
Analyze the following webpage content and extract all relevant recruitment/exam details into the exact JSON schema.
Source URL: ${targetUrl}

${linksSection}

--- WEBPAGE TEXT CONTENT ---
${cleanedText}
---

Output ONLY a valid JSON object matching this exact structure:
{
  "title": "Clean, descriptive title (e.g. UPSC Civil Services Prelims 2026 Online Form)",
  "department": "Name of the Organization / Conducting Body (e.g. Union Public Service Commission)",
  "qualification": "Brief minimum qualification (e.g. Graduate in any stream)",
  "age_limit": "Age criteria (e.g. 21-32 Years as on 01/08/2026)",
  "application_start": "YYYY-MM-DD (e.g. 2026-02-14) or null",
  "application_end": "YYYY-MM-DD (e.g. 2026-03-05) or null",
  "exam_date": "Date of Exam or null (e.g. 2026-05-24)",
  "total_posts": "Total number of vacancies as number or string (e.g. 1056)",
  "official_link": "The OFFICIAL GOVERNMENT WEBSITE of the conducting body (e.g. upsc.gov.in, ssc.nic.in). Use ONLY .gov.in or .nic.in or official portal URLs from extracted hyperlinks. NOT the current page URL.",
  "apply_link": "The DIRECT ONLINE APPLICATION / REGISTRATION LINK (e.g. upsconline.nic.in/register or the 'Apply Online' button URL). Look for links with text containing 'apply', 'register', 'apply online', 'application form'. Use exact URL from extracted hyperlinks.",
  "direct_link": "The DIRECT PDF DOWNLOAD LINK to the official notification document (URL ending in .pdf or a link with anchor text 'notification', 'advt', 'advertisement', 'official notice', 'download pdf'). Use exact URL from extracted hyperlinks.",
  "is_all_india": true,
  "suggested_tags": ["UPSC", "Graduate", "All India", "New Job"],
  "details": {
    "overview": "2-3 sentence overview of this notification.",
    "eligibility": "Eligibility criteria, educational qualification details, and age relaxation rules.",
    "vacancy_details": "MANDATORY Markdown Table of Post Name, Category Vacancies (UR, OBC, EWS, SC, ST), Total Posts, and Qualification.",
    "application_fee": "MANDATORY Markdown Table of Application Fee by Category (General/OBC, SC/ST/PwD, Female) and Payment Mode.",
    "important_dates_note": "MANDATORY Markdown Table of Application Start, Last Date, Correction Window, Admit Card, and Exam Date.",
    "selection_process": "Stages of examination (e.g. Prelims, Mains, Interview, Physical/Medical Test).",
    "how_to_apply": "Step-by-step instructions on how candidates can apply online.",
    "stipend_benefits": "Pay Scale / Salary details."
  }
}`

    // 5. Call AI Engine
    console.log(`[extract-url] Calling AI engine: ${provider} (Model: ${modelName || 'default'})`)
    let rawResponse = ''

    if (provider === 'openai') {
      rawResponse = await callOpenAI(apiKey, modelName, prompt, abortController.signal)
    } else if (provider === 'openrouter') {
      try {
        rawResponse = await callOpenRouter(apiKey, modelName, prompt, abortController.signal)
      } catch (orErr: any) {
        // Fallback to Gemini if OpenRouter credit error
        const geminiKey = savedSettings.gemini_api_key || (savedSettings.ai_provider === 'gemini' ? savedSettings.ai_api_key : '')
        if (geminiKey) {
          console.warn('[extract-url] OpenRouter failed — auto-falling back to Google Gemini!')
          for (const m of ['gemini-3.6-flash', 'gemini-3.7-flash', 'gemini-3.5-flash', 'gemini-flash-latest']) {
            try {
              rawResponse = await callGemini(geminiKey, m, prompt, abortController.signal)
              if (rawResponse) { provider = 'gemini'; break }
            } catch (_) {}
          }
        }
        if (!rawResponse) throw orErr
      }
    } else {
      // Default: Google Gemini direct API
      const geminiCandidateModels = modelName
        ? [modelName]
        : ['gemini-3.6-flash', 'gemini-3.7-flash', 'gemini-3.5-flash', 'gemini-flash-latest']

      let lastErr: any = null
      for (const m of geminiCandidateModels) {
        try {
          rawResponse = await callGemini(apiKey, m, prompt, abortController.signal)
          if (rawResponse) break
        } catch (err: any) {
          if (err.isApiKeyError) throw err
          lastErr = err
        }
      }
      if (!rawResponse && lastErr) throw lastErr
    }

    clearTimeout(timeoutId)

    const parsedData = extractJsonFromText(rawResponse)
    if (!parsedData || typeof parsedData !== 'object') {
      return NextResponse.json({ error: 'AI could not format the webpage data into structured JSON. Please try another URL or upload the notification PDF.' }, { status: 502 })
    }

    return NextResponse.json({
      success: true,
      provider,
      sourceUrl: targetUrl,
      data: parsedData,
    })
  } catch (error: any) {
    clearTimeout(timeoutId)
    console.error('[extract-url] Error:', error)
    if (error.name === 'AbortError') {
      return NextResponse.json({ error: 'Extraction timed out. The webpage was slow to load or AI response took too long.' }, { status: 504 })
    }
    return NextResponse.json({ error: error.message || 'An error occurred while extracting from URL.' }, { status: 500 })
  }
}
