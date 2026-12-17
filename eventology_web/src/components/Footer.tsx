import { ArrowUpRight } from "lucide-react";

export function Footer() {
  return (
    <footer className="bg-midnight">
      <div className="mx-auto flex max-w-6xl flex-col justify-between gap-6 px-6 py-10 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3 text-xs text-text-secondary">
          <span className="flex items-center gap-2 font-semibold text-text-primary">
            <span
              aria-hidden="true"
              className="inline-block h-1.5 w-1.5 rounded-full bg-gold"
            />
            Eventology
          </span>
          <span aria-hidden="true" className="text-white/20">
            •
          </span>
          <span>Corporate Event Production &amp; MCP Studio</span>
        </div>

        <div className="flex flex-wrap items-center gap-6 text-xs text-text-secondary">
          <a
            href="https://eventology-website.vercel.app/studio"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 transition-colors duration-150 ease-editorial hover:text-text-primary"
          >
            <span>Studio</span>
            <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
          </a>
          <a
            href="https://eventology-backend-kffn.onrender.com/mcp"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 font-mono transition-colors duration-150 ease-editorial hover:text-text-primary"
          >
            <span>eventology-backend-kffn.onrender.com/mcp</span>
            <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
          </a>
          <a
            href="#skills"
            className="transition-colors duration-150 ease-editorial hover:text-text-primary"
          >
            Skill Guide
          </a>
          <a
            href="#releases"
            className="transition-colors duration-150 ease-editorial hover:text-text-primary"
          >
            Releases
          </a>
        </div>
      </div>
    </footer>
  );
}
