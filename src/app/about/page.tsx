
export default function AboutPage() {
    return (
        <section className="flex-1 px-4 py-12 sm:px-6 lg:px-8 max-w-2xl mx-auto">
            <div className="grid gap-8">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight">About HealthGuard AI</h1>
                    <p className="mt-2 text-muted-foreground">
                        AI-powered assistant for answering questions about diseases, prevention, and treatment options.
                    </p>
                </div>
                <div className="prose">
                    <h2>How it works</h2>
                    <p>
                        HealthGuard AI uses an agentic approach to provide accurate and helpful information about health-related topics.
                        It leverages Retrieval Augmented Generation (RAG) to access and process relevant medical knowledge before generating responses.
                    </p>
                </div>
            </div>
        </section>
    );
}