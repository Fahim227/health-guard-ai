import Link from "next/link";

export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 p-8 text-center">
      <h1 className="text-4xl font-bold">🦟 Health Guard AI</h1>
      <p className="max-w-md text-muted-foreground">
        Ask questions about dengue: symptoms, prevention, and when to seek care.
      </p>
      <Link
        href="/chat"
        className="rounded-lg bg-emerald-600 px-6 py-3 font-medium text-white hover:bg-emerald-700"
      >
        Start chatting →
      </Link>
    </main>
  );
}