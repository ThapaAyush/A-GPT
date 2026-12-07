"use client"

import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { UserButton } from "@clerk/nextjs"
import {
  MessageSquareIcon,
  MoreHorizontalIcon,
  PencilIcon,
  PinIcon,
  PinOffIcon,
  PlusIcon,
  Trash2Icon,
  XIcon,
} from "lucide-react"

import { Button } from "@/components/ui/button"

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
  SidebarSeparator,
  useSidebar,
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
  const { isMobile, setOpenMobile } = useSidebar()

  function closeMobileSidebar() {
    if (isMobile) {
      setOpenMobile(false)
    }
  }

  const activeId = pathname.startsWith("/c/")
    ? pathname.split("/")[2]
    : undefined

  const pinnedConversations =
    conversations?.filter((conversation) => conversation.pinned) ?? []
  const recentConversations =
    conversations?.filter((conversation) => !conversation.pinned) ?? []

  return (
    <Sidebar collapsible="icon" variant="inset">
      <SidebarHeader className="gap-3 p-3 pt-[max(0.75rem,env(safe-area-inset-top))] group-data-[collapsible=icon]:p-2">
        <SidebarMenu className="gap-2">
          <SidebarMenuItem>
            <div className="flex items-center gap-1.5">
              <SidebarMenuButton
                size="lg"
                onClick={closeMobileSidebar}
                className="min-w-0 flex-1 gap-2.5 rounded-xl px-1.5 font-semibold tracking-tight hover:bg-sidebar-accent/70 group-data-[collapsible=icon]:flex-none"
                render={<Link href="/" prefetch={false} />}
              >
                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary text-sm font-bold text-primary-foreground shadow-sm ring-1 ring-primary/40">
                  A
                </span>
                <span className="text-[15px] font-semibold tracking-tight text-sidebar-foreground">
                  A-GPT
                </span>
              </SidebarMenuButton>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={closeMobileSidebar}
                aria-label="Close sidebar"
                className="size-10 shrink-0 rounded-lg text-sidebar-foreground md:hidden"
              >
                <XIcon className="size-4" />
              </Button>
            </div>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton
              tooltip="New chat"
              onClick={closeMobileSidebar}
              render={<Link href="/" prefetch={false} />}
              className="h-10 rounded-lg border border-sidebar-border bg-background/80 px-2.5 font-medium text-sidebar-foreground shadow-xs transition-colors hover:border-primary/60 hover:bg-primary/10 hover:text-sidebar-foreground md:h-9 dark:bg-black/50 dark:hover:bg-primary/15"
            >
              <PlusIcon className="text-primary" />
              <span>New chat</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarSeparator className="mx-3 opacity-60 group-data-[collapsible=icon]:mx-2" />

      <SidebarContent>
        {!isLoading && pinnedConversations.length > 0 && (
          <SidebarGroup className="px-2.5 py-2 group-data-[collapsible=icon]:p-2">
            <SidebarGroupLabel className="px-2 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
              Pinned
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu className="gap-1">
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

        <SidebarGroup className="px-2.5 py-2 group-data-[collapsible=icon]:p-2">
          <SidebarGroupLabel className="px-2 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
            Chats
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu className="gap-1">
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

      <SidebarSeparator className="mx-3 opacity-60 group-data-[collapsible=icon]:mx-2" />

      <SidebarFooter className="p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] group-data-[collapsible=icon]:p-2">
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
  const { isMobile, setOpenMobile } = useSidebar()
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
        if (isMobile) {
          setOpenMobile(false)
        }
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
        onClick={() => {
          if (isMobile) {
            setOpenMobile(false)
          }
        }}
        render={<Link href={`/c/${conversation.id}`} />}
        className={cn(
          "relative min-h-10 rounded-lg px-2.5 transition-colors group-has-data-[sidebar=menu-action]/menu-item:pr-10 hover:bg-sidebar-accent/70 md:min-h-8 md:group-has-data-[sidebar=menu-action]/menu-item:pr-8",
          isActive &&
            "font-medium ring-1 ring-primary/40 before:absolute before:inset-y-1.5 before:left-0 before:w-0.5 before:rounded-full before:bg-primary group-data-[collapsible=icon]:before:hidden"
        )}
      >
        {conversation.pinned ? (
          <PinIcon className="size-3.5 shrink-0 text-primary" />
        ) : (
          <MessageSquareIcon
            className={cn(
              "size-3.5 shrink-0 transition-colors",
              isActive ? "text-primary" : "text-muted-foreground"
            )}
          />
        )}
        <span className="truncate">{conversation.title}</span>
      </SidebarMenuButton>

      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <SidebarMenuAction
              showOnHover
              className="right-1 size-8 peer-data-[size=default]/menu-button:top-1 data-popup-open:bg-sidebar-accent md:size-5 md:peer-data-[size=default]/menu-button:top-1.5"
            />
          }
        >
          <MoreHorizontalIcon />
          <span className="sr-only">Chat actions</span>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          side={isMobile ? "bottom" : "right"}
          align={isMobile ? "end" : "start"}
        >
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
        <div className="flex items-center justify-between gap-2 rounded-xl border border-sidebar-border bg-background/70 px-2.5 py-2 group-data-[collapsible=icon]:flex-col group-data-[collapsible=icon]:border-0 group-data-[collapsible=icon]:bg-transparent group-data-[collapsible=icon]:p-0 dark:bg-black/40">
          <div className="flex min-w-0 items-center gap-2.5">
            <UserButton
              appearance={{
                elements: {
                  avatarBox: "size-8 ring-1 ring-primary/35",
                },
              }}
            />
            <span className="truncate text-sm font-medium text-sidebar-foreground group-data-[collapsible=icon]:hidden">
              Account
            </span>
          </div>
          <ModeToggle />
        </div>
      </SidebarMenuItem>
    </SidebarMenu>
  )
}
