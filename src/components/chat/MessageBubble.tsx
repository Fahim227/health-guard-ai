import { motion } from "motion/react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Bot } from "lucide-react";
import type { Message } from "@/types/chat";

interface MessageBubbleProps {
    message: Message
}

export default function MessageBubble({ message }: MessageBubbleProps) {
    const isUser = message.role === "user"
    return (
        <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25 }}
            className={`flex gap-2 ${isUser ? "justify-end" : "justify-start"}`}

        >
            <div
                className={`max-w-[75%] rounded-2xl px-4 py-2 whitespace-pre-wrap ${isUser
                    ? "bg-emerald-600 text-white rounded-br-sm"
                    : "bg-muted text-foreground rounded-bl-sm"
                    }`}
            >
                <div>{message.content}</div>
                <div className={`mt-2 text-[11px] text-right ${isUser ? "text-emerald-100" : "text-muted-foreground"
                    }`}>
                    {message.createdAt}
                </div>
            </div>

        </motion.div>
    );
}