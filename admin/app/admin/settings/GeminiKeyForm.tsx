'use client'

import { useState, useEffect } from 'react'
import {
  Key,
  Check,
  AlertCircle,
  Eye,
  EyeOff,
  Sparkles,
  ExternalLink,
  Cpu,
  RefreshCw,
  ShieldCheck,
  Zap,
  SlidersHorizontal,
  ChevronRight,
} from 'lucide-react'

type AiProvider = 'gemini' | 'openai' | 'anthropic' | 'openrouter'

export interface ModelPreset {
  id: string
  name: string
  provider: AiProvider
  tag: 'Recommended' | 'Free Tier' | 'Budget' | 'Flagship' | 'Reasoning'
  description: string
}

export const POPULAR_MODELS: Record<AiProvider, ModelPreset[]> = {
  openrouter: [
    {
      id: 'google/gemini-2.5-flash',
      name: 'Gemini 2.5 Flash',
      provider: 'openrouter',
      tag: 'Recommended',
      description: 'Super fast, high vision accuracy for PDF & tables, low cost.',
    },
    {
      id: 'deepseek/deepseek-chat',
      name: 'DeepSeek V3 (Chat)',
      provider: 'openrouter',
      tag: 'Budget',
      description: 'High intelligence and JSON formatting at ultra-low price.',
    },
    {
      id: 'openai/gpt-4o-mini',
      name: 'GPT-4o Mini',
      provider: 'openrouter',
      tag: 'Recommended',
      description: 'Fast, cheap, and very reliable structured JSON output.',
    },
    {
      id: 'anthropic/claude-3.5-sonnet',
      name: 'Claude 3.5 Sonnet',
      provider: 'openrouter',
      tag: 'Flagship',
      description: 'Highest accuracy for complex government tables & notifications.',
    },
    {
      id: 'google/gemini-2.0-flash-exp:free',
      name: 'Gemini 2.0 Flash (Free)',
      provider: 'openrouter',
      tag: 'Free Tier',
      description: '100% free model tier on OpenRouter.',
    },
    {
      id: 'meta-llama/llama-3.3-70b-instruct',
      name: 'Llama 3.3 70B',
      provider: 'openrouter',
      tag: 'Budget',
      description: 'Meta flagship open model with strong reasoning.',
    },
    {
      id: 'deepseek/deepseek-r1',
      name: 'DeepSeek R1',
      provider: 'openrouter',
      tag: 'Reasoning',
      description: 'Deep reasoning model for dense examination rules.',
    },
    {
      id: 'meta-llama/llama-3.1-8b-instruct:free',
      name: 'Llama 3.1 8B (Free)',
      provider: 'openrouter',
      tag: 'Free Tier',
      description: 'Free lightweight text model on OpenRouter.',
    },
  ],
  gemini: [
    {
      id: 'gemini-3.7-flash',
      name: 'Gemini 3.7 Flash',
      provider: 'gemini',
      tag: 'Recommended',
      description: 'Latest flagship Flash model — ultra-fast, high accuracy, multimodal.',
    },
    {
      id: 'gemini-3.6-flash',
      name: 'Gemini 3.6 Flash',
      provider: 'gemini',
      tag: 'Recommended',
      description: 'High-speed model for document & notice extraction.',
    },
    {
      id: 'gemini-3.5-flash',
      name: 'Gemini 3.5 Flash',
      provider: 'gemini',
      tag: 'Budget',
      description: 'Low-latency multimodal model for PDF parsing.',
    },
    {
      id: 'gemini-flash-latest',
      name: 'Gemini Flash Latest',
      provider: 'gemini',
      tag: 'Flagship',
      description: 'Always points to the latest stable Flash model.',
    },
  ],
  openai: [
    {
      id: 'gpt-4o-mini',
      name: 'GPT-4o Mini',
      provider: 'openai',
      tag: 'Recommended',
      description: 'Default fast model with JSON mode.',
    },
    {
      id: 'gpt-4o',
      name: 'GPT-4o',
      provider: 'openai',
      tag: 'Flagship',
      description: 'Omni model with vision & structured output.',
    },
  ],
  anthropic: [
    {
      id: 'claude-3-5-sonnet-20241022',
      name: 'Claude 3.5 Sonnet',
      provider: 'anthropic',
      tag: 'Recommended',
      description: 'Best-in-class vision and document understanding.',
    },
    {
      id: 'claude-3-5-haiku-20241022',
      name: 'Claude 3.5 Haiku',
      provider: 'anthropic',
      tag: 'Budget',
      description: 'Fastest Anthropic model for light notifications.',
    },
  ],
}

