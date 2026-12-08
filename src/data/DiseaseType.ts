import { Bug, type LucideIcon } from "lucide-react";

export interface Disease {
    name: string,
    enum: string,
    icon: LucideIcon,
    color: string;
    questions: string[];
}

export const Diseases: Disease[] = [
    {
        name: "Dengue Fever",
        enum: "dengue",
        icon: Bug,
        color: "#ff8a50",
        questions: ["What are the early symptoms?", "When should I go to hospital?", "How do I stop mosquitoes breeding at home?"],

    },
    {
        name: "Diabetes",
        enum: "diabetes",
        icon: Bug,
        color: "#5cff50ff",
        questions: ["What are the early symptoms?", "When should I go to hospital?", "How do I stop mosquitoes breeding at home?"],
    }
]