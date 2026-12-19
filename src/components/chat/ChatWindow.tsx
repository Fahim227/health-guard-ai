"use client"

import { useChat } from "@/hooks/useChat";
import MessageList from "@/components/chat/MessageList";
import ChatInput from "./ChatInput";
import SuggestedChips from "./SuggestedChips";
import DiseaseSidebarView from "@/components/disease/DiseaseSidebar";
import { useState } from "react";

export default function ChatWindow() {
    const [selectedDiseaseEnum, setSelectedDiseaseEnum] = useState<string | null>(null);
    const { messages, isLoading, sendMessage, clearChat } = useChat();

    return (
        <div className="mx-auto flex h-full min-h-0 w-[80vw]">

            <DiseaseSidebarView selectedEnum={selectedDiseaseEnum ?? ""} onSelect={setSelectedDiseaseEnum} />

            <div className="flex min-h-0 min-w-0 flex-1 flex-col">
                <MessageList messages={messages} isLoading={isLoading} />
                <div>
                    {/* <SuggestedChips suggestions={['Common Cold', 'Flu', 'Fever']} onSelect={(s) => { sendMessage(s, selectedDiseaseEnum ?? "") }} /> */}
                    <ChatInput onSend={(message) => sendMessage(message, selectedDiseaseEnum ?? "")} onClearChat={clearChat} disabled={isLoading} />
                </div>
            </div>
        </div>
    )
}