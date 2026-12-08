interface SuggestedChipsProps {
    suggestions: string[];
    onSelect: (suggestion: string) => void;
}

export default function SuggestedChips({ suggestions, onSelect }: SuggestedChipsProps) {
    return (
        <div className="flex flex-wrap gap-2">
            {suggestions.map((suggestion) => (
                <button
                    key={suggestion}
                    onClick={() => onSelect(suggestion)}
                    className="rounded-xl bg-blue-500 px-2 font-medium text-white hover:bg-blue-600"
                >
                    {suggestion}
                </button>
            ))}
        </div>
    )
}