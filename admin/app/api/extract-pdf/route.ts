import { NextRequest, NextResponse } from 'next/server'

export const runtime = 'nodejs'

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

// Direct REST API call — avoids SDK version mismatches with model aliases
async function callGemini(apiKey: string, modelName: string, contents: any[]) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${apiKey}`
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents,
      generationConfig: { responseMimeType: 'application/json' },
    }),
  })
  if (!res.ok) {
    const errBody = await res.text()
    const lowerErr = errBody.toLowerCase()

    if (
      res.status === 400 ||
      res.status === 401 ||
      res.status === 403 ||
      lowerErr.includes('api key') ||
      lowerErr.includes('api_key') ||
      lowerErr.includes('permission_denied') ||
      lowerErr.includes('invalid_argument')
    ) {
      const keyErr: any = new Error(
        'Invalid Gemini API Key: Please check that your GEMINI_API_KEY in admin/.env.local is a valid AI Studio key (starts with AIzaSy...).'
      )
      keyErr.isApiKeyError = true
      throw keyErr
    }
    throw new Error(`[${res.status}] ${modelName}: ${errBody}`)
  }
  const json = await res.json()
  return json?.candidates?.[0]?.content?.parts?.[0]?.text ?? ''
}

export async function POST(req: NextRequest) {
  try {
    const customHeaderKey = (req.headers.get('x-gemini-api-key') || '').trim()
    const envKey = (process.env.GEMINI_API_KEY || '').trim()

    const apiKey = customHeaderKey || envKey

    if (!apiKey || apiKey.startsWith('AQ.')) {
      return NextResponse.json(
        {
          error:
            'Gemini API Key is invalid or missing. Please set a valid API key (starts with AIzaSy...) in Admin Settings or directly in the UI.',
        },
        { status: 401 }
      )
    }

    const formData = await req.formData()
    const file = formData.get('file') as File | null

    if (!file) {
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

    const promptText = `You are an expert data extractor specializing in Indian government job notifications and exam announcements.
Analyze the provided official recruitment/exam notification document or image.

Output ONLY a valid JSON object matching this exact schema. Do not include markdown code blocks, introductory text, or explanatory notes.

JSON Schema:
{
  "title": "Official title of the recruitment/exam (e.g. SSC CGL 2026 Notification)",
  "department": "Name of conducting authority/department",
  "qualification": "Educational qualification required (e.g. 10th, 12th, Graduate, B.Tech)",
  "age_limit": "Age criteria (e.g. 18 - 27 years as on 01/01/2026)",
  "application_start": "Application start date in YYYY-MM-DD format (e.g. 2026-08-15 or null if not specified)",
  "application_end": "Application end date/deadline in YYYY-MM-DD format (e.g. 2026-09-30 or null if not specified)",
  "exam_date": "Exam date or schedule (e.g. 2026-11-15 or Nov 2026 or null if not specified)",
  "total_posts": "Total vacancy count or post count (e.g. 500 vacancies)",
  "official_link": "Official website or application portal URL if mentioned (or null)",
  "is_all_india": "Boolean true if this is a Central Government / All India level recruitment (e.g. SSC, UPSC, Railway, Banking, Defence, NTA, IBPS, RBI, DRDO, ISRO, CSIR). Set false if it is a state-specific or UT-specific recruitment.",
  "suggested_tags": "Array of 2-5 short job type tag strings relevant to this notification (e.g. ['SSC', 'Graduate', 'Central Govt'] or ['Police', 'State Govt', '12th Pass', 'Constable']). Use common Indian job portal tag categories.",
  "applicable_states": "Array of Indian state/UT names where this recruitment applies. Use official names like 'Uttar Pradesh', 'Maharashtra', 'Delhi', etc. Return empty array [] if is_all_india is true or states are not specified.",
  "details": {
    "overview": "Comprehensive summary of the recruitment notice",
    "vacancy_details": "Markdown table of post names, category breakdown (UR/OBC/SC/ST/EWS), post counts, and pay scale",
    "eligibility": "Eligibility criteria details including nationality, age relaxation, education",
    "selection_process": "Selection process stages (e.g. Tier-1 Exam, Tier-2 Exam, Interview)",
    "how_to_apply": "Step-by-step instructions on how to apply",
    "stipend_benefits": "Pay scale, salary, grade pay, or stipend details",
    "application_fee": "Markdown table of Category-wise application fee breakdown",
    "important_dates_note": "Markdown table or summary of important dates and timelines"
  }
}

Important Instructions:
- TABULAR DATA MANDATE: Whenever extracting Vacancy Details / Post Breakdown, Application Fees, or Important Dates, ALWAYS format them as valid GFM Markdown tables with proper column headers and separator rows ("| Header 1 | Header 2 |" newline "| --- | --- |" newline "| Cell 1 | Cell 2 |").
  Examples:
  - Vacancy Details Table:
    | Post Name | Category Breakdown | Vacancies | Pay Scale |
    | --- | --- | --- | --- |
    | Junior Engineer (Civil) | UR: 40, OBC: 25, SC: 15 | 80 | Rs. 35,400 - 1,12,400 |
  - Application Fee Table:
    | Category | Application Fee |
    | --- | --- |
    | General / OBC / EWS | Rs. 100 |
    | SC / ST / PwD / Female | Exempted (Nil) |
  - Important Dates Table:
    | Event / Activity | Date |
    | --- | --- |
    | Online Application Start | 15-08-2026 |
    | Last Date to Apply | 30-09-2026 |
