"use client"

import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query"

import { queryKeys } from "@/features/conversation/utils/query-keys"
import {
  clearConversationMessages,
  createMessage,
  createMessages,
  deleteMessage,
  getMessage,
  listMessages,
  updateMessage,
  type CreateMessageInput,
  type CreateMessagesInput,
  type MessageItem,
} from "@/features/messages/actions/messages-action"

/** Invalidates message and conversation caches affected by a message change. */
async function invalidateConversationQueries(
  queryClient: QueryClient,
  conversationId: string
): Promise<void> {
  await Promise.all([
    queryClient.invalidateQueries({
      queryKey: queryKeys.messages.byConversation(conversationId),
    }),
    queryClient.invalidateQueries({
      queryKey: queryKeys.conversations.detail(conversationId),
    }),
    queryClient.invalidateQueries({
      queryKey: queryKeys.conversations.all,
    }),
  ])
}

/** Fetches all messages for a conversation in chronological order. */
export function useMessages(conversationId: string) {
  return useQuery({
    queryKey: queryKeys.messages.byConversation(conversationId),
    queryFn: () => listMessages(conversationId),
    enabled: Boolean(conversationId.trim()),
  })
}

/** Fetches a single message by ID. */
export function useMessage(messageId: string) {
  return useQuery({
    queryKey: ["message", messageId] as const,
    queryFn: () => getMessage(messageId),
    enabled: Boolean(messageId.trim()),
  })
}

/** Creates a message in a conversation and updates caches. */
export function useCreateMessage() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (input: CreateMessageInput) => createMessage(input),
    onSuccess: (created) => {
      queryClient.setQueryData<MessageItem[]>(
        queryKeys.messages.byConversation(created.conversationId),
        (prev) => (prev ? [...prev, created] : [created])
      )
      return invalidateConversationQueries(queryClient, created.conversationId)
    },
  })
}

/** Creates a batch of messages in a conversation and updates caches. */
export function useCreateMessages() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (input: CreateMessagesInput) => createMessages(input),
    onSuccess: (created, { conversationId }) => {
      queryClient.setQueryData<MessageItem[]>(
        queryKeys.messages.byConversation(conversationId),
        (prev) => (prev ? [...prev, ...created] : created)
      )
      return invalidateConversationQueries(queryClient, conversationId)
    },
  })
}

/** Updates a message's content and refreshes related caches. */
export function useUpdateMessage() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      messageId,
      content,
    }: {
      messageId: string
      content: string
    }) => updateMessage(messageId, { content }),
    onSuccess: (updated) => {
      queryClient.setQueryData(["message", updated.id] as const, updated)
      queryClient.setQueryData<MessageItem[]>(
        queryKeys.messages.byConversation(updated.conversationId),
        (prev) =>
          prev?.map((item) => (item.id === updated.id ? updated : item))
      )
      return invalidateConversationQueries(queryClient, updated.conversationId)
    },
  })
}

/** Deletes a message and refreshes related caches. */
export function useDeleteMessage() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (messageId: string) => deleteMessage(messageId),
    onSuccess: ({ id, conversationId }) => {
      queryClient.removeQueries({ queryKey: ["message", id] as const })
      queryClient.setQueryData<MessageItem[]>(
        queryKeys.messages.byConversation(conversationId),
        (prev) => prev?.filter((item) => item.id !== id)
      )
      return invalidateConversationQueries(queryClient, conversationId)
    },
  })
}

/** Clears all messages in a conversation and updates caches. */
export function useClearConversationMessages() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (conversationId: string) =>
      clearConversationMessages(conversationId),
    onSuccess: ({ conversationId }) => {
      queryClient.setQueryData<MessageItem[]>(
        queryKeys.messages.byConversation(conversationId),
        []
      )
      return invalidateConversationQueries(queryClient, conversationId)
    },
  })
}
