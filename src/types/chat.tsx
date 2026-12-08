export type Role = "user" | "assistant"

export interface Message {
    id: string,
    role: Role,
    content: string,
    createdAt: string
}

export interface ChatRequest {
    question: string;
    disease: string
}

export interface ChatResponse {
    answer: string;
}

export interface Disease {
    id: number;
    name: string;
    code: string;
}