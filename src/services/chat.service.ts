import { ChatRequest, ChatResponse } from "@/types/chat";
import { apiClient } from "./api-client";

export const chatService = {
    ask(question: string, disease: string) {
        return apiClient.post<ChatResponse>("/ask", { question, disease } as ChatRequest)
    }
}