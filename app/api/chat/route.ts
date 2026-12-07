import { revalidatePath } from "next/cache"
import {
  APICallError,
  convertToModelMessages,
  createUIMessageStreamResponse,
  generateId,
  streamText,
  toUIMessageStream,
  type UIMessage,
} from "ai"

import {
  getGeminiModel,
  getGeminiProviderOptions,
  isKnownGeminiModel,
  resolveGeminiModelId,
  type GeminiThinkingLevel,
} from "@/features/ai/utils/model"
import { CHAT_SYSTEM_PROMPT } from "@/features/ai/utils/system-prompt"
import { requireUser } from "@/features/auth/action/require-user"
import { prisma } from "@/lib/db"

export const maxDuration = 60

const MAX_AUTO_TITLE_LENGTH = 60

const VALID_THINKING_LEVELS = new Set<GeminiThinkingLevel>([
  "minimal",
  "low",
  "medium",
  "high",
  "xhigh",
])

type ChatRequestBody = {
  id?: unknown
  conversationId?: unknown
  message?: unknown
  messages?: unknown
  model?: unknown
  thinkingLevel?: unknown
  reasoningEffort?: unknown
  trigger?: unknown
}

function toStoredRole(role: string): UIMessage["role"] {
  if (role === "user" || role === "assistant" || role === "system") {
    return role
  }
  return "assistant"
}

function dbMessageToUIMessage(item: {
  id: string
  role: string
  content: string
}): UIMessage {
  return {
    id: item.id,
    role: toStoredRole(item.role),
    parts: [{ type: "text", text: item.content }],
  }
}

function extractTextFromParts(parts: UIMessage["parts"]): string {
  return parts
    .filter(
      (part): part is Extract<UIMessage["parts"][number], { type: "text" }> =>
        part.type === "text"
    )
    .map((part) => part.text)
    .join("")
}

function normalizeIncomingUserMessage(raw: unknown): UIMessage | null {
  if (!raw || typeof raw !== "object") {
    return null
  }

  const candidate = raw as {
    id?: unknown
    role?: unknown
    parts?: unknown
    content?: unknown
  }

  if (candidate.role !== "user") {
    return null
  }

  const id =
    typeof candidate.id === "string" && candidate.id.trim()
      ? candidate.id.trim()
      : generateId()

  if (Array.isArray(candidate.parts) && candidate.parts.length > 0) {
    return {
      id,
      role: "user",
      parts: candidate.parts as UIMessage["parts"],
    }
  }

  if (typeof candidate.content === "string" && candidate.content.trim()) {
    return {
      id,
      role: "user",
      parts: [{ type: "text", text: candidate.content }],
    }
  }

  return null
}

function deriveConversationTitle(text: string): string {
  const collapsed = text.replace(/\s+/g, " ").trim()
  if (collapsed.length <= MAX_AUTO_TITLE_LENGTH) {
    return collapsed
  }
  return `${collapsed.slice(0, MAX_AUTO_TITLE_LENGTH - 3).trimEnd()}...`
}

function parseThinkingLevel(
  thinkingLevel: unknown,
  reasoningEffort: unknown
): GeminiThinkingLevel | undefined {
  const candidate =
    typeof thinkingLevel === "string"
      ? thinkingLevel
      : typeof reasoningEffort === "string"
        ? reasoningEffort
        : undefined
  if (!candidate) {
    return undefined
  }
  const normalized = candidate.trim().toLowerCase()
  if (normalized === "none") {
    return "minimal"
  }
  return VALID_THINKING_LEVELS.has(normalized as GeminiThinkingLevel)
    ? (normalized as GeminiThinkingLevel)
    : undefined
}

function getUserFacingStreamError(error: unknown): string {
  if (APICallError.isInstance(error)) {
    const msg = error.message.toLowerCase()
    if (
      error.statusCode === 429 ||
      msg.includes("quota") ||
      msg.includes("resource_exhausted") ||
      msg.includes("rate limit")
    ) {
      return "Gemini API quota or rate limit reached. Check your quota/billing in Google AI Studio or try again shortly."
    }
    if (
      error.statusCode === 401 ||
      error.statusCode === 403 ||
      msg.includes("api key") ||
      msg.includes("api_key_invalid") ||
      msg.includes("permission_denied")
    ) {
      return "Invalid or unauthorized Gemini API key. Check your GEMINI_API_KEY environment variable."
    }
    if (
      error.statusCode === 404 ||
      msg.includes("not found") ||
      msg.includes("no longer available")
    ) {
      return "Requested Gemini model is unavailable for this API key. Check GEMINI_MODEL or try another model."
    }
  }
  return "Failed to generate a response. Please try again."
}

