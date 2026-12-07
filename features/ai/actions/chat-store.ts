"use server"

import { isTextUIPart, type UIMessage } from "ai"

import { requireUser } from "@/features/auth/action/require-user"
import { prisma } from "@/lib/db"

const MAX_AUTO_TITLE_LENGTH = 48

/** Extracts plain text from an AI SDK `UIMessage` by joining all text parts. */
function getMessageText(message: UIMessage): string {
  return message.parts
    .filter(isTextUIPart)
    .map((part) => part.text)
    .join("")
}

function normalizeUiRole(role: string): UIMessage["role"] {
  const normalized = role.trim().toLowerCase()
  if (normalized === "assistant") return "assistant"
  if (normalized === "system") return "system"
  return "user"
}

/**
 * Loads all messages for an owned conversation from the database as AI SDK `UIMessage`s.
 */
export async function loadChatMessages(
  conversationId: string
): Promise<UIMessage[]> {
  const user = await requireUser()
  const id = conversationId.trim()
  if (!id) {
    return []
  }

  const rows = await prisma.message.findMany({
    where: {
      conversationId: id,
      conversation: { userId: user.id },
    },
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      role: true,
      content: true,
    },
  })

  return rows.map((row) => ({
    id: row.id,
    role: normalizeUiRole(row.role),
    parts: [{ type: "text", text: row.content }],
  }))
}

type SaveChatMessagesOptions = {
  updateTitle?: boolean
}

/**
 * Persists AI SDK `UIMessage`s into the database for an owned conversation.
 */
export async function saveChatMessages(
  conversationId: string,
  messages: UIMessage[],
  options: SaveChatMessagesOptions = {}
): Promise<void> {
  const user = await requireUser()
  const id = conversationId.trim()
  if (!id) {
    throw new Error("Conversation ID is required.")
  }

  const conversation = await prisma.conversation.findFirst({
    where: { id, userId: user.id },
    select: { id: true, title: true },
  })

  if (!conversation) {
    throw new Error("Conversation not found.")
  }

  const { updateTitle = true } = options

  await prisma.$transaction(async (tx) => {
    for (const message of messages) {
      if (message.role === "system") continue

      const content = getMessageText(message)
      const role = message.role === "assistant" ? "assistant" : "user"

      const existing = await tx.message.findFirst({
        where: { id: message.id, conversationId: conversation.id },
        select: { id: true },
      })

      if (existing) {
        await tx.message.update({
          where: { id: existing.id },
          data: { content },
        })
      } else {
        await tx.message.create({
          data: {
            conversationId: conversation.id,
            role,
            content,
          },
        })
      }
    }

    const firstUser = messages.find((message) => message.role === "user")
    const firstUserText = firstUser
      ? getMessageText(firstUser).replace(/\s+/g, " ").trim()
      : ""

    await tx.conversation.update({
      where: { id: conversation.id },
      data: {
        updatedAt: new Date(),
        ...(updateTitle && conversation.title === "New Chat" && firstUserText
          ? { title: firstUserText.slice(0, MAX_AUTO_TITLE_LENGTH) }
          : {}),
      },
    })
  })
}
