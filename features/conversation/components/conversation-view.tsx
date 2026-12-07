"use client";
import * as React from "react"
import { useMemo } from "react"
import Link from "next/link"
import { useChat } from "@ai-sdk/react"
import { useQueryClient } from "@tanstack/react-query"
import { DefaultChatTransport, type UIMessage } from "ai"
import { SquarePenIcon } from "lucide-react"
import { toast } from "sonner"

import { buttonVariants } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { SidebarTrigger } from "@/components/ui/sidebar"
import { cn } from "@/lib/utils"
import { useConversations } from "@/features/conversation/hooks/use-conversations"
import { queryKeys } from "@/features/conversation/utils/query-keys"
import { ChatComposer } from "./chat-composer"
import { ChatEmpty } from "./chat-empty"
import { ChatMessages } from "./chat-messages"

type ConversationViewProps = {
    conversationId: string;
    initialMessages: UIMessage[];
};

/**
 * Main chat view — header, message list (or empty state), and composer with streaming.
 */
export const ConversationView = ({ conversationId, initialMessages }: ConversationViewProps) => {

    const queryClient = useQueryClient();
    const { data: conversations } = useConversations();

    const transport = useMemo(() => new DefaultChatTransport({
        api: "/api/chat",
        prepareSendMessagesRequest: ({ id, messages }) => ({
            body: {
                id, message: messages.at(-1)
            }
        })
    }), []);

    const { messages, sendMessage, status } = useChat({
        id: conversationId,
        messages: initialMessages,
        transport,
        onFinish: () => {
            void queryClient.invalidateQueries({
                queryKey: queryKeys.conversations.all,
            });
        },
        onError: (error) => {
            toast.error(error.message);
        },
    })
    const syncedIdRef = React.useRef<string | null>(null);
    React.useEffect(() => {
        if (!conversations) return;
        if (conversations.some((item) => item.id === conversationId)) {
            syncedIdRef.current = conversationId;
            return;
        }
        if (syncedIdRef.current === conversationId) return;
        syncedIdRef.current = conversationId;
        void queryClient.invalidateQueries({
            queryKey: queryKeys.conversations.all,
        });
    }, [conversationId, conversations, queryClient]);

    const title =
        conversations?.find((item) => item.id === conversationId)?.title ?? "Chat";
    const isSending = status === "submitted" || status === "streaming";

    return (
        <div className="flex h-full min-h-0 min-w-0 flex-1 flex-col">
      <header className="flex min-h-14 shrink-0 items-center gap-2 border-b px-3 pt-[env(safe-area-inset-top)] sm:px-4">
        <SidebarTrigger className="size-10 md:size-7" />
        <Separator
          orientation="vertical"
          className="mx-1 h-4 data-vertical:self-auto"
        />
        <h1 className="min-w-0 flex-1 truncate text-sm font-medium">{title}</h1>
        <Link
          href="/"
          prefetch={false}
          aria-label="New chat"
          className={cn(
            buttonVariants({ variant: "ghost", size: "icon" }),
            "size-10 shrink-0 rounded-lg md:hidden"
          )}
        >
          <SquarePenIcon className="size-4 text-primary" />
        </Link>
      </header>

            {messages.length === 0 ? (
                <ChatEmpty />
            ) : (
                <ChatMessages messages={messages} status={status} />
            )}

            <ChatComposer
                onSend={(text) => {
                    void sendMessage({ text });
                }}
                isSending={isSending}
                autoFocus
            />
        </div>
    )
}