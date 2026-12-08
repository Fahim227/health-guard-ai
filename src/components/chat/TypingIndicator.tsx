export default function TypingIndicator() {
    return (
        <div className="flex justify-start">
            <div className="flex gap-1 rounded-2xl rounded-bl-sm bg-muted px-4 py-3">
                {[0, 150, 300].map((delay) => (
                    <span
                        key={delay}
                        className="h-2 w-2 animate-bounce rounded-full bg-muted-foreground"
                        style={{ animationDelay: `${delay}ms` }}
                    />
                ))}
            </div>
        </div>
    );
}
