"use server"

import { currentUser } from "@clerk/nextjs/server"

import { prisma } from "@/lib/db"
import type { User } from "@/lib/generated/prisma/client"

export type OnboardUserResult =
  | { success: true; user: User }
  | { success: false; error: string }

/**
 * Syncs the currently authenticated Clerk user into the local PostgreSQL `User` table.
 */
export async function onboardUser(): Promise<OnboardUserResult> {
  try {
    const clerkUser = await currentUser()

    if (!clerkUser) {
      return { success: false, error: "Unauthorized" }
    }

    const email =
      clerkUser.primaryEmailAddress?.emailAddress ??
      clerkUser.emailAddresses[0]?.emailAddress

    if (!email) {
      return { success: false, error: "User email address is required" }
    }

    const fullName = [clerkUser.firstName, clerkUser.lastName]
      .filter(Boolean)
      .join(" ")
      .trim()

    const name = fullName || clerkUser.fullName || clerkUser.username || null
    const imageUrl = clerkUser.imageUrl || null

    const user = await prisma.user.upsert({
      where: { clerkId: clerkUser.id },
      update: {
        email,
        name,
        imageUrl,
      },
      create: {
        clerkId: clerkUser.id,
        email,
        name,
        imageUrl,
      },
    })

    return { success: true, user }
  } catch (error) {
    console.error("Failed to onboard user:", error)
    return { success: false, error: "Failed to onboard user" }
  }
}

/** Alias for `onboardUser` matching layout imports. */
export async function onBoard(): Promise<OnboardUserResult> {
  return onboardUser()
}