export async function POST(req: Request) {
  let user
  try {
    user = await requireUser()
  } catch {
    return Response.json({ error: "Unauthorized." }, { status: 401 })
  }

  let body: ChatRequestBody
  try {
    body = (await req.json()) as ChatRequestBody
  } catch {
    return Response.json(
      { error: "Invalid JSON request body." },
      { status: 400 }
    )
  }

  const rawConversationId =
    typeof body.conversationId === "string"
      ? body.conversationId
      : typeof body.id === "string"
        ? body.id
        : ""
  const conversationId = rawConversationId.trim()

  if (!conversationId) {
    return Response.json(
      { error: "conversationId is required." },
      { status: 400 }
    )
  }

  const rawIncoming =
    body.message !== undefined
      ? body.message
      : Array.isArray(body.messages)
        ? body.messages.at(-1)
        : undefined

  const incomingUserMessage = normalizeIncomingUserMessage(rawIncoming)
  if (!incomingUserMessage) {
    return Response.json(
      { error: "A valid user message is required." },
      { status: 400 }
    )
  }

  const userText = extractTextFromParts(incomingUserMessage.parts).trim()
  const hasNonTextParts = incomingUserMessage.parts.some(
    (part) => part.type !== "text"
  )
  if (!userText && !hasNonTextParts) {
    return Response.json(
      { error: "Message content cannot be empty." },
      { status: 400 }
    )
  }

  const conversation = await prisma.conversation.findFirst({
    where: { id: conversationId, userId: user.id },
    select: {
      id: true,
      title: true,
      messages: {
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          role: true,
          content: true,
        },
      },
    },
  })

  if (!conversation) {
    return Response.json(
      { error: "Conversation not found." },
      { status: 404 }
    )
  }

  const dbUiMessages = conversation.messages.map(dbMessageToUIMessage)
  const existingUserIdx = dbUiMessages.findIndex(
    (msg) => msg.id === incomingUserMessage.id
  )
  const isExistingUserMessage = existingUserIdx !== -1

  if (!isExistingUserMessage && userText) {
    const nextTitle =
      conversation.messages.length === 0 && conversation.title === "New Chat"
        ? deriveConversationTitle(userText)
        : undefined

    await prisma.$transaction(async (tx) => {
      await tx.message.create({
        data: {
          conversationId,
          role: "user",
          content: userText,
        },
      })
      await tx.conversation.update({
        where: { id: conversationId },
        data: {
          updatedAt: new Date(),
          ...(nextTitle ? { title: nextTitle } : {}),
        },
      })
    })
  }

  const uiMessages: UIMessage[] = isExistingUserMessage
    ? dbUiMessages.slice(0, existingUserIdx + 1)
    : [...dbUiMessages, incomingUserMessage]

  const requestedModel =
    typeof body.model === "string" && isKnownGeminiModel(body.model.trim())
      ? body.model.trim()
      : undefined
  const modelId = resolveGeminiModelId(requestedModel)
  const thinkingLevel = parseThinkingLevel(
    body.thinkingLevel,
    body.reasoningEffort
  )
  const providerOptions = getGeminiProviderOptions(modelId, thinkingLevel)

  try {
    const modelMessages = await convertToModelMessages(uiMessages)
    const result = streamText({
      model: getGeminiModel(modelId),
      system: CHAT_SYSTEM_PROMPT,
      messages: modelMessages,
      abortSignal: req.signal,
      ...(providerOptions ? { providerOptions } : {}),
    })

    return createUIMessageStreamResponse({
      stream: toUIMessageStream({
        stream: result.stream,
        originalMessages: uiMessages,
        onError: (error) => {
          console.error("Chat stream error:", error)
          return getUserFacingStreamError(error)
        },
        onEnd: async ({ responseMessage }) => {
          const assistantText = extractTextFromParts(
            responseMessage.parts
          ).trim()
          if (!assistantText) {
            return
          }

          await prisma.$transaction(async (tx) => {
            await tx.message.create({
              data: {
                conversationId,
                role: "assistant",
                content: assistantText,
              },
            })
            await tx.conversation.update({
              where: { id: conversationId },
              data: { updatedAt: new Date() },
            })
          })

          try {
            revalidatePath("/")
          } catch {
            // Ignore cache revalidation errors after stream teardown.
          }
        },
      }),
    })
  } catch (error) {
    console.error("Failed to start chat stream:", error)
    return Response.json(
      { error: "Failed to start chat response." },
      { status: 500 }
    )
  }
}
