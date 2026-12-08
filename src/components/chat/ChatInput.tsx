"use client"

import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { SendHorizontal } from "lucide-react";

interface ChatInputProps {
    onSend: (text: string) => void;
    onClearChat: () => void;
    disabled?: boolean
}

export default function ChatInputField({ onSend, onClearChat, disabled = false }: ChatInputProps) {
    const [text, setText] = useState("");

    function submit() {
        if (!text.trim()) return;
        onSend(text);
        setText("");

    }

    function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
        if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            submit();
        }
    }

    function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault();
        submit();
    }


    return (
        <form onSubmit={handleSubmit}>
            <div className="flex items-stretch gap-2 p-6">
                <Textarea
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder="Type your question…"
                    rows={1}
                    className="flex-1 resize-none rounded-xl border px-4 py-2 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />

                <Button type="submit" size="icon" disabled={disabled || !text.trim()} aria-label="Send">
                    <SendHorizontal className="h-4 w-4" />
                </Button>
                <button
                    type="button"
                    onClick={onClearChat}
                    disabled={false}
                    className="rounded-xl bg-red-500 px-2 font-medium text-white hover:bg-red-600 disabled:opacity-40"
                >
                    New Chat
                </button>
            </div>
        </form>

    );
}