"use client";

import { isTextUIPart, type UIMessage } from "ai";
import type { ChatStatus } from "ai";

import {
    Conversation,
    ConversationContent,
    ConversationScrollButton,
} from "@/components/ai-elements/conversation";
import {
    Message,
    MessageContent,
    MessageResponse,
} from "@/components/ai-elements/message";
import { Loader } from "@/components/ai-elements/loader";

/** Extracts plain text from a `UIMessage` by joining all text parts. */
function getMessageText(message: UIMessage) {
    return message.parts
        .filter(isTextUIPart)
        .map((part) => part.text)
        .join("");
}

type ChatMessagesProps = {
    messages: UIMessage[];
    status: ChatStatus;
};

/**
 * Renders the conversation message list with markdown responses and a loading indicator.
 */
export function ChatMessages({ messages, status }: ChatMessagesProps) {
    const lastMessage = messages.at(-1);
    const hasEmptyStreamingAssistant =
        status === "streaming" &&
        lastMessage?.role === "assistant" &&
        !getMessageText(lastMessage).trim();
    const isWaiting =
        (status === "submitted" && lastMessage?.role === "user") ||
        hasEmptyStreamingAssistant;

    return (
        <Conversation>
            <ConversationContent className="w-full px-3 py-4 sm:px-4 sm:py-6 md:px-6 md:py-8">
                {messages.map((message) => {
                    const text = getMessageText(message);
                    if (
                        message.id === lastMessage?.id &&
                        hasEmptyStreamingAssistant &&
                        !text.trim()
                    ) {
                        return null;
                    }

                    return (
                        <Message key={message.id} from={message.role}>
                            <MessageContent>
                                <MessageResponse>{text}</MessageResponse>
                            </MessageContent>
                        </Message>
                    );
                })}

                {isWaiting ? (
                    <Message from="assistant">
                        <MessageContent>
                            <Loader className="self-start" />
                        </MessageContent>
                    </Message>
                ) : null}
            </ConversationContent>
            <ConversationScrollButton />
        </Conversation>
    );
}