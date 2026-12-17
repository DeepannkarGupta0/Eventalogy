import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

export function Navbar() {
  return (
    <header className="sticky top-0 z-40 border-b border-hairline bg-midnight/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
        <Link
          href="/"
          className="flex items-center gap-2.5 text-sm font-semibold tracking-tight text-text-primary transition-opacity duration-150 ease-editorial hover:opacity-90"
        >
          <span
            aria-hidden="true"
            className="inline-block h-2 w-2 rounded-full bg-gold"
          />
          <span>Eventology</span>
        </Link>

        <nav
          aria-label="Primary navigation"
          className="hidden items-center gap-8 text-sm text-text-secondary md:flex"
        >
          <a
            href="#studio"
            className="transition-colors duration-150 ease-editorial hover:text-text-primary"
          >
            Studio
          </a>
          <a
            href="#connectors"
            className="transition-colors duration-150 ease-editorial hover:text-text-primary"
          >
            Connectors
          </a>
          <a
            href="#skills"
            className="transition-colors duration-150 ease-editorial hover:text-text-primary"
          >
            Skills
          </a>
          <a
            href="#releases"
            className="transition-colors duration-150 ease-editorial hover:text-text-primary"
          >
            Releases
          </a>
        </nav>

        <div className="flex items-center gap-2.5">
          <a
            href="#connectors"
            className="hidden rounded-md border border-hairline bg-surface-2 px-3 py-1.5 text-xs font-medium text-text-primary transition-colors duration-150 ease-editorial hover:border-hairline-strong sm:inline-flex md:hidden"
          >
            Connectors
          </a>
          <a
            href="#releases"
            className="rounded-md border border-hairline bg-surface-2 px-3 py-1.5 text-xs font-medium text-text-primary transition-colors duration-150 ease-editorial hover:border-hairline-strong md:hidden"
          >
            Releases
          </a>
          <a
            href="https://eventology-website.vercel.app/studio"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-md bg-gold px-3.5 py-2 text-xs font-semibold text-midnight transition-colors duration-150 ease-editorial hover:bg-champagne"
          >
            <span>Open Studio</span>
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </div>
      </div>
    </header>
  );
}
