"use server"

import { revalidatePath } from "next/cache"

import { requireUser } from "@/features/auth/action/require-user"
import { prisma } from "@/lib/db"
import type { Prisma } from "@/lib/generated/prisma/client"

export type MessageRole = "user" | "assistant" | "system"

export type MessageItem = {
  id: string
  conversationId: string
  role: string
  content: string
  createdAt: Date
}

export type CreateMessageInput = {
  conversationId: string
  role: MessageRole
  content: string
}

export type CreateMessagesInput = {
  conversationId: string
  messages: Array<{
    role: MessageRole
    content: string
  }>
}

export type UpdateMessageInput = {
  content: string
}

const VALID_ROLES = new Set<string>(["user", "assistant", "system"])

const messageSelect = {
  id: true,
  conversationId: true,
  role: true,
  content: true,
  createdAt: true,
} as const

/** Validates and trims an entity ID before querying. */
function normalizeId(rawId: string, label: string): string {
  const id = rawId.trim()
  if (!id) {
    throw new Error(`${label} is required.`)
  }
  return id
}

/** Validates that a message role is one of user, assistant, or system. */
function normalizeRole(role: string): MessageRole {
  if (!VALID_ROLES.has(role)) {
    throw new Error("Invalid message role.")
  }
  return role as MessageRole
}

/** Validates that message content is non-empty after trimming. */
function normalizeContent(rawContent: string): string {
  const content = rawContent.trim()
  if (!content) {
    throw new Error("Message content cannot be empty.")
  }
  return content
}

/** Ensures the conversation exists and belongs to the current user. */
async function assertOwnsConversation(
  conversationId: string,
  userId: string
): Promise<{ id: string }> {
  const id = normalizeId(conversationId, "Conversation ID")

  const conversation = await prisma.conversation.findFirst({
    where: { id, userId },
    select: { id: true },
  })

  if (!conversation) {
    throw new Error("Conversation not found.")
  }

  return conversation
}

/** Ensures the message exists and belongs to a conversation owned by the user. */
async function assertOwnsMessage(
  messageId: string,
  userId: string
): Promise<MessageItem> {
  const id = normalizeId(messageId, "Message ID")

  const message = await prisma.message.findFirst({
    where: {
      id,
      conversation: { userId },
    },
    select: messageSelect,
  })

  if (!message) {
    throw new Error("Message not found.")
  }

  return message
}

/** Runs a message mutation atomically, bumps parent updatedAt for sorting, and revalidates. */
async function withConversationActivity<T>(
  conversationId: string,
  run: (tx: Prisma.TransactionClient) => Promise<T>
): Promise<T> {
  const result = await prisma.$transaction(async (tx) => {
    const value = await run(tx)
    await tx.conversation.update({
      where: { id: conversationId },
      data: { updatedAt: new Date() },
    })
    return value
  })

  revalidatePath("/")
  return result
}

/** Lists all messages in an owned conversation ordered chronologically. */
export async function listMessages(
  conversationId: string
): Promise<MessageItem[]> {
  const user = await requireUser()
  const { id } = await assertOwnsConversation(conversationId, user.id)

  return prisma.message.findMany({
    where: { conversationId: id },
    orderBy: { createdAt: "asc" },
    select: messageSelect,
  })
}

/** Fetches a single message if its conversation belongs to the current user. */
export async function getMessage(
  messageId: string
): Promise<MessageItem | null> {
  const user = await requireUser()
  const id = messageId.trim()
  if (!id) {
    return null
  }

  return prisma.message.findFirst({
    where: {
      id,
      conversation: { userId: user.id },
    },
    select: messageSelect,
  })
}

/** Creates a single message in an owned conversation. */
export async function createMessage(
  input: CreateMessageInput
): Promise<MessageItem> {
  const user = await requireUser()
  const { id: conversationId } = await assertOwnsConversation(
    input.conversationId,
    user.id
  )
  const role = normalizeRole(input.role)
  const content = normalizeContent(input.content)

  return withConversationActivity(conversationId, (tx) =>
    tx.message.create({
      data: { conversationId, role, content },
      select: messageSelect,
    })
  )
}

/** Creates multiple messages sequentially inside one transaction for an owned conversation. */
export async function createMessages(
  input: CreateMessagesInput
): Promise<MessageItem[]> {
  const user = await requireUser()
  const { id: conversationId } = await assertOwnsConversation(
    input.conversationId,
    user.id
  )

  if (!input.messages.length) {
    throw new Error("At least one message is required.")
  }

  const normalized = input.messages.map((item) => ({
    role: normalizeRole(item.role),
    content: normalizeContent(item.content),
  }))

  return withConversationActivity(conversationId, async (tx) => {
    const items: MessageItem[] = []
    for (const entry of normalized) {
      const msg = await tx.message.create({
        data: {
          conversationId,
          role: entry.role,
          content: entry.content,
        },
        select: messageSelect,
      })
      items.push(msg)
    }
    return items
  })
}

/** Updates an existing message's content after verifying conversation ownership. */
export async function updateMessage(
  messageId: string,
  data: UpdateMessageInput
): Promise<MessageItem> {
  const user = await requireUser()
  const existing = await assertOwnsMessage(messageId, user.id)
  const content = normalizeContent(data.content)

  return withConversationActivity(existing.conversationId, (tx) =>
    tx.message.update({
      where: { id: existing.id },
      data: { content },
      select: messageSelect,
    })
  )
}

/** Deletes a single message owned by the current user. */
export async function deleteMessage(
  messageId: string
): Promise<{ id: string; conversationId: string }> {
  const user = await requireUser()
  const existing = await assertOwnsMessage(messageId, user.id)

  await withConversationActivity(existing.conversationId, (tx) =>
    tx.message.delete({
      where: { id: existing.id },
    })
  )

  return { id: existing.id, conversationId: existing.conversationId }
}

/** Clears all messages in an owned conversation without deleting the conversation itself. */
export async function clearConversationMessages(
  conversationId: string
): Promise<{ count: number; conversationId: string }> {
  const user = await requireUser()
  const { id } = await assertOwnsConversation(conversationId, user.id)

  const deleted = await withConversationActivity(id, (tx) =>
    tx.message.deleteMany({
      where: { conversationId: id },
    })
  )

  return { count: deleted.count, conversationId: id }
}
