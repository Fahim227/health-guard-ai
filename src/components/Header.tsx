import Link from "next/link";
import ThemeToggle from "./ThemeToggle";

export default function Header() {
    return (
        <header className="flex h-16 shrink-0 items-center justify-between border-b px-6">
            <Link href="/" className="text-lg font-semibold">
                HealthGuard AI
            </Link>
            <nav className="flex gap-4 text-sm">
                <Link href="/" className="hover:underline">Home</Link>
                <Link href="/chat" className="hover:underline">Chat</Link>
                <Link href="/ingest" className="hover:underline">Ingest</Link>
                <Link href="/about" className="hover:underline">About</Link>
                <ThemeToggle />
            </nav>
        </header>
    );
}