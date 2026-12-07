import {
  createGoogle,
  googleModelCapabilities,
  type GoogleLanguageModelOptions,
  type GoogleProvider,
} from "@ai-sdk/google"
import type { LanguageModel } from "ai"

export type GeminiThinkingLevel = NonNullable<
  NonNullable<GoogleLanguageModelOptions["thinkingConfig"]>["thinkingLevel"]
>

export type GeminiModelConfig = {
  id:
    | "gemini-3.5-flash-lite"
    | "gemini-3.5-flash"
    | "gemini-3.8-flash"
    | "gemini-3.1-pro-preview"
    | "gemini-4-argon"
    | "gemini-4-carbon"
  label: string
  description: string
  supportsReasoning: boolean
  supportsImages: boolean
  defaultThinkingLevel?: GeminiThinkingLevel
}

export const GEMINI_MODELS = [
  {
    id: "gemini-3.5-flash-lite",
    label: "Gemini 3.5 Flash-Lite",
    description:
      "Fast, lightweight Gemini 3.5 model recommended for everyday chat and quick replies",
    supportsReasoning: true,
    supportsImages: true,
    defaultThinkingLevel: "low",
  },
  {
    id: "gemini-3.5-flash",
    label: "Gemini 3.5 Flash",
    description:
      "Balanced Gemini 3.5 Flash model for coding, reasoning, and multimodal chat",
    supportsReasoning: true,
    supportsImages: true,
    defaultThinkingLevel: "medium",
  },
  {
    id: "gemini-3.8-flash",
    label: "Gemini 3.8 Flash",
    description:
      "High-speed Gemini 3.8 Flash model with advanced tool use and reasoning",
    supportsReasoning: true,
    supportsImages: true,
    defaultThinkingLevel: "medium",
  },
  {
    id: "gemini-3.1-pro-preview",
    label: "Gemini 3.1 Pro (Preview)",
    description: "Advanced Gemini 3.1 reasoning and agentic preview model",
    supportsReasoning: true,
    supportsImages: true,
    defaultThinkingLevel: "medium",
  },
  {
    id: "gemini-4-argon",
    label: "Gemini 4 Argon",
    description:
      "High-speed Gemini 4 model for general reasoning and multimodal chat",
    supportsReasoning: true,
    supportsImages: true,
    defaultThinkingLevel: "medium",
  },
  {
    id: "gemini-4-carbon",
    label: "Gemini 4 Carbon",
    description: "Deep-reasoning Gemini 4 model for demanding technical tasks",
    supportsReasoning: true,
    supportsImages: true,
    defaultThinkingLevel: "medium",
  },
] as const satisfies readonly GeminiModelConfig[]

export type GeminiModelId = (typeof GEMINI_MODELS)[number]["id"]
export type AnyGeminiModelId = Parameters<GoogleProvider>[0]

export const DEFAULT_GEMINI_MODEL_ID: GeminiModelId = "gemini-3.5-flash-lite"
export const FAST_GEMINI_MODEL_ID: GeminiModelId = "gemini-3.5-flash-lite"

let cachedProvider: GoogleProvider | null = null
let cachedApiKey: string | undefined

/**
 * Returns an authenticated Google Gemini provider configured from `GEMINI_API_KEY`
 * (or `GOOGLE_GENERATIVE_AI_API_KEY`).
 */
export function getGoogleProvider(): GoogleProvider {
  const apiKey =
    process.env.GEMINI_API_KEY?.trim() ||
    process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim()

  if (!apiKey) {
    throw new Error(
      "Missing GEMINI_API_KEY (or GOOGLE_GENERATIVE_AI_API_KEY) environment variable for Google Gemini requests."
    )
  }

  if (!cachedProvider || cachedApiKey !== apiKey) {
    cachedProvider = createGoogle({ apiKey })
    cachedApiKey = apiKey
  }

  return cachedProvider
}

/** Validates whether a raw string matches a curated Gemini model ID. */
export function isKnownGeminiModel(value: string): value is GeminiModelId {
  return GEMINI_MODELS.some((model) => model.id === value)
}

/** Resolves a requested or configured Gemini model ID safely. */
export function resolveGeminiModelId(modelId?: string | null): AnyGeminiModelId {
  const requested = modelId?.trim()
  if (requested) {
    return requested
  }

  const configured =
    process.env.GEMINI_MODEL?.trim() || process.env.GOOGLE_MODEL?.trim()
  return configured || DEFAULT_GEMINI_MODEL_ID
}

/** Returns an AI SDK `LanguageModel` backed by Google Gemini. */
export function getGeminiModel(modelId?: string | null): LanguageModel {
  const resolvedId = resolveGeminiModelId(modelId)
  return getGoogleProvider()(resolvedId)
}

/** Returns a fast, lightweight Gemini model suited for titles and summaries. */
export function getGeminiTitleModel(): LanguageModel {
  return getGoogleProvider()(FAST_GEMINI_MODEL_ID)
}

/**
 * Builds model-safe Google Gemini provider options, validating `thinkingLevel`
 * against declared model capabilities when present.
 */
export function getGeminiProviderOptions(
  modelId: AnyGeminiModelId = DEFAULT_GEMINI_MODEL_ID,
  thinkingLevel?: GeminiThinkingLevel
): { google: GoogleLanguageModelOptions } | undefined {
  if (!thinkingLevel) {
    return undefined
  }

  const info = googleModelCapabilities(modelId)
  const languageCaps = info?.endpoints.generateContent?.capabilities

  if (languageCaps?.reasoning?.efforts?.length) {
    const supportedLevels = languageCaps.reasoning.efforts
    if (!supportedLevels.includes(thinkingLevel)) {
      return undefined
    }
  }

  return {
    google: {
      thinkingConfig: {
        thinkingLevel,
      },
    },
  }
}
