import MessageList from "@/components/chat/MessageList";
import ChatInput from "@/components/chat/ChatInput";
import type { Message } from "@/types/chat";
import ChatWindow from "@/components/chat/ChatWindow";


const dummyMessages: Message[] = [
    { id: "1", role: "user", content: "What are the early symptoms of dengue?", createdAt: "12-10-2026" },
    {
        id: "2",
        role: "assistant",
        content:
            "Early symptoms usually include sudden high fever, severe headache, pain behind the eyes, muscle and joint pain, and sometimes a rash.",
        createdAt: "12-10-2026"
    },
    { id: "3", role: "user", content: "When should I go to the hospital?", createdAt: "12-10-2026" },
];



export default function ChatPage() {
    return (
        <main className="flex min-h-0 flex-1 flex-col">
            <ChatWindow />
        </main>
    );
}