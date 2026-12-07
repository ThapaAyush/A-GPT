"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import {
  createConversation,
  deleteAllConversations,
  deleteConversation,
  getConversation,
  listConversation,
  updateConversation,
  type ConversationListItem,
  type ConversationWithMessages,
  type CreateConversationInput,
} from "@/features/conversation/actions/conversation-actions"
import { queryKeys } from "@/features/conversation/utils/query-keys"

export type UseConversationsOptions = {
  enabled?: boolean
  initialData?: ConversationListItem[]
}

/** Fetches all conversations for the current user. */
export function useConversations(options?: UseConversationsOptions) {
  return useQuery({
    queryKey: queryKeys.conversations.all,
    queryFn: () => listConversation(),
    enabled: options?.enabled ?? true,
    initialData: options?.initialData,
    initialDataUpdatedAt: options?.initialData ? 0 : undefined,
  })
}

/** Fetches a single conversation and its messages by ID. */
export function useConversation(conversationId: string) {
  return useQuery({
    queryKey: queryKeys.conversations.detail(conversationId),
    queryFn: () => getConversation(conversationId),
    enabled: Boolean(conversationId.trim()),
  })
}

/** Creates a new conversation and refreshes the conversation list cache. */
export function useCreateConversation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (input?: CreateConversationInput) => createConversation(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.conversations.all })
    },
  })
}

export type UpdateConversationVariables = {
  conversationId: string
  title?: string
  pinned?: boolean
}

/** Updates a conversation (rename or pin toggle) with optimistic cache updates. */
export function useUpdateConversation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      conversationId,
      title,
      pinned,
    }: UpdateConversationVariables) =>
      updateConversation(conversationId, { title, pinned }),
    onMutate: async ({ conversationId, title, pinned }) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.conversations.all })

      const previousList = queryClient.getQueryData<ConversationListItem[]>(
        queryKeys.conversations.all
      )
      const previousDetail =
        queryClient.getQueryData<ConversationWithMessages | null>(
          queryKeys.conversations.detail(conversationId)
        )

      queryClient.setQueryData<ConversationListItem[]>(
        queryKeys.conversations.all,
        (prev) =>
          prev?.map((item) =>
            item.id === conversationId
              ? {
                  ...item,
                  ...(title !== undefined ? { title: title.trim() } : {}),
                  ...(pinned !== undefined ? { pinned } : {}),
                }
              : item
          )
      )

      queryClient.setQueryData<ConversationWithMessages | null>(
        queryKeys.conversations.detail(conversationId),
        (prev) =>
          prev
            ? {
                ...prev,
                ...(title !== undefined ? { title: title.trim() } : {}),
                ...(pinned !== undefined ? { pinned } : {}),
              }
            : prev
      )

      return { previousList, previousDetail }
    },
    onError: (_, { conversationId }, context) => {
      if (context?.previousList !== undefined) {
        queryClient.setQueryData(
          queryKeys.conversations.all,
          context.previousList
        )
      }
      if (context?.previousDetail !== undefined) {
        queryClient.setQueryData(
          queryKeys.conversations.detail(conversationId),
          context.previousDetail
        )
      }
    },
    onSettled: (_, __, { conversationId }) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.conversations.all })
      queryClient.invalidateQueries({
        queryKey: queryKeys.conversations.detail(conversationId),
      })
    },
  })
}

/** Deletes a conversation and clears its cached list/detail/message queries. */
export function useDeleteConversation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (conversationId: string) => deleteConversation(conversationId),
    onSuccess: (_, conversationId) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.conversations.all })
      queryClient.removeQueries({
        queryKey: queryKeys.conversations.detail(conversationId),
      })
      queryClient.removeQueries({
        queryKey: queryKeys.messages.byConversation(conversationId),
      })
    },
  })
}

/** Deletes all conversations for the current user and refreshes caches. */
export function useDeleteAllConversations() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: () => deleteAllConversations(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.conversations.all })
      queryClient.removeQueries({ queryKey: ["conversation"] })
      queryClient.removeQueries({ queryKey: ["messages"] })
    },
  })
}
