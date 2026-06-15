import { Library } from "@/components/Library";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Music2 } from "lucide-react";

export default function HomePage() {
  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 lg:px-8">
      <header className="mb-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand text-black">
            <Music2 size={20} />
          </span>
          <div>
            <h1 className="text-xl font-bold tracking-tight">Sonata</h1>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              Your local music library
            </p>
          </div>
        </div>
        <ThemeToggle />
      </header>

      <Library />
    </main>
  );
}
