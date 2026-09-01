import { NextRequest, NextResponse } from 'next/server'
import { getAiSettings, getKeyForProvider } from '@/lib/aiSettings'

export const runtime = 'nodejs'
export const maxDuration = 25 // Netlify cap: 10s free / 26s pro. Inner abort controller handles user-facing timeout.

function extractJsonFromText(rawResponse: string): any {
  if (!rawResponse || !rawResponse.trim()) return null

  let clean = rawResponse.trim()

  // Remove markdown code fences if present
  clean = clean.replace(/```json\s*/gi, '').replace(/```\s*/g, '').trim()

  // Find boundaries of the JSON object
  const firstBrace = clean.indexOf('{')
  const lastBrace = clean.lastIndexOf('}')

  if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
    clean = clean.substring(firstBrace, lastBrace + 1)
  }

  // Attempt 1: Direct JSON.parse
  try {
    return JSON.parse(clean)
  } catch (err1) {
    // Attempt 2: Clean unescaped newlines inside strings and control characters
    try {
      const sanitized = clean
        .replace(/[\x00-\x1F\x7F-\x9F]/g, (match) => {
          if (match === '\n') return '\\n'
          if (match === '\r') return '\\r'
          if (match === '\t') return '\\t'
          return ''
        })
        .replace(/,\s*([\}\]])/g, '$1') // Fix trailing commas

      return JSON.parse(sanitized)
    } catch (err2) {
      console.warn('Sanitized JSON parse failed:', err2)
      return null
    }
  }
}

