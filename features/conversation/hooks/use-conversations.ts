"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import {
  createConversation,
  deleteAllConversations,
  deleteConversation,
  getConversation,
  listConversation,
  updateConversation,
  type CreateConversationInput,
} from "@/features/conversation/actions/conversation-actions"
import { queryKeys } from "@/features/conversation/utils/query-keys"

/** Fetches all conversations for the current user. */
export function useConversations() {
  return useQuery({
    queryKey: queryKeys.conversations.all,
    queryFn: () => listConversation(),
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

/** Renames a conversation and invalidates list and detail caches. */
export function useUpdateConversation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      conversationId,
      title,
    }: {
      conversationId: string
      title: string
    }) => updateConversation(conversationId, { title }),
    onSuccess: (_, { conversationId }) => {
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