- Set missing or unspecified fields to null or empty string, but keep the keys present in JSON.
- Ensure all dates, fees, and post counts are extracted accurately.
- For is_all_india: Central Govt bodies (SSC, UPSC, Railway, NTA, Banking, IBPS, Defence) are always All India (true). State PSC, State Police, or Municipal bodies are state-specific (false).
- For suggested_tags: pick from common categories like SSC, UPSC, Railway, Banking, Police, Defence, Teaching, Medical, Engineering, Graduate, 10th Pass, 12th Pass, State Govt, Central Govt, Apprentice, Clerk, etc.
- For applicable_states: only list specific states if the recruitment is state-level. Use full names.`

    // Build Gemini request contents based on file format
    let contentParts: any[]

    if (isImage) {
      // Direct Multimodal Vision processing for JPG, PNG, WEBP
      let imgMime = 'image/jpeg'
      if (fileName.endsWith('.png') || mimeType.includes('png')) imgMime = 'image/png'
      if (fileName.endsWith('.webp') || mimeType.includes('webp')) imgMime = 'image/webp'

      contentParts = [{
        parts: [
          { text: `${promptText}\n\nAnalyze this official recruitment notification image.` },
          { inline_data: { mime_type: imgMime, data: buffer.toString('base64') } },
        ],
        role: 'user',
      }]
    } else if (isText || isDoc) {
      // Text or Word document
      let rawText = buffer.toString('utf-8')
      // Clean non-printable binary control characters
      rawText = rawText.replace(/[\x00-\x09\x0B-\x1F\x7F-\x9F]/g, ' ').replace(/\s+/g, ' ').trim()
      const textSample = rawText.length > 40000 ? rawText.substring(0, 40000) + '\n\n[Truncated]' : rawText

      contentParts = [{
        parts: [{ text: `${promptText}\n\nRecruitment Notification Document Text:\n---\n${textSample}\n---` }],
        role: 'user',
      }]
    } else {
      // PDF processing
      let extractedText = ''
      try {
        const pdfParseModule = require('pdf-parse')
        const parsePdf = typeof pdfParseModule === 'function' ? pdfParseModule : (pdfParseModule?.default || pdfParseModule)
        if (typeof parsePdf === 'function') {
          const pdfData = await parsePdf(buffer)
          extractedText = pdfData?.text || ''
        }
      } catch (parseErr: any) {
        console.warn('pdf-parse failed, will send PDF binary to Gemini:', parseErr?.message)
      }

      if (extractedText.trim() && extractedText.trim().length > 50) {
        const maxChars = 40000
        const text = extractedText.length > maxChars
          ? extractedText.substring(0, maxChars) + '\n\n[Content truncated for processing]'
          : extractedText
        contentParts = [{ parts: [{ text: `${promptText}\n\nExtracted Notification Text:\n---\n${text}\n---` }], role: 'user' }]
      } else {
        contentParts = [{
          parts: [
            { text: promptText },
            { inline_data: { mime_type: 'application/pdf', data: buffer.toString('base64') } },
          ],
          role: 'user',
        }]
      }
    }

    // Try active candidate models in order until one returns valid JSON
    const candidateModels = [
      'gemini-3.5-flash',
      'gemini-2.5-flash',
      'gemini-2.5-flash-lite',
      'gemini-3.6-flash',
    ]

    let parsedData: any = null
    let lastError: any = null

    for (const modelName of candidateModels) {
      try {
        console.log(`Trying Gemini model for extraction: ${modelName}`)
        const rawResponse = await callGemini(apiKey, modelName, contentParts)
        if (rawResponse) {
          const parsed = extractJsonFromText(rawResponse)
          if (parsed && typeof parsed === 'object') {
            console.log(`✓ AI extraction succeeded with model: ${modelName}`)
            parsedData = parsed
            break
          } else {
            console.warn(`Model ${modelName} output could not be parsed into JSON. Trying next model...`)
          }
        }
      } catch (err: any) {
        if (err.isApiKeyError) {
          console.error('✗ Invalid Gemini API Key detected!')
          return NextResponse.json(
            { error: err.message || 'Invalid Gemini API Key: Please check GEMINI_API_KEY in admin/.env.local.' },
            { status: 401 }
          )
        }
        console.warn(`✗ ${modelName} failed: ${err.message?.substring(0, 120)}`)
        lastError = err
      }
    }

    if (!parsedData) {
      const msg = lastError?.message || 'Could not parse JSON output from Gemini models.'
      return NextResponse.json({ error: msg }, { status: 502 })
    }

    return NextResponse.json({
      success: true,
      data: parsedData,
    })
  } catch (error: any) {
    console.error('Error in /api/extract-pdf route:', error)
    return NextResponse.json(
      { error: error.message || 'An unexpected error occurred during AI extraction.' },
      { status: 500 }
    )
  }
}