// ── Google Gemini REST API ──────────────────────────────────────────────────
async function callGemini(apiKey: string, modelName: string, contents: any[], signal?: AbortSignal) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${apiKey}`
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents,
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
      const keyErr: any = new Error(
        'Invalid Google Gemini API Key. Please update your API Key in Admin Settings.'
      )
      keyErr.isApiKeyError = true
      throw keyErr
    }
    throw new Error(`[Gemini ${res.status}] ${modelName}: ${errBody}`)
  }

  const json = await res.json()
  return json?.candidates?.[0]?.content?.parts?.[0]?.text ?? ''
}

// ── OpenAI REST API (GPT-4o / GPT-4o-mini / JSON Mode) ───────────────────────
async function callOpenAI(
  apiKey: string,
  modelName: string,
  promptText: string,
  extractedText?: string,
  imageBuffer?: { mime: string; data: string },
  signal?: AbortSignal
) {
  const targetModel = modelName || 'gpt-4o-mini'
  const userContent: any[] = []

  if (extractedText) {
    userContent.push({
      type: 'text',
      text: `${promptText}\n\nDocument Text Content:\n---\n${extractedText}\n---`,
    })
  } else if (imageBuffer) {
    userContent.push({ type: 'text', text: promptText })
    userContent.push({
      type: 'image_url',
      image_url: { url: `data:${imageBuffer.mime};base64,${imageBuffer.data}` },
    })
  } else {
    userContent.push({ type: 'text', text: promptText })
  }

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
        { role: 'user', content: userContent },
      ],
      response_format: { type: 'json_object' },
      temperature: 0.2,
    }),
    signal,
  })

  if (!res.ok) {
    const errText = await res.text()
    if (res.status === 401 || res.status === 403 || errText.toLowerCase().includes('api key')) {
      const keyErr: any = new Error('Invalid OpenAI API Key. Please check your key in Admin Settings.')
      keyErr.isApiKeyError = true
      throw keyErr
    }
    throw new Error(`[OpenAI ${res.status}] ${errText}`)
  }

  const json = await res.json()
  return json?.choices?.[0]?.message?.content ?? ''
}

// ── Anthropic Claude API ─────────────────────────────────────────────────────
async function callAnthropic(
  apiKey: string,
  modelName: string,
  promptText: string,
  extractedText?: string,
  imageBuffer?: { mime: string; data: string },
  signal?: AbortSignal
) {
  const targetModel = modelName || 'claude-3-5-sonnet-20241022'
  const contentBlocks: any[] = []

  if (extractedText) {
    contentBlocks.push({
      type: 'text',
      text: `${promptText}\n\nDocument Text Content:\n---\n${extractedText}\n---`,
    })
  } else if (imageBuffer) {
    contentBlocks.push({
      type: 'image',
      source: {
        type: 'base64',
        media_type: imageBuffer.mime,
        data: imageBuffer.data,
      },
    })
    contentBlocks.push({ type: 'text', text: promptText })
  } else {
    contentBlocks.push({ type: 'text', text: promptText })
  }

  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: targetModel,
      max_tokens: 4000,
      messages: [{ role: 'user', content: contentBlocks }],
    }),
    signal,
  })

  if (!res.ok) {
    const errText = await res.text()
    if (res.status === 401 || res.status === 403 || errText.toLowerCase().includes('api key')) {
      const keyErr: any = new Error('Invalid Anthropic API Key. Please check your Claude key in Admin Settings.')
      keyErr.isApiKeyError = true
      throw keyErr
    }
    throw new Error(`[Claude ${res.status}] ${errText}`)
  }

  const json = await res.json()
  return json?.content?.[0]?.text ?? ''
}

// ── OpenRouter Unified API (All AI Models) ──────────────────────────────────
async function callOpenRouter(
  apiKey: string,
  modelName: string,
  promptText: string,
  extractedText?: string,
  imageBuffer?: { mime: string; data: string },
  signal?: AbortSignal
) {
  let targetModel = modelName || 'google/gemini-2.5-flash'

  // If image/PDF is being sent, ensure model supports vision
  // Known vision-capable OpenRouter models
  const VISION_CAPABLE = [
    'google/', 'anthropic/', 'openai/gpt-4', 'openai/o1', 'meta-llama/llama-3.2',
  ]
  const hasVision = VISION_CAPABLE.some(prefix => targetModel.startsWith(prefix))

  if (imageBuffer && !hasVision) {
    console.warn(`[OpenRouter] Model "${targetModel}" may not support vision — switching to google/gemini-2.5-flash for image input`)
    targetModel = 'google/gemini-2.5-flash'
  }

  const userContent: any[] = []

  if (extractedText) {
    userContent.push({
      type: 'text',
      text: `${promptText}\n\nDocument Text Content:\n---\n${extractedText}\n---`,
    })
  } else if (imageBuffer) {
    userContent.push({ type: 'text', text: promptText })
    userContent.push({
      type: 'image_url',
      image_url: { url: `data:${imageBuffer.mime};base64,${imageBuffer.data}` },
    })
  } else {
    userContent.push({ type: 'text', text: promptText })
  }

  // Models that support json_object response_format via OpenRouter
  const JSON_MODE_SUPPORTED = ['openai/', 'mistralai/', 'anthropic/']
  const supportsJsonMode = JSON_MODE_SUPPORTED.some(prefix => targetModel.startsWith(prefix))

  const buildBody = (withJsonMode: boolean) => ({
    model: targetModel,
    messages: [
      { role: 'system', content: 'You are an AI specialized in returning ONLY valid JSON responses with no extra text or markdown.' },
      { role: 'user', content: userContent },
    ],
    temperature: 0.1,
    max_tokens: 6000,
    ...(withJsonMode ? { response_format: { type: 'json_object' } } : {}),
  })

  const headers = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${apiKey}`,
    'HTTP-Referer': 'https://jobalert.in',
    'X-Title': 'JobAlert Admin AI Extractor',
  }

  // First attempt: with json_object if model supports it, without for Gemini/Llama/etc
  let res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers,
    body: JSON.stringify(buildBody(supportsJsonMode)),
    signal,
  })

  // If 400/422 (unsupported param), retry without response_format
  if ((res.status === 400 || res.status === 422) && supportsJsonMode) {
    console.warn(`[OpenRouter] ${targetModel} rejected json_object mode, retrying without it...`)
    res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers,
      body: JSON.stringify(buildBody(false)),
      signal,
    })
  }

  if (!res.ok) {
    const errText = await res.text()
    const lowerErr = errText.toLowerCase()

    if (res.status === 401 || res.status === 403 || lowerErr.includes('unauthorized') || lowerErr.includes('api key')) {
      const keyErr: any = new Error('Invalid OpenRouter API Key. Please check your key in Admin Settings → AI Provider.')
      keyErr.isApiKeyError = true
      throw keyErr
    }

    // If credits exhausted (402 or credit error) and not already on a free model, auto-retry with free model
    if ((res.status === 402 || lowerErr.includes('credits') || lowerErr.includes('credit limit') || lowerErr.includes('afford')) && !targetModel.endsWith(':free')) {
      console.warn(`[OpenRouter] Credit limit on "${targetModel}" — auto-retrying with free model google/gemini-2.0-flash-exp:free...`)
      try {
        const freeRes = await fetch('https://openrouter.ai/api/v1/chat/completions', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            model: 'google/gemini-2.0-flash-exp:free',
            messages: [
              { role: 'system', content: 'You are an AI specialized in returning ONLY valid JSON responses with no extra text or markdown.' },
              { role: 'user', content: userContent },
            ],
            temperature: 0.1,
            max_tokens: 4000,
          }),
          signal,
        })
        if (freeRes.ok) {
          const freeJson = await freeRes.json()
          const freeContent = freeJson?.choices?.[0]?.message?.content
          if (freeContent) return freeContent
        }
      } catch (freeErr) {
        console.warn('[OpenRouter] Free model retry failed:', freeErr)
      }

      const creditErr: any = new Error('OpenRouter credits exhausted. Switch to Google Gemini engine above (generous free tier), select a :free model, or top-up at openrouter.ai/settings/credits.')
      creditErr.isCreditError = true
      throw creditErr
    }

    throw new Error(`[OpenRouter ${res.status}] ${targetModel}: ${errText}`)
  }

  const json = await res.json()
  return json?.choices?.[0]?.message?.content ?? ''
}

