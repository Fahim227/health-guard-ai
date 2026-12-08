"use client";

import { useState } from "react";
import { ChevronRight, Search, Stethoscope } from "lucide-react";
import { Diseases } from "@/data/DiseaseType";

interface DiseaseSidebarProps {
    selectedEnum: string;
    onSelect: (id: string) => void;
}

export default function DiseaseSidebarView({ selectedEnum, onSelect }: DiseaseSidebarProps) {
    const [query, setQuery] = useState("");

    // Filtered list, calculated on every render
    const q = query.trim().toLowerCase();
    const filtered = Diseases.filter((d) => d.name.toLowerCase().includes(q));

    return (
        <aside className="hidden w-100 shrink-0 flex-col gap-5 overflow-y-auto border-r bg-background p-4 md:flex">
            {/* Brand */}
            <div className="flex items-center gap-3 px-1">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500 text-white">
                    <Stethoscope className="h-5 w-5" />
                </div>
                <div>
                    <p className="text-lg font-semibold leading-tight">Disease Q&amp;A</p>
                    <p className="text-xs text-muted-foreground">Answers from trusted sources</p>
                </div>
            </div>

            {/* Search */}
            <div className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <input
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search diseases"
                    aria-label="Search diseases"
                    className="h-11 w-full rounded-xl bg-muted pl-9 pr-3 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
            </div>

            {/* List */}
            <nav aria-label="Diseases" className="flex flex-col gap-1">
                {filtered.map((d) => {
                    const isSelected = d.enum === selectedEnum;
                    const Icon = d.icon;
                    return (
                        <button
                            key={d.enum}
                            type="button"
                            onClick={() => onSelect(d.enum)}
                            aria-current={isSelected ? "page" : undefined}
                            className={`flex w-full items-center gap-3 rounded-xl p-2 text-left transition ${isSelected
                                ? "bg-emerald-50 ring-1 ring-emerald-500 dark:bg-emerald-950"
                                : "hover:bg-muted"
                                }`}
                        >
                            <span
                                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full"
                                style={{ backgroundColor: d.color + "26", color: d.color }}
                            >
                                <Icon className="h-4 w-4" />
                            </span>
                            <span className="min-w-0 flex-1">
                                <span className="block text-sm font-semibold">{d.name}</span>

                            </span>
                            {isSelected && <ChevronRight className="h-4 w-4 text-emerald-600" />}
                        </button>
                    );
                })}

                {filtered.length === 0 && (
                    <p className="px-2 text-sm text-muted-foreground">No disease matches that search.</p>
                )}
            </nav>
        </aside>
    );
}