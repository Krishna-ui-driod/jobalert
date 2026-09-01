import { NextRequest, NextResponse } from 'next/server'
import { getAiSettings, getKeyForProvider } from '@/lib/aiSettings'

export const runtime = 'nodejs'

/**
 * POST /api/settings/ai/test
 * Tests an AI API Key directly from server side
 */
export async function POST(req: NextRequest) {
  const startTime = Date.now()
  try {
    const body = await req.json()
    const { provider = 'gemini', apiKey: inputKey, modelName } = body

    const saved = await getAiSettings()
    let activeKey = (inputKey && !inputKey.includes('••••') ? inputKey : getKeyForProvider(provider, saved)).trim()
    if (!activeKey && provider === saved.ai_provider) {
      activeKey = saved.ai_api_key.trim()
    }

    if (!activeKey) {
      return NextResponse.json(
        { success: false, error: `No API Key found for ${provider.toUpperCase()}. Please enter or save a valid key.` },
        { status: 400 }
      )
    }

    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), 12000)

    let testResult: { success: boolean; modelUsed: string; responseSnippet?: string; error?: string }

    if (provider === 'openai') {
      const model = modelName || 'gpt-4o-mini'
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${activeKey}`,
        },
        body: JSON.stringify({
          model,
          messages: [{ role: 'user', content: 'Say OK' }],
          max_tokens: 5,
        }),
        signal: controller.signal,
      })
      clearTimeout(timeoutId)

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}))
        const msg = errJson?.error?.message || `HTTP ${res.status} error`
        return NextResponse.json({ success: false, error: `OpenAI Error: ${msg}` }, { status: 400 })
      }
      const data = await res.json()
      testResult = {
        success: true,
        modelUsed: model,
        responseSnippet: data?.choices?.[0]?.message?.content?.trim() || 'OK',
      }
    } else if (provider === 'anthropic') {
      const model = modelName || 'claude-3-5-sonnet-20241022'
      const res = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': activeKey,
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify({
          model,
          max_tokens: 10,
          messages: [{ role: 'user', content: 'Say OK' }],
        }),
        signal: controller.signal,
      })
      clearTimeout(timeoutId)

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}))
        const msg = errJson?.error?.message || `HTTP ${res.status} error`
        return NextResponse.json({ success: false, error: `Claude Error: ${msg}` }, { status: 400 })
      }
      const data = await res.json()
      testResult = {
        success: true,
        modelUsed: model,
        responseSnippet: data?.content?.[0]?.text?.trim() || 'OK',
      }
    } else if (provider === 'openrouter') {
      const model = modelName || 'google/gemini-2.5-flash'
      const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${activeKey}`,
          'HTTP-Referer': 'https://jobalert.in',
          'X-Title': 'JobAlert Admin AI Extractor',
        },
        body: JSON.stringify({
          model,
          messages: [{ role: 'user', content: 'Say OK' }],
          max_tokens: 5,
        }),
        signal: controller.signal,
      })
      clearTimeout(timeoutId)

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}))
        const msg = errJson?.error?.message || `HTTP ${res.status} error`
        return NextResponse.json({ success: false, error: `OpenRouter Error: ${msg}` }, { status: 400 })
      }
      const data = await res.json()
      testResult = {
        success: true,
        modelUsed: model,
        responseSnippet: data?.choices?.[0]?.message?.content?.trim() || 'OK',
      }
    } else {
      // Default: Google Gemini
      const candidateModels = modelName
        ? [modelName]
        : ['gemini-3.7-flash', 'gemini-3.6-flash', 'gemini-3.5-flash', 'gemini-flash-latest']

      let lastError: any = null
      let successfulModel = ''
      let responseText = ''

      for (const m of candidateModels) {
        try {
          const url = `https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent?key=${activeKey}`
          const res = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{ parts: [{ text: 'Say OK' }] }],
            }),
            signal: controller.signal,
          })

          if (res.ok) {
            const data = await res.json()
            successfulModel = m
            responseText = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || 'OK'
            break
          } else {
            const errJson = await res.json().catch(() => ({}))
            lastError = errJson?.error?.message || `HTTP ${res.status}`
          }
        } catch (e: any) {
          lastError = e?.message
        }
      }
      clearTimeout(timeoutId)

      if (!successfulModel) {
        return NextResponse.json(
          {
            success: false,
            error: `Google Gemini Error: ${lastError || 'Invalid API Key or connection issue.'}`,
          },
          { status: 400 }
        )
      }

      testResult = {
        success: true,
        modelUsed: successfulModel,
        responseSnippet: responseText,
      }
    }

    const latencyMs = Date.now() - startTime
    return NextResponse.json({
      success: true,
      message: `Connection successful! ${provider.toUpperCase()} (${testResult.modelUsed}) is active and working.`,
      latencyMs,
      modelUsed: testResult.modelUsed,
      responseSnippet: testResult.responseSnippet,
    })
  } catch (err: any) {
    const latencyMs = Date.now() - startTime
    if (err.name === 'AbortError') {
      return NextResponse.json(
        { success: false, error: 'Connection test timed out after 12s. Check your network or API status.' },
        { status: 408 }
      )
    }
    return NextResponse.json({ success: false, error: err.message, latencyMs }, { status: 500 })
  }
}