function buildExtractionPrompt(contentType: string = 'new_job'): string {
  const baseInstruction = `You are an expert data extractor specializing in Indian government job notifications, examination results, admit cards, answer keys, syllabus documents, and recruitment announcements.
Analyze the provided official document or image notice thoroughly.`

  if (contentType === 'result' || contentType === 'cut_off') {
    return `${baseInstruction}
This document is an official RESULT / MERIT LIST / CUT-OFF MARKS NOTIFICATION.

Output ONLY a valid JSON object matching this exact schema. Do not include markdown code blocks or conversational text.

Required JSON Schema:
{
  "title": "Clean, descriptive Result title (e.g. SSC CGL 2025 Tier 1 Result & Cut-off Declared)",
  "department": "Conducting Organization / Body (e.g. Staff Selection Commission)",
  "official_link": "Official website / portal URL",
  "direct_link": "Direct link to check score / download merit list PDF if mentioned",
  "linked_exam_hint": "Search query for parent exam (e.g. SSC CGL 2025)",
  "suggested_tags": ["Result", "Cut-off", "Merit List"],
  "details": {
    "overview": "Short 2-3 sentence summary of the result declaration, total candidates qualified, and next steps.",
    "instructions": "Step-by-step instructions for candidates on how to check their result / download score card / roll number list.",
    "cutoff_details": "MANDATORY Markdown Table of category-wise cut-off marks (UR, OBC, EWS, SC, ST, ESM, PwD) and marks distribution if mentioned in the notice.",
    "important_dates_note": "Markdown Table of important result dates, next stage dates (e.g. Tier 2 / Interview / DV schedule)."
  }
}`
  }

  if (contentType === 'admit_card' || contentType === 'exam_date') {
    return `${baseInstruction}
This document is an ADMIT CARD / HALL TICKET / EXAM DATE NOTIFICATION.

Output ONLY a valid JSON object matching this exact schema. Do not include markdown code blocks or conversational text.

Required JSON Schema:
{
  "title": "Clean, descriptive Admit Card title (e.g. UPSC CSE 2026 Prelims Admit Card Out)",
  "department": "Conducting Organization / Body (e.g. Union Public Service Commission)",
  "official_link": "Official website URL",
  "direct_link": "Direct link to download Admit Card / Hall Ticket portal",
  "exam_date": "Exam date or schedule range (e.g. 2026-05-24 or 24 to 28 May 2026)",
  "linked_exam_hint": "Search query for parent exam (e.g. UPSC Civil Services 2026)",
  "suggested_tags": ["Admit Card", "Hall Ticket", "Exam Date"],
  "details": {
    "overview": "Short summary of admit card release, exam dates, and reporting details.",
    "instructions": "Step-by-step instructions on how to download hall ticket and MANDATORY items/documents to bring to the exam centre (Photo ID, Passport photos, Ballpoint pen, etc.).",
    "important_dates_note": "Markdown Table of Admit Card Release Date, Exam Dates, Shift Timings (Shift 1, Shift 2), and Reporting Time.",
    "selection_process": "Exam day guidelines, prohibited items, and biometric verification details."
  }
}`
  }

  if (contentType === 'answer_key') {
    return `${baseInstruction}
This document is an ANSWER KEY / CANDIDATE RESPONSE SHEET / OBJECTION TRACKER NOTIFICATION.

Output ONLY a valid JSON object matching this exact schema. Do not include markdown code blocks or conversational text.

Required JSON Schema:
{
  "title": "Clean, descriptive Answer Key title (e.g. RRB NTPC CBT 2 Official Answer Key & Objection Tracker Released)",
  "department": "Conducting Organization / Body (e.g. Railway Recruitment Boards)",
  "official_link": "Official website URL",
  "direct_link": "Direct link to check response sheet or submit question objections",
  "linked_exam_hint": "Search query for parent exam (e.g. RRB NTPC 2025)",
  "suggested_tags": ["Answer Key", "Response Sheet", "Objection Window"],
  "details": {
    "overview": "Short summary of the answer key release and response sheet availability.",
    "instructions": "Step-by-step guide on how to download response sheets and how to challenge/submit objections against tentative answer keys.",
    "important_dates_note": "Markdown Table with Objection Window Start Date, Objection Window Last Date/Time, and Final Answer Key timeline.",
    "application_fee": "Fee details per question challenged (e.g. Rs. 50 per question, refunded if objection is upheld)."
  }
}`
  }

  if (contentType === 'syllabus') {
    return `${baseInstruction}
This document contains the SYLLABUS, EXAM PATTERN, AND SCHEME OF EXAMINATION.

Output ONLY a valid JSON object matching this exact schema. Do not include markdown code blocks or conversational text.

Required JSON Schema:
{
  "title": "Clean, descriptive Syllabus title (e.g. SSC CHSL 2026 Detailed Syllabus & Exam Pattern)",
  "department": "Conducting Organization / Body",
  "official_link": "Official website URL",
  "linked_exam_hint": "Search query for parent exam",
  "suggested_tags": ["Syllabus", "Exam Pattern", "Selection Process"],
  "details": {
    "overview": "Overview of the scheme of examination, stages/phases (Tier 1, Tier 2, Interview/Skill Test).",
    "exam_pattern": "MANDATORY Markdown Table showing Tier/Paper, Subjects/Sections, Number of Questions, Maximum Marks, Duration, and Negative Marking.",
    "eligibility": "Subject-wise syllabus topics breakdown (General Intelligence, Reasoning, Quantitative Aptitude, English, General Awareness, Technical/Domain subjects).",
    "selection_process": "Selection criteria, qualifying cut-offs, normalization formulas, or physical/skill standards."
  }
}`
  }

  // Default: Full Recruitment / Exam Notification
  return `${baseInstruction}
Output ONLY a valid JSON object matching this exact schema. Do not include markdown code blocks, introductory text, or explanatory notes.

Required JSON Schema:
{
  "title": "Clean concise exam/job title (e.g. SSC CGL 2026 Notification)",
  "department": "Department / Organization Name (e.g. Staff Selection Commission)",
  "qualification": "Eligibility / Required Educational Qualification summary",
  "age_limit": "Age criteria (e.g. 18 - 30 years as on 01/08/2026)",
  "application_start": "YYYY-MM-DD format only",
  "application_end": "YYYY-MM-DD format only",
  "exam_date": "YYYY-MM-DD format or string note if date range",
  "total_posts": "Total vacancy count as a number or string",
  "official_link": "Official website URL if mentioned",
  "direct_link": "Direct portal link if mentioned",
  "is_all_india": true or false,
  "suggested_tags": ["Job Role Tag", "Qualification Tag", "State or UT name if state-specific (e.g. Rajasthan, Uttar Pradesh, Delhi, Bihar)"],
  "linked_exam_hint": "Search query for parent exam if applicable",
  "details": {
    "overview": "Short 2-3 sentence overview paragraph",
    "vacancy_details": "MANDATORY Markdown Table of post names and breakdown",
    "eligibility": "Detailed eligibility paragraph or list",
    "selection_process": "Selection process stages list",
    "how_to_apply": "Step-by-step application instructions",
    "stipend_benefits": "Salary / Pay scale details",
    "application_fee": "MANDATORY Markdown Table of category fees",
    "important_dates_note": "MANDATORY Markdown Table of important dates & timelines",
    "instructions": "General instructions or key notes"
  }
}`
}

