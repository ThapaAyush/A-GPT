"use client";

import * as React from "react";
import { ArrowUpIcon } from "lucide-react";

import {
    InputGroup,
    InputGroupAddon,
    InputGroupButton,
    InputGroupTextarea,
} from "@/components/ui/input-group";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";

type ChatComposerProps = {
    onSend: (content: string) => Promise<void> | void;
    isSending?: boolean;
    placeholder?: string;
    className?: string;
    autoFocus?: boolean;
};

/**
 * Message input form with send button. Enter sends; Shift+Enter inserts a newline.
 */
export function ChatComposer({
    onSend,
    isSending = false,
    placeholder = "Message A-GPT…",
    className,
    autoFocus = false,
}: ChatComposerProps) {
    const [value, setValue] = React.useState("");
    const textareaRef = React.useRef<HTMLTextAreaElement>(null);

    React.useEffect(() => {
        if (autoFocus && !window.matchMedia("(pointer: coarse)").matches) {
            textareaRef.current?.focus();
        }
    }, [autoFocus]);

    /** Submits the current message when the form is submitted or Enter is pressed. */
    async function handleSubmit(event?: React.FormEvent) {
        event?.preventDefault();
        const content = value.trim();
        if (!content || isSending) return;

        setValue("");
        await onSend(content);
        textareaRef.current?.focus();
    }

    /** Handles keyboard shortcuts — Enter to send, Shift+Enter for a new line. */
    function handleKeyDown(event: React.KeyboardEvent<HTMLTextAreaElement>) {
        if (event.key === "Enter" && !event.shiftKey) {
            event.preventDefault();
            if (event.nativeEvent.isComposing || event.keyCode === 229) {
                return;
            }
            void handleSubmit();
        }
    }

    const canSend = value.trim().length > 0 && !isSending;

    return (
        <form
            onSubmit={(event) => void handleSubmit(event)}
            className={cn(
                "w-full px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-4 md:px-6 md:pb-4",
                className
            )}
        >
            <InputGroup className="h-auto min-h-13 rounded-3xl border-border/80 bg-background shadow-sm md:min-h-14 dark:bg-input/40">
                <InputGroupTextarea
                    ref={textareaRef}
                    value={value}
                    onChange={(event) => setValue(event.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder={placeholder}
                    aria-label="Message A-GPT"
                    disabled={isSending}
                    rows={1}
                    className="max-h-40 min-h-11 py-3 pl-4 text-base leading-relaxed sm:max-h-48 md:min-h-12 md:py-3.5 md:text-[15px]"
                />
                <InputGroupAddon align="inline-end" className="self-end pr-1.5 pb-1.5 md:pr-2 md:pb-2">
                    <InputGroupButton
                        type="submit"
                        size="icon-sm"
                        variant="default"
                        disabled={!canSend}
                        className="size-10 rounded-full md:size-9"
                        aria-label="Send message"
                    >
                        {isSending ? <Spinner /> : <ArrowUpIcon />}
                    </InputGroupButton>
                </InputGroupAddon>
            </InputGroup>
            <p className="mt-1.5 text-center text-[11px] text-muted-foreground sm:mt-2 sm:text-xs">
                A-GPT can make mistakes. Check important info.
            </p>
        </form>
    );
}