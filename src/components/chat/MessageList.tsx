
import type { Message } from "@/types/chat";

import MessageBubble from "@/components/chat/MessageBubble";
import { useEffect, useRef } from "react";
import TypingIndicator from "./TypingIndicator";

interface MessageListProps {
    messages: Message[];
    isLoading: boolean;
}

export default function MessageList({ messages, isLoading }: MessageListProps) {
    const bottomRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [messages, isLoading]);

    if (messages.length === 0 && !isLoading) {
        return (
            <div className="flex flex-1 items-center justify-center text-muted-foreground">
                Ask anything about Disease 👋
            </div>
        );
    }

    return (
        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4">
            {messages.map((m) => (
                <MessageBubble key={m.id} message={m} />
            ))}
            {isLoading && <TypingIndicator />}
            <div ref={bottomRef} />
        </div>
    );

}