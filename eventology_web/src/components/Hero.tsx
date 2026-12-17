import { ArrowUpRight, Smartphone, Terminal } from "lucide-react";

export function Hero() {
  return (
    <section className="border-b border-hairline">
      <div className="mx-auto max-w-6xl px-6 py-20 sm:py-28">
        <div className="max-w-3xl">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-hairline bg-surface-2 px-3 py-1 text-xs font-medium text-text-secondary">
            <span
              aria-hidden="true"
              className="h-1.5 w-1.5 rounded-full bg-gold"
            />
            <span>MCP-Native Corporate Event Production</span>
          </div>

          <h1 className="text-4xl font-semibold tracking-tight text-text-primary sm:text-5xl sm:leading-[1.1]">
            Corporate event production, engineered in minutes.
          </h1>

          <p className="mt-5 max-w-2xl text-base leading-relaxed text-text-secondary sm:text-lg">
            Search verified venues and production crews, validate NBC 2016
            spatial egress, and issue milestone-backed quotes directly from
            Studio or your AI workspace.
          </p>

          <div className="mt-9 flex flex-wrap items-center gap-3.5">
            <a
              href="https://eventology-website.vercel.app/studio"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-md bg-gold px-5 py-2.5 text-sm font-semibold text-midnight transition-colors duration-150 ease-editorial hover:bg-champagne"
            >
              <span>Open Studio</span>
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </a>

            <a
              href="#connectors"
              className="inline-flex items-center gap-2 rounded-md border border-hairline bg-surface-2 px-5 py-2.5 text-sm font-medium text-text-primary transition-colors duration-150 ease-editorial hover:border-hairline-strong hover:bg-surface"
            >
              <Terminal className="h-4 w-4 text-text-secondary" aria-hidden="true" />
              <span>Connect AI</span>
            </a>

            <a
              href="https://github.com/DeepannkarGupta0/Eventalogy/releases/latest/download/eventology-release.apk"
              download="eventology-release.apk"
              className="inline-flex items-center gap-2 rounded-md border border-hairline bg-surface px-4 py-2.5 text-sm font-medium text-text-secondary transition-colors duration-150 ease-editorial hover:border-hairline-strong hover:text-text-primary"
            >
              <Smartphone className="h-4 w-4" aria-hidden="true" />
              <span>Android APK (61.3 MB)</span>
            </a>
          </div>

          <div className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-text-secondary">
            <span>Remote MCP: https://eventology-backend-kffn.onrender.com/mcp</span>
            <span aria-hidden="true" className="text-white/20">
              •
            </span>
            <span>Local stdio: eventology-mcp-1.0.0.tgz</span>
            <span aria-hidden="true" className="text-white/20">
              •
            </span>
            <span>WhatsApp &amp; Instagram brief handoff</span>
          </div>
        </div>
      </div>
    </section>
  );
}