const PROVIDERS: {
  id: AiProvider
  name: string
  keyPrefix: string
  defaultModel: string
  link: string
  description: string
  badgeColor: string
}[] = [
  {
    id: 'openrouter',
    name: 'OpenRouter (All Models in 1 Key)',
    keyPrefix: 'sk-or-v1-...',
    defaultModel: 'google/gemini-2.5-flash',
    link: 'https://openrouter.ai/keys',
    description: '1 Key gives access to 100+ models (Gemini, DeepSeek, Claude, GPT-4o, Llama). Switch models anytime!',
    badgeColor: 'bg-purple-50 text-purple-700 border-purple-200',
  },
  {
    id: 'gemini',
    name: 'Google Gemini Studio',
    keyPrefix: 'AQ... or AIzaSy...',
    defaultModel: 'gemini-3.7-flash',
    link: 'https://aistudio.google.com/app/apikey',
    description: 'Direct Google AI Studio API key with generous free tier.',
    badgeColor: 'bg-blue-50 text-blue-700 border-blue-200',
  },
  {
    id: 'openai',
    name: 'OpenAI Direct (ChatGPT)',
    keyPrefix: 'sk-...',
    defaultModel: 'gpt-4o-mini',
    link: 'https://platform.openai.com/api-keys',
    description: 'Direct OpenAI account key for GPT-4o and GPT-4o-mini.',
    badgeColor: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  {
    id: 'anthropic',
    name: 'Anthropic Claude Direct',
    keyPrefix: 'sk-ant-...',
    defaultModel: 'claude-3-5-sonnet-20241022',
    link: 'https://console.anthropic.com/settings/keys',
    description: 'Direct Anthropic API key for Claude 3.5 Sonnet.',
    badgeColor: 'bg-amber-50 text-amber-700 border-amber-200',
  },
]

export default function UniversalAiKeyForm() {
  const [provider, setProvider] = useState<AiProvider>('openrouter')
  const [apiKey, setApiKey] = useState('')
  const [modelName, setModelName] = useState('google/gemini-2.5-flash')
  const [savedMaskedKey, setSavedMaskedKey] = useState('')
  const [hasSavedKey, setHasSavedKey] = useState(false)
  const [lastUpdated, setLastUpdated] = useState<string | null>(null)
  const [showKey, setShowKey] = useState(false)
  const [loading, setLoading] = useState(false)
  const [fetching, setFetching] = useState(true)
  const [testing, setTesting] = useState(false)
  const [testResult, setTestResult] = useState<{ success: boolean; message: string; latency?: number; modelUsed?: string } | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  // Load saved settings from server on mount
  useEffect(() => {
    async function loadSavedSettings() {
      try {
        setFetching(true)
        const res = await fetch('/api/settings/ai')
        const json = await res.json()

        if (json.success && json.data) {
          const { ai_provider, ai_model, ai_api_key_masked, has_api_key, last_updated } = json.data
          if (ai_provider) setProvider(ai_provider)
          if (ai_model) setModelName(ai_model)
          if (ai_api_key_masked) setSavedMaskedKey(ai_api_key_masked)
          setHasSavedKey(Boolean(has_api_key))
          if (last_updated) setLastUpdated(last_updated)

          localStorage.setItem('ai_provider', ai_provider || 'openrouter')
          if (ai_model) localStorage.setItem('ai_model', ai_model)
        }
      } catch (err) {
        console.warn('[UniversalAiKeyForm] Error fetching saved settings:', err)
        const localKey = localStorage.getItem('ai_api_key') || localStorage.getItem('gemini_api_key') || ''
        const localProvider = (localStorage.getItem('ai_provider') as AiProvider) || 'openrouter'
        const localModel = localStorage.getItem('ai_model') || 'google/gemini-2.5-flash'
        if (localProvider) setProvider(localProvider)
        if (localModel) setModelName(localModel)
        if (localKey) {
          setHasSavedKey(true)
          setSavedMaskedKey(`${localKey.slice(0, 6)}••••••••${localKey.slice(-4)}`)
        }
      } finally {
        setFetching(false)
      }
    }

    loadSavedSettings()
  }, [])

  const handleProviderChange = (p: AiProvider) => {
    setProvider(p)
    setError(null)
    setSuccess(null)
    setTestResult(null)
    const defaultMod = PROVIDERS.find((item) => item.id === p)?.defaultModel || ''
    setModelName(defaultMod)
  }

  const handleSelectPreset = (modelId: string) => {
    setModelName(modelId)
    setError(null)
    setTestResult(null)
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)
    setSuccess(null)
    setTestResult(null)

    const trimmedKey = apiKey.trim()
    const trimmedModel = modelName.trim()

    try {
      const res = await fetch('/api/settings/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ai_provider: provider,
          ai_api_key: trimmedKey || (hasSavedKey ? savedMaskedKey : ''),
          ai_model: trimmedModel,
        }),
      })

      const json = await res.json()
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Failed to save settings to server')
      }

      if (trimmedKey) {
        localStorage.setItem('ai_api_key', trimmedKey)
        localStorage.setItem('gemini_api_key', trimmedKey)
      }
      localStorage.setItem('ai_provider', provider)
      if (trimmedModel) localStorage.setItem('ai_model', trimmedModel)

      setHasSavedKey(Boolean(json.data?.has_api_key))
      if (json.data?.ai_api_key_masked) {
        setSavedMaskedKey(json.data.ai_api_key_masked)
      }
      if (json.data?.last_updated) {
        setLastUpdated(json.data.last_updated)
      }
      setApiKey('') // Clear raw input

      const providerName = PROVIDERS.find((p) => p.id === provider)?.name || provider
      setSuccess(
        `✅ ${providerName} configured with model [${trimmedModel || 'default'}]! Saved permanently on server.`
      )
    } catch (err: any) {
      setError(err.message || 'Failed to save settings')
    } finally {
      setLoading(false)
      setTimeout(() => setSuccess(null), 6000)
    }
  }

  const handleTestKey = async () => {
    setTesting(true)
    setError(null)
    setSuccess(null)
    setTestResult(null)

    const keyToTest = apiKey.trim()

    try {
      const activeProvider = PROVIDERS.find((p) => p.id === provider)
      const targetModel = modelName.trim() || activeProvider?.defaultModel || ''

      const res = await fetch('/api/settings/ai/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider,
          apiKey: keyToTest,
          modelName: targetModel,
        }),
      })

      const json = await res.json()

      if (res.ok && json.success) {
        setTestResult({
          success: true,
          message: json.message || `Connected successfully using ${targetModel}!`,
          latency: json.latencyMs,
          modelUsed: json.modelUsed || targetModel,
        })
      } else {
        setTestResult({
          success: false,
          message: json.error || 'API Key or model validation failed. Please check the model name.',
        })
      }
    } catch (err: any) {
      setTestResult({
        success: false,
        message: err.message || 'Failed to connect to test endpoint',
      })
    } finally {
      setTesting(false)
    }
  }

  const currentProvider = PROVIDERS.find((p) => p.id === provider)
  const currentPresets = POPULAR_MODELS[provider] || []
  const inputCls =
    'w-full border border-gray-200 rounded-lg px-3.5 py-2.5 text-sm text-[#0F1C30] outline-none focus:border-[#1A3C6E] focus:ring-2 focus:ring-[#1A3C6E]/10 transition-all font-mono'

  return (
    <div className="bg-white rounded-2xl border border-indigo-100 shadow-sm p-5 sm:p-7 space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-3 border-b border-gray-100 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center flex-shrink-0">
              <Key size={18} />
            </div>
            <h2 className="font-bold text-[#0F1C30] text-base sm:text-lg">
              AI Provider &amp; Model Switcher
            </h2>
          </div>
          <p className="text-xs text-[#5B6880] mt-1">
            Store your API key <b>once</b>, and freely change models (Gemini, DeepSeek, Claude, GPT-4o, Llama) anytime without re-entering keys.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {hasSavedKey ? (
            <span className="inline-flex items-center gap-1 text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 px-2.5 py-1 rounded-full shadow-2xs">
              <ShieldCheck size={13} className="text-emerald-600" /> Key Saved on Server
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200 px-2.5 py-1 rounded-full">
              <AlertCircle size={13} /> No Key Saved
            </span>
          )}
        </div>
      </div>

      {/* Active Key Status Card */}
      {hasSavedKey && (
        <div className="bg-gradient-to-r from-purple-50/70 via-indigo-50/50 to-emerald-50/40 border border-indigo-200/80 rounded-xl p-3.5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2.5 truncate">
            <div className="w-8 h-8 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center flex-shrink-0">
              <Zap size={15} />
            </div>
            <div className="truncate">
              <p className="font-bold text-[#0F1C30] flex items-center gap-1.5 flex-wrap">
                <span>Active API Key:</span>
                <span className="font-mono bg-white px-2 py-0.5 rounded border border-gray-200 text-indigo-900 font-bold">
                  {savedMaskedKey}
                </span>
                <span className="uppercase text-[10px] bg-indigo-600 text-white font-bold px-1.5 py-0.5 rounded">
                  {provider}
                </span>
                <span className="text-[11px] font-mono text-[#5B6880]">
                  Model: <b className="text-[#0F1C30]">{modelName || currentProvider?.defaultModel}</b>
                </span>
              </p>
              {lastUpdated && (
                <p className="text-[10px] text-[#5B6880] mt-0.5">
                  Saved permanently • Last saved: {new Date(lastUpdated).toLocaleString()}
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={handleTestKey}
            disabled={testing}
            className="flex-shrink-0 text-xs font-bold text-indigo-900 bg-white hover:bg-indigo-50 border border-indigo-300 px-3.5 py-1.5 rounded-lg transition-colors flex items-center gap-1.5 shadow-2xs cursor-pointer disabled:opacity-50"
          >
            <Cpu size={13} className="text-indigo-600" />
            {testing ? 'Testing Model…' : 'Test Active Model'}
          </button>
        </div>
      )}

      {/* Alerts */}
      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 text-xs px-4 py-3 rounded-xl flex items-center gap-2.5">
          <AlertCircle size={15} className="flex-shrink-0" /> {error}
        </div>
      )}

      {success && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs px-4 py-3 rounded-xl flex items-center gap-2.5 font-medium shadow-2xs">
          <Check size={15} className="flex-shrink-0 text-emerald-600" /> {success}
        </div>
      )}

      {testResult && (
        <div
          className={`border text-xs px-4 py-3 rounded-xl flex items-center justify-between gap-3 ${
            testResult.success
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          <div className="flex items-center gap-2">
            {testResult.success ? (
              <Check size={15} className="text-emerald-600 flex-shrink-0" />
            ) : (
              <AlertCircle size={15} className="text-red-600 flex-shrink-0" />
            )}
            <span>{testResult.message}</span>
          </div>
          {testResult.latency !== undefined && (
            <span className="text-[11px] font-mono font-semibold bg-white px-2 py-0.5 rounded border border-emerald-200 text-emerald-700 flex-shrink-0">
              ⚡ {testResult.latency}ms
            </span>
          )}
        </div>
      )}

      {/* Main Form */}
      <form onSubmit={handleSave} className="space-y-6">
        {/* Provider Tabs */}
        <div>
          <label className="block text-xs font-bold text-[#0F1C30] uppercase tracking-wider mb-2">
            1. Select AI Provider Platform
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {PROVIDERS.map((p) => {
              const isSelected = provider === p.id
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handleProviderChange(p.id)}
                  className={`flex flex-col text-left p-3 rounded-xl border transition-all cursor-pointer ${
                    isSelected
                      ? 'border-indigo-600 bg-indigo-50/80 shadow-xs ring-1 ring-indigo-600'
                      : 'border-gray-200 bg-white hover:border-gray-300 hover:bg-gray-50'
                  }`}
                >
                  <div className="flex items-center justify-between w-full mb-1">
                    <span className={`text-xs font-bold ${isSelected ? 'text-indigo-950' : 'text-[#0F1C30]'}`}>
                      {p.name}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#5B6880] leading-snug line-clamp-2">
                    {p.description}
                  </p>
                </button>
              )
            })}
          </div>
        </div>

        {/* API Key Input */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="block text-xs font-bold text-[#0F1C30] uppercase tracking-wider">
              2. {currentProvider?.name} API Key
            </label>
            {currentProvider?.link && (
              <a
                href={currentProvider.link}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-indigo-600 hover:text-indigo-800 font-semibold flex items-center gap-1 hover:underline"
              >
                Get {currentProvider.name} Key <ExternalLink size={11} />
              </a>
            )}
          </div>

          <div className="relative">
            <input
              type={showKey ? 'text' : 'password'}
              className={inputCls}
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder={
                hasSavedKey
                  ? `Saved: ${savedMaskedKey} (Paste new key to replace)`
                  : `Paste your ${currentProvider?.keyPrefix} key here`
              }
            />
            <button
              type="button"
              onClick={() => setShowKey(!showKey)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 p-1 cursor-pointer"
              title={showKey ? 'Hide key' : 'Show key'}
            >
              {showKey ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
          <p className="text-[11px] text-[#5B6880] mt-1">
            {hasSavedKey && !apiKey ? (
              <span className="text-emerald-700 font-medium">
                ✓ Active saved key: <code className="font-mono">{savedMaskedKey}</code>. You do NOT need to re-enter it to change models.
              </span>
            ) : (
              <span>Your API key is saved permanently on the server and used automatically for all document extractions.</span>
            )}
          </p>
        </div>

        {/* Model Presets & Custom Name */}
        <div className="space-y-3 bg-[#F8FAFC] border border-gray-200/80 rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <label className="block text-xs font-bold text-[#0F1C30] uppercase tracking-wider flex items-center gap-1.5">
              <SlidersHorizontal size={14} className="text-indigo-600" />
              3. Choose Model (Click preset or type any custom model name)
            </label>
            {provider === 'openrouter' && (
              <a
                href="https://openrouter.ai/models"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[11px] font-semibold text-indigo-600 hover:underline flex items-center gap-1"
              >
                Browse All 100+ Models <ExternalLink size={10} />
              </a>
            )}
          </div>

          {/* Preset Buttons Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
            {currentPresets.map((preset) => {
              const isSelected = modelName.trim() === preset.id
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleSelectPreset(preset.id)}
                  className={`flex flex-col text-left p-2.5 rounded-xl border text-xs transition-all cursor-pointer ${
                    isSelected
                      ? 'border-indigo-600 bg-white shadow-xs ring-2 ring-indigo-600/30'
                      : 'border-gray-200 bg-white hover:border-gray-300 hover:bg-gray-50'
                  }`}
                >
                  <div className="flex items-center justify-between w-full mb-1">
                    <span className={`font-bold ${isSelected ? 'text-indigo-950 font-extrabold' : 'text-[#0F1C30]'}`}>
                      {preset.name}
                    </span>
                    <span
                      className={`text-[9px] font-bold px-1.5 py-0.2 rounded uppercase ${
                        preset.tag === 'Free Tier'
                          ? 'bg-emerald-100 text-emerald-800'
                          : preset.tag === 'Recommended'
                          ? 'bg-blue-100 text-blue-800'
                          : preset.tag === 'Flagship'
                          ? 'bg-purple-100 text-purple-800'
                          : 'bg-gray-100 text-gray-700'
                      }`}
                    >
                      {preset.tag}
                    </span>
                  </div>
                  <p className="text-[10px] text-[#5B6880] line-clamp-1">{preset.description}</p>
                  <span className="text-[10px] font-mono text-indigo-600 mt-1 truncate">
                    {preset.id}
                  </span>
                </button>
              )
            })}
          </div>

          {/* Custom Model Input */}
          <div className="pt-2">
            <label className="block text-[11px] font-bold text-[#5B6880] uppercase tracking-wider mb-1">
              Active Model Slug / Custom Model Identifier:
            </label>
            <input
              type="text"
              className={inputCls}
              value={modelName}
              onChange={(e) => setModelName(e.target.value)}
              placeholder="e.g. google/gemini-2.5-flash or deepseek/deepseek-chat or custom"
            />
            <p className="text-[11px] text-[#5B6880] mt-1">
              You can type <b>ANY</b> model slug supported by {currentProvider?.name}. E.g.{' '}
              <code className="font-mono bg-white px-1 py-0.5 rounded border">google/gemini-2.5-flash</code>,{' '}
              <code className="font-mono bg-white px-1 py-0.5 rounded border">deepseek/deepseek-chat</code>,{' '}
              <code className="font-mono bg-white px-1 py-0.5 rounded border">openai/gpt-4o-mini</code>.
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="pt-3 border-t border-gray-100 flex items-center justify-between flex-wrap gap-3">
          <button
            type="button"
            onClick={handleTestKey}
            disabled={testing || (!apiKey.trim() && !hasSavedKey)}
            className="inline-flex items-center gap-1.5 bg-gray-100 hover:bg-gray-200 text-[#0F1C30] font-bold text-xs px-4 py-2.5 rounded-xl transition-colors border border-gray-200 disabled:opacity-50 cursor-pointer"
          >
            <Cpu size={14} />
            {testing ? 'Testing Model…' : `Test Model (${modelName || 'default'})`}
          </button>

          <button
            type="submit"
            disabled={loading}
            className="bg-[#1A3C6E] hover:bg-[#FF7A00] text-white font-bold text-xs px-6 py-2.5 rounded-xl transition-all shadow-sm disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
          >
            {loading ? (
              <>
                <RefreshCw size={14} className="animate-spin" /> Saving Settings…
              </>
            ) : (
              <>
                <Check size={14} /> Save Model &amp; Key Settings
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  )
}
