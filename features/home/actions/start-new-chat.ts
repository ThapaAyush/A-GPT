"use server"

import { requireUser } from "@/features/auth/action/require-user"
import { prisma } from "@/lib/db"

/** Creates a new conversation for the authenticated user and returns its ID. */
export async function startNewChat(): Promise<string> {
  const user = await requireUser()

  const conversation = await prisma.conversation.create({
    data: {
      userId: user.id,
      title: "New Chat",
    },
    select: { id: true },
  })

  return conversation.id
}
