import IngestForm from "@/components/ingest/IngestForm";

export default function IngestPage() {
    return (
        <main className="flex min-h-0 flex-1 flex-col overflow-y-auto">
            <section className="mx-auto w-full max-w-2xl px-4 py-12 sm:px-6 lg:px-8">
                <h1 className="text-2xl font-bold tracking-tight">Ingest documents</h1>
                <p className="mt-2 text-muted-foreground">
                    Upload PDF files to add them to a disease&apos;s knowledge base.
                </p>
                <div className="mt-8">
                    <IngestForm />
                </div>
            </section>
        </main>
    );
}
