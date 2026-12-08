import { useState } from "react";
import type { Message } from "@/types/chat";
import { chatService } from "@/services/chat.service";

export function useChat() {
    const [messages, setMessages] = useState<Message[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    async function sendMessage(content: string, disease: string) {
        const question = content.trim();
        if (!question || isLoading) return;
        if (!disease || isLoading) return;

        const userMsg: Message = {
            id: crypto.randomUUID(),
            role: "user",
            content: question,
            createdAt: new Date().toDateString(),
        };

        setMessages((prev) => [...prev, userMsg])
        setIsLoading(true)
        setError(null);


        try {
            const data = await chatService.ask(question, disease);
            const botMsg: Message = {
                id: crypto.randomUUID(),
                role: "assistant",
                content: data.answer,
                createdAt: new Date().toDateString(),
            };
            setMessages((prev) => [...prev, botMsg])

        }
        catch (error) {
            setError(error instanceof Error ? error.message : "Failed to get answer from AI assistant")
            const botMsg: Message = {
                id: crypto.randomUUID(),
                role: "assistant",
                content: "Sorry, I'm having trouble connecting to the AI assistant right now. Please try again later.",
                createdAt: new Date().toDateString(),
            };
            setMessages((prev) => [...prev, botMsg])
        }
        finally {
            setIsLoading(false)
        }


    }

    async function clearChat() {
        setMessages([]);
    }

    return { messages, isLoading, error, sendMessage, clearChat }

}