export async function POST(req: NextRequest) {
  const abortController = new AbortController()
  const timeoutId = setTimeout(() => abortController.abort(), 22000) // 22s — fires before Netlify's 25s serverless limit

  // Deprecated/unavailable Gemini model name remapping — maps old 1.x and 2.5 slugs to active 3.x models
  const DEPRECATED_GEMINI: Record<string, string> = {
    'gemini-2.5-flash': 'gemini-3.7-flash',
    'gemini-2.5-flash-preview-05-20': 'gemini-3.7-flash',
    'gemini-2.5-pro': 'gemini-3.7-flash',
    'gemini-2.5-pro-preview-06-05': 'gemini-3.7-flash',
    'gemini-2.0-flash': 'gemini-3.7-flash',
    'gemini-2.0-flash-exp': 'gemini-3.7-flash',
    'gemini-1.5-flash': 'gemini-3.7-flash',
    'gemini-1.5-pro': 'gemini-3.7-flash',
    'gemini-1.5-flash-8b': 'gemini-3.7-flash',
  }

  try {
    // 1. Get saved AI settings from Supabase
    const savedSettings = await getAiSettings()

    // 2. Read headers with fallback to persisted settings
    const headerKey = (req.headers.get('x-ai-api-key') || req.headers.get('x-gemini-api-key') || '').trim()
    const headerProvider = (req.headers.get('x-ai-provider') || '').trim().toLowerCase()
    const headerModel = (req.headers.get('x-ai-model') || '').trim()

    // Determine Provider — header always wins, then saved settings
    let provider = headerProvider || savedSettings.ai_provider || 'gemini'

    // Resolve API key for this specific provider
    let apiKey = (headerKey && !headerKey.includes('••••')) ? headerKey : ''
    if (!apiKey) {
      apiKey = getKeyForProvider(provider, savedSettings) || savedSettings.ai_api_key
    }

    // Safety check: if provider is openrouter but key is Google AQ key (or vice-versa), auto-correct using saved keys
    if (provider === 'openrouter' && (apiKey.startsWith('AQ.') || apiKey.startsWith('AIzaSy'))) {
      apiKey = savedSettings.openrouter_api_key || ''
    } else if (provider === 'gemini' && apiKey.startsWith('sk-or-')) {
      apiKey = savedSettings.gemini_api_key || ''
    }

    const rawModel = headerModel || (provider === savedSettings.ai_provider ? savedSettings.ai_model : '') || ''
    const customModel = DEPRECATED_GEMINI[rawModel] ?? rawModel // Auto-fix any deprecated model name

    if (!apiKey) {
      clearTimeout(timeoutId)
      return NextResponse.json(
        {
          error:
            `No API Key found for provider [${provider.toUpperCase()}]. Please configure your ${provider.toUpperCase()} API Key in Admin Settings.`,
        },
        { status: 401 }
      )
    }

    // Fix bare model names when using OpenRouter (must have provider/model format)
    let finalModel = customModel
    if (provider === 'openrouter' && finalModel && !finalModel.includes('/')) {
      if (finalModel.startsWith('gemini')) finalModel = `google/${finalModel}`
      else if (finalModel.startsWith('gpt')) finalModel = `openai/${finalModel}`
      else if (finalModel.startsWith('claude')) finalModel = `anthropic/${finalModel}`
      else if (finalModel.startsWith('llama')) finalModel = `meta-llama/${finalModel}`
      console.warn(`[AI Extractor] Auto-prefixed bare model "${customModel}" → "${finalModel}" for OpenRouter`)
    }

    console.log(`[AI Extractor] Provider=${provider} | Model=${finalModel || 'default'} | Key=${apiKey ? apiKey.slice(0,8)+'...' : 'MISSING'}`)


    const formData = await req.formData()
    const file = formData.get('file') as File | null
    const rawContentType = (formData.get('contentType') as string || req.headers.get('x-content-type') || '').trim().toLowerCase()

    if (!file) {
      clearTimeout(timeoutId)
      return NextResponse.json(
        { error: 'No document or image file provided.' },
        { status: 400 }
      )
    }

    // Convert file to Buffer
    const bytes = await file.arrayBuffer()
    const buffer = Buffer.from(bytes)

    const fileName = file.name.toLowerCase()
    const mimeType = (file.type || '').toLowerCase()

    const isImage = mimeType.startsWith('image/') ||
      ['.jpg', '.jpeg', '.png', '.webp'].some(ext => fileName.endsWith(ext))
    const isText = mimeType.startsWith('text/') ||
      ['.txt', '.rtf'].some(ext => fileName.endsWith(ext))
    const isDoc = ['.doc', '.docx'].some(ext => fileName.endsWith(ext)) ||
      mimeType.includes('word') || mimeType.includes('officedocument')

    const promptText = buildExtractionPrompt(rawContentType)

    let extractedText = ''
    let imagePayload: { mime: string; data: string } | undefined

    if (isImage) {
      const imgMime = mimeType && mimeType.startsWith('image/') ? mimeType : 'image/jpeg'
      imagePayload = { mime: imgMime, data: buffer.toString('base64') }
    } else if (isText || isDoc) {
      let rawText = buffer.toString('utf-8')
      rawText = rawText.replace(/[\x00-\x09\x0B-\x1F\x7F-\x9F]/g, ' ').replace(/\s+/g, ' ').trim()
      extractedText = rawText.length > 40000 ? rawText.substring(0, 40000) + '\n\n[Truncated]' : rawText
    } else {
      // PDF
      try {
        const pdfParseModule = require('pdf-parse')
        const parsePdf = typeof pdfParseModule === 'function' ? pdfParseModule : (pdfParseModule?.default || pdfParseModule)
        if (typeof parsePdf === 'function') {
          const pdfData = await parsePdf(buffer)
          extractedText = pdfData?.text || ''
        }
      } catch (parseErr: any) {
        console.warn('pdf-parse failed, using base64 fallback:', parseErr?.message)
      }

      if (extractedText.trim() && extractedText.trim().length > 50) {
        if (extractedText.length > 40000) {
          extractedText = extractedText.substring(0, 40000) + '\n\n[Content truncated]'
        }
      } else {
        imagePayload = { mime: 'application/pdf', data: buffer.toString('base64') }
      }
    }

    let rawResponse = ''

    if (provider === 'openai') {
      rawResponse = await callOpenAI(apiKey, finalModel, promptText, extractedText, imagePayload, abortController.signal)
    } else if (provider === 'anthropic') {
      rawResponse = await callAnthropic(apiKey, finalModel, promptText, extractedText, imagePayload, abortController.signal)
    } else if (provider === 'openrouter') {
      try {
        rawResponse = await callOpenRouter(apiKey, finalModel, promptText, extractedText, imagePayload, abortController.signal)
      } catch (orErr: any) {
        // If OpenRouter credit limit reached and Gemini key is available, auto-fallback to Gemini!
        const geminiKey = savedSettings.gemini_api_key || (savedSettings.ai_provider === 'gemini' ? savedSettings.ai_api_key : '')
        if (orErr.isCreditError && geminiKey) {
          console.warn('[AI Extractor] OpenRouter credit limit reached — auto-falling back to saved Google Gemini API key!')
          let contentParts: any[] = []
          if (imagePayload) {
            contentParts = [{
              parts: [
                { text: promptText },
                { inline_data: { mime_type: imagePayload.mime, data: imagePayload.data } },
              ],
              role: 'user',
            }]
          } else {
            contentParts = [{
              parts: [{ text: `${promptText}\n\nExtracted Notification Text:\n---\n${extractedText}\n---` }],
              role: 'user',
            }]
          }
          const geminiModels = ['gemini-3.7-flash', 'gemini-3.6-flash', 'gemini-3.5-flash', 'gemini-flash-latest']
          for (const m of geminiModels) {
            try {
              rawResponse = await callGemini(geminiKey, m, contentParts, abortController.signal)
              if (rawResponse) {
                provider = 'gemini'
                break
              }
            } catch (_) {}
          }
        }
        if (!rawResponse) throw orErr
      }
    } else {
      // Default: Google Gemini direct API
      const candidateModels = finalModel
        ? [finalModel]
        // Universal working chain for Google AI Studio keys
        : ['gemini-3.7-flash', 'gemini-3.6-flash', 'gemini-3.5-flash', 'gemini-flash-latest']

      let contentParts: any[] = []
      if (imagePayload) {
        contentParts = [{
          parts: [
            { text: promptText },
            { inline_data: { mime_type: imagePayload.mime, data: imagePayload.data } },
          ],
          role: 'user',
        }]
      } else {
        contentParts = [{
          parts: [{ text: `${promptText}\n\nExtracted Notification Text:\n---\n${extractedText}\n---` }],
          role: 'user',
        }]
      }

      let lastError: any = null
      for (const modelName of candidateModels) {
        try {
          console.log(`[AI Extractor] Trying Gemini model: ${modelName}`)
          rawResponse = await callGemini(apiKey, modelName, contentParts, abortController.signal)
          if (rawResponse) break
        } catch (err: any) {
          if (err.isApiKeyError) throw err
          lastError = err
        }
      }

      if (!rawResponse && lastError) throw lastError
    }

    clearTimeout(timeoutId)

    const parsedData = extractJsonFromText(rawResponse)
    if (!parsedData || typeof parsedData !== 'object') {
      return NextResponse.json(
        { error: 'AI output could not be parsed into structured format. Please check the uploaded notice.' },
        { status: 502 }
      )
    }

    return NextResponse.json({
      success: true,
      provider,
      data: parsedData,
    })
  } catch (error: any) {
    clearTimeout(timeoutId)
    console.error('[AI Extractor] Error in /api/extract-pdf route:', error)

    if (error.name === 'AbortError') {
      return NextResponse.json(
        { error: 'AI extraction timed out after 3 minutes. The document may be very large or the network connection is slow. Please try again or switch engine.' },
        { status: 504 }
      )
    }

    const status = error.isApiKeyError ? 401 : 500
    return NextResponse.json(
      { error: error.message || 'An unexpected error occurred during AI extraction.' },
      { status }
    )
  }
}
