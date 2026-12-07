"use server"

import { revalidatePath } from "next/cache"

import { requireUser } from "@/features/auth/action/require-user"
import { prisma } from "@/lib/db"

const MAX_TITLE_LENGTH = 200

const conversationSelect = {
  id: true,
  title: true,
  pinned: true,
  createdAt: true,
  updatedAt: true,
} as const

export type ConversationListItem = {
  id: string
  title: string
  pinned: boolean
  createdAt: Date
  updatedAt: Date
}

export type ConversationMessageItem = {
  id: string
  role: string
  content: string
  createdAt: Date
}

export type ConversationWithMessages = ConversationListItem & {
  messages: ConversationMessageItem[]
}

export type CreateConversationInput = {
  title?: string
}

export type UpdateConversationInput = {
  title?: string
  pinned?: boolean
}

/** Validates and trims a conversation ID before querying. */
function normalizeConversationId(conversationId: string): string {
  const id = conversationId.trim()
  if (!id) {
    throw new Error("Conversation ID is required.")
  }
  return id
}

/** Validates and trims a conversation title against length limits. */
function normalizeTitle(rawTitle: string): string {
  const title = rawTitle.trim()
  if (!title) {
    throw new Error("Conversation title cannot be empty.")
  }
  if (title.length > MAX_TITLE_LENGTH) {
    throw new Error(
      `Conversation title must be ${MAX_TITLE_LENGTH} characters or fewer.`
    )
  }
  return title
}

/** Ensures the conversation exists and belongs to the authenticated user. */
async function assertOwnsConversation(
  conversationId: string,
  userId: string
): Promise<ConversationListItem> {
  const id = normalizeConversationId(conversationId)

  const conversation = await prisma.conversation.findFirst({
    where: { id, userId },
    select: conversationSelect,
  })

  if (!conversation) {
    throw new Error("Conversation not found.")
  }

  return conversation
}

/** Lists all conversations owned by the current user, pinned first then newest. */
export async function listConversation(): Promise<ConversationListItem[]> {
  const user = await requireUser()

  return prisma.conversation.findMany({
    where: { userId: user.id },
    orderBy: [{ pinned: "desc" }, { updatedAt: "desc" }],
    select: conversationSelect,
  })
}

/** Fetches a single conversation and its chronological messages for the owner. */
export async function getConversation(
  conversationId: string
): Promise<ConversationWithMessages | null> {
  const user = await requireUser()
  const id = conversationId.trim()
  if (!id) {
    return null
  }

  return prisma.conversation.findFirst({
    where: { id, userId: user.id },
    select: {
      ...conversationSelect,
      messages: {
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          role: true,
          content: true,
          createdAt: true,
        },
      },
    },
  })
}

/** Creates a new conversation for the current user and revalidates the root path. */
export async function createConversation(
  input?: CreateConversationInput
): Promise<ConversationListItem> {
  const user = await requireUser()
  const rawTitle = input?.title?.trim()
  const title = rawTitle ? normalizeTitle(rawTitle) : "New Chat"

  const conversation = await prisma.conversation.create({
    data: {
      userId: user.id,
      title,
    },
    select: conversationSelect,
  })

  revalidatePath("/")
  return conversation
}

/** Updates a conversation title and/or pinned state after verifying ownership. */
export async function updateConversation(
  conversationId: string,
  data: UpdateConversationInput
): Promise<ConversationListItem> {
  const user = await requireUser()
  const { id } = await assertOwnsConversation(conversationId, user.id)

  if (data.title === undefined && data.pinned === undefined) {
    throw new Error("At least one conversation field must be updated.")
  }

  const updateData: { title?: string; pinned?: boolean } = {}

  if (data.title !== undefined) {
    updateData.title = normalizeTitle(data.title)
  }

  if (data.pinned !== undefined) {
    if (typeof data.pinned !== "boolean") {
      throw new Error("Pinned must be a boolean.")
    }
    updateData.pinned = data.pinned
  }

  const updated = await prisma.conversation.update({
    where: { id, userId: user.id },
    data: updateData,
    select: conversationSelect,
  })

  revalidatePath("/")
  return updated
}

/** Deletes a conversation owned by the current user (cascading its messages). */
export async function deleteConversation(
  conversationId: string
): Promise<{ id: string }> {
  const user = await requireUser()
  const { id } = await assertOwnsConversation(conversationId, user.id)

  await prisma.conversation.delete({
    where: { id, userId: user.id },
  })

  revalidatePath("/")
  return { id }
}

/** Deletes all conversations owned by the current user. */
export async function deleteAllConversations(): Promise<{ count: number }> {
  const user = await requireUser()

  const result = await prisma.conversation.deleteMany({
    where: { userId: user.id },
  })

  revalidatePath("/")
  return { count: result.count }
}
