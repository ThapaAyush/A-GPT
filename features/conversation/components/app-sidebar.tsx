"use client"

import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { UserButton } from "@clerk/nextjs"
import {
  MoreHorizontalIcon,
  PencilIcon,
  PinIcon,
  PinOffIcon,
  PlusIcon,
  Trash2Icon,
} from "lucide-react"

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { ModeToggle } from "@/components/ui/mode-toggle"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from "@/components/ui/sidebar"
import { Skeleton } from "@/components/ui/skeleton"
import {
  useConversations,
  useDeleteConversation,
  useUpdateConversation,
} from "@/features/conversation/hooks/use-conversations"
import { cn } from "@/lib/utils"

type Conversation = NonNullable<
  ReturnType<typeof useConversations>["data"]
>[number]

/**
 * Main application sidebar — logo, new chat, pinned & recent conversations, theme toggle, and account.
 */
export function AppSidebar() {
  const pathname = usePathname()
  const { data: conversations, isLoading } = useConversations()

  const activeId = pathname.startsWith("/c/")
    ? pathname.split("/")[2]
    : undefined

  const pinnedConversations =
    conversations?.filter((conversation) => conversation.pinned) ?? []
  const recentConversations =
    conversations?.filter((conversation) => !conversation.pinned) ?? []

  return (
    <Sidebar collapsible="icon" variant="inset">
      <SidebarHeader className="gap-2">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              size="lg"
              className="font-semibold tracking-tight"
              render={<Link href="/" prefetch={false} />}
            >
              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary text-sm text-primary-foreground">
                C
              </span>
              <span>ChaiGPT</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton
              tooltip="New chat"
              render={<Link href="/" prefetch={false} />}
            >
              <PlusIcon />
              <span>New chat</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        {!isLoading && pinnedConversations.length > 0 && (
          <SidebarGroup>
            <SidebarGroupLabel>Pinned</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {pinnedConversations.map((conversation) => (
                  <ChatItem
                    key={conversation.id}
                    conversation={conversation}
                    isActive={activeId === conversation.id}
                  />
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}

        <SidebarGroup>
          <SidebarGroupLabel>Chats</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              <ChatList
                conversations={recentConversations}
                hasAnyConversations={Boolean(conversations?.length)}
                isLoading={isLoading}
                activeId={activeId}
              />
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter>
        <SidebarFooterMenu />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}

/** Renders the conversation list with loading skeletons or an empty-state message. */
function ChatList({
  conversations,
  hasAnyConversations,
  isLoading,
  activeId,
}: {
  conversations: Conversation[]
  hasAnyConversations: boolean
  isLoading: boolean
  activeId: string | undefined
}) {
  if (isLoading) {
    return (
      <>
        {Array.from({ length: 5 }).map((_, index) => (
          <SidebarMenuItem key={index}>
            <Skeleton className="h-8 w-full" />
          </SidebarMenuItem>
        ))}
      </>
    )
  }

  if (!hasAnyConversations) {
    return (
      <p className="px-2 py-1.5 text-xs text-muted-foreground group-data-[collapsible=icon]:hidden">
        No chats yet
      </p>
    )
  }

  if (conversations.length === 0) {
    return (
      <p className="px-2 py-1.5 text-xs text-muted-foreground group-data-[collapsible=icon]:hidden">
        All chats pinned above
      </p>
    )
  }

  return (
    <>
      {conversations.map((conversation) => (
        <ChatItem
          key={conversation.id}
          conversation={conversation}
          isActive={activeId === conversation.id}
        />
      ))}
    </>
  )
}

/** Single sidebar row for a conversation with rename, pin, and delete actions. */
function ChatItem({
  conversation,
  isActive,
}: {
  conversation: Conversation
  isActive: boolean
}) {
  const router = useRouter()
  const updateConversation = useUpdateConversation()
  const deleteConversation = useDeleteConversation()

  /** Prompts the user to rename the conversation and persists the new title. */
  function handleRename() {
    const next = window.prompt("Rename chat", conversation.title)?.trim()
    if (!next || next === conversation.title) return
    updateConversation.mutate({
      conversationId: conversation.id,
      title: next,
    })
  }

  function handleDelete() {
    deleteConversation.mutate(conversation.id, {
      onSuccess: () => {
        if (isActive) {
          router.replace("/")
        }
      },
    })
  }

  return (
    <SidebarMenuItem>
      <SidebarMenuButton
        isActive={isActive}
        tooltip={conversation.title}
        render={<Link href={`/c/${conversation.id}`} />}
        className={cn(isActive && "font-medium")}
      >
        {conversation.pinned && (
          <PinIcon className="size-3.5 shrink-0 text-primary" />
        )}
        <span className="truncate">{conversation.title}</span>
      </SidebarMenuButton>

      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <SidebarMenuAction
              showOnHover
              className="data-popup-open:bg-sidebar-accent"
            />
          }
        >
          <MoreHorizontalIcon />
          <span className="sr-only">Chat actions</span>
        </DropdownMenuTrigger>
        <DropdownMenuContent side="right" align="start">
          <DropdownMenuItem onClick={handleRename}>
            <PencilIcon />
            Rename
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={() =>
              updateConversation.mutate({
                conversationId: conversation.id,
                pinned: !conversation.pinned,
              })
            }
          >
            {conversation.pinned ? <PinOffIcon /> : <PinIcon />}
            {conversation.pinned ? "Unpin" : "Pin"}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onClick={handleDelete}>
            <Trash2Icon />
            Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </SidebarMenuItem>
  )
}

/** Footer menu with Clerk account button and theme toggle. */
function SidebarFooterMenu() {
  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <div className="flex items-center justify-between gap-2 px-1 py-1.5 group-data-[collapsible=icon]:flex-col">
          <div className="flex min-w-0 items-center gap-2">
            <UserButton
              appearance={{
                elements: {
                  avatarBox: "size-8",
                },
              }}
            />
            <span className="truncate text-sm text-muted-foreground group-data-[collapsible=icon]:hidden">
              Account
            </span>
          </div>
          <ModeToggle />
        </div>
      </SidebarMenuItem>
    </SidebarMenu>
  )
}
