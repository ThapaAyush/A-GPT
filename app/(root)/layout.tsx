import { cookies } from "next/headers"
import { auth } from "@clerk/nextjs/server"

import { onBoard } from "@/features/auth/action/onboard"
import { ChatShell } from "@/features/conversation/components/chat-shell"

export default async function RootGroupLayout({
  children,
}: {
  children: React.ReactNode
}) {
  await auth.protect()
  await onBoard()

  const cookieStore = await cookies()
  const defaultOpen = cookieStore.get("sidebar_state")?.value !== "false"

  return <ChatShell defaultOpen={defaultOpen}>{children}</ChatShell>
}
