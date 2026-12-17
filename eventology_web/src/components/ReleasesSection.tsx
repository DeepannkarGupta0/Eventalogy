import {
  ArrowUpRight,
  Download,
  FileText,
  Package,
  Radio,
  Settings2,
  Smartphone,
  Terminal,
} from "lucide-react";

const RELEASE_BASE_URL =
  "https://github.com/DeepannkarGupta0/Eventalogy/releases/download/v1.1.0";

export const RELEASE_ASSETS = {
  releaseTagUrl:
    "https://github.com/DeepannkarGupta0/Eventalogy/releases/tag/v1.1.0",
  agenticBundle: {
    filename: "eventology-agentic-bundle.zip",
    url: `${RELEASE_BASE_URL}/eventology-agentic-bundle.zip`,
    size: "8.0 KB",
  },
  stdioPackage: {
    filename: "eventology-mcp-1.0.0.tgz",
    url: `${RELEASE_BASE_URL}/eventology-mcp-1.0.0.tgz`,
    size: "3.1 KB",
  },
  skillMarkdown: {
    filename: "eventology-planner-SKILL.md",
    url: `${RELEASE_BASE_URL}/eventology-planner-SKILL.md`,
    localUrl: "/skills/eventology-planner/SKILL.md",
    size: "3.8 KB",
  },
  skillZip: {
    filename: "eventology-planner-skill.zip",
    url: `${RELEASE_BASE_URL}/eventology-planner-skill.zip`,
    size: "4.8 KB",
  },
  configsZip: {
    filename: "eventology-mcp-configs.zip",
    url: `${RELEASE_BASE_URL}/eventology-mcp-configs.zip`,
    size: "2.0 KB",
  },
  androidApk: {
    filename: "eventology-release.apk",
    url: `${RELEASE_BASE_URL}/eventology-release.apk`,
    size: "61.3 MB",
  },
} as const;

export function ReleasesSection() {
  return (
    <section id="releases" className="border-b border-hairline">
      <div className="mx-auto max-w-6xl px-6 py-16 sm:py-20">
        <div className="mb-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.14em] text-text-secondary">
              Releases &amp; Distributions
            </p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight text-text-primary sm:text-3xl">
              Download verified bundles, packages, and clients.
            </h2>
          </div>

          <a
            href={RELEASE_ASSETS.releaseTagUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 self-start rounded-md border border-hairline bg-surface px-3.5 py-2 text-xs font-medium text-text-primary transition-colors duration-150 ease-editorial hover:border-hairline-strong sm:self-auto"
          >
            <span
              aria-hidden="true"
              className="h-1.5 w-1.5 rounded-full bg-gold"
            />
            <span>GitHub Release v1.1.0</span>
            <ArrowUpRight
              className="h-3.5 w-3.5 text-text-secondary"
              aria-hidden="true"
            />
          </a>
        </div>

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {/* 1. Complete Agentic Suite Bundle */}
          <article className="flex flex-col justify-between rounded-lg border border-hairline bg-surface p-6 transition-colors duration-150 ease-editorial hover:border-hairline-strong">
            <div>
              <div className="mb-4 flex items-center justify-between">
                <span className="inline-flex items-center gap-2 text-xs font-medium uppercase tracking-[0.08em] text-text-secondary">
                  <Package className="h-3.5 w-3.5 text-gold" aria-hidden="true" />
                  All-In-One Bundle
                </span>
                <span className="rounded-full border border-hairline bg-surface-2 px-2.5 py-0.5 font-mono text-[11px] text-text-secondary">
                  .zip
                </span>
              </div>
              <h3 className="text-base font-semibold tracking-tight text-text-primary">
                Complete Agentic Suite Bundle
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-text-secondary">
                Full offline distribution containing the{" "}
                <code className="font-mono text-xs text-text-primary">
                  @eventology/mcp
                </code>{" "}
                tarball,{" "}
                <code className="font-mono text-xs text-text-primary">
                  SKILL.md
                </code>
                , all 7 client configs, and setup guide.
              </p>
            </div>

            <div className="mt-6 border-t border-hairline pt-4">
              <div className="mb-3 flex items-center justify-between font-mono text-[11px] text-text-secondary">
                <span className="truncate">{RELEASE_ASSETS.agenticBundle.filename}</span>
                <span className="shrink-0 pl-2">{RELEASE_ASSETS.agenticBundle.size}</span>
              </div>
              <a
                href={RELEASE_ASSETS.agenticBundle.url}
                download={RELEASE_ASSETS.agenticBundle.filename}
                className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-gold px-3.5 py-2 text-xs font-semibold text-midnight transition-colors duration-150 ease-editorial hover:bg-champagne"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Download Bundle (.zip)</span>
              </a>
            </div>
          </article>

          {/* 2. @eventology/mcp Stdio Package */}
          <article className="flex flex-col justify-between rounded-lg border border-hairline bg-surface p-6 transition-colors duration-150 ease-editorial hover:border-hairline-strong">
            <div>
              <div className="mb-4 flex items-center justify-between">
                <span className="inline-flex items-center gap-2 text-xs font-medium uppercase tracking-[0.08em] text-text-secondary">
                  <Terminal className="h-3.5 w-3.5 text-text-secondary" aria-hidden="true" />
                  Stdio Bridge
                </span>
                <span className="rounded-full border border-hairline bg-surface-2 px-2.5 py-0.5 font-mono text-[11px] text-text-secondary">
                  .tgz
                </span>
              </div>
              <h3 className="text-base font-semibold tracking-tight text-text-primary">
                @eventology/mcp Stdio Package
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-text-secondary">
                Local stdio MCP bridge for Antigravity, Claude Desktop, Gemini
                CLI, and Cursor. Run directly via{" "}
                <code className="font-mono text-xs text-text-primary">
                  npx -y --package=... eventology-mcp
                </code>
                .
              </p>
            </div>

            <div className="mt-6 border-t border-hairline pt-4">
              <div className="mb-3 flex items-center justify-between font-mono text-[11px] text-text-secondary">
                <span className="truncate">{RELEASE_ASSETS.stdioPackage.filename}</span>
                <span className="shrink-0 pl-2">{RELEASE_ASSETS.stdioPackage.size}</span>
              </div>
              <a
                href={RELEASE_ASSETS.stdioPackage.url}
                download={RELEASE_ASSETS.stdioPackage.filename}
                className="inline-flex w-full items-center justify-center gap-2 rounded-md border border-hairline bg-surface-2 px-3.5 py-2 text-xs font-medium text-text-primary transition-colors duration-150 ease-editorial hover:border-hairline-strong"
              >
                <Download className="h-3.5 w-3.5 text-text-secondary" aria-hidden="true" />
                <span>Download Package (.tgz)</span>
              </a>
            </div>
          </article>

          {/* 3. eventology-planner Skill */}
          <article className="flex flex-col justify-between rounded-lg border border-hairline bg-surface p-6 transition-colors duration-150 ease-editorial hover:border-hairline-strong">
            <div>
              <div className="mb-4 flex items-center justify-between">
                <span className="inline-flex items-center gap-2 text-xs font-medium uppercase tracking-[0.08em] text-text-secondary">
                  <FileText className="h-3.5 w-3.5 text-text-secondary" aria-hidden="true" />
                  Portable Skill
                </span>
                <span className="rounded-full border border-hairline bg-surface-2 px-2.5 py-0.5 font-mono text-[11px] text-text-secondary">
                  SKILL.md + .zip
                </span>
              </div>
              <h3 className="text-base font-semibold tracking-tight text-text-primary">
                eventology-planner Skill
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-text-secondary">
                Deterministic corporate planning instructions covering venue
                discovery, NBC 2016 egress verification, Draw.io floorplans, and
                human-approved checkout.
              </p>
            </div>

            <div className="mt-6 border-t border-hairline pt-4">
              <div className="mb-3 flex items-center justify-between font-mono text-[11px] text-text-secondary">
                <span className="truncate">{RELEASE_ASSETS.skillZip.filename}</span>
                <span className="shrink-0 pl-2">{RELEASE_ASSETS.skillZip.size}</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <a
                  href={RELEASE_ASSETS.skillMarkdown.url}
                  download={RELEASE_ASSETS.skillMarkdown.filename}
                  className="inline-flex items-center justify-center gap-1.5 rounded-md border border-hairline bg-surface-2 px-3 py-2 text-xs font-medium text-text-primary transition-colors duration-150 ease-editorial hover:border-hairline-strong"
                >
                  <FileText className="h-3.5 w-3.5 text-text-secondary" aria-hidden="true" />
                  <span>SKILL.md</span>
                </a>
                <a
                  href={RELEASE_ASSETS.skillZip.url}
                  download={RELEASE_ASSETS.skillZip.filename}
                  className="inline-flex items-center justify-center gap-1.5 rounded-md border border-hairline bg-surface-2 px-3 py-2 text-xs font-medium text-text-primary transition-colors duration-150 ease-editorial hover:border-hairline-strong"
                >
                  <Download className="h-3.5 w-3.5 text-text-secondary" aria-hidden="true" />
                  <span>Skill (.zip)</span>
                </a>
              </div>
            </div>
          </article>

          {/* 4. All 7 AI Client Config Presets */}
          <article className="flex flex-col justify-between rounded-lg border border-hairline bg-surface p-6 transition-colors duration-150 ease-editorial hover:border-hairline-strong">
            <div>
              <div className="mb-4 flex items-center justify-between">
                <span className="inline-flex items-center gap-2 text-xs font-medium uppercase tracking-[0.08em] text-text-secondary">
                  <Settings2 className="h-3.5 w-3.5 text-text-secondary" aria-hidden="true" />
                  7 Client Presets
                </span>
                <span className="rounded-full border border-hairline bg-surface-2 px-2.5 py-0.5 font-mono text-[11px] text-text-secondary">
                  .zip
                </span>
              </div>
              <h3 className="text-base font-semibold tracking-tight text-text-primary">
                All 7 AI Client Config Presets
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-text-secondary">
                Ready-to-drop JSON configs for Antigravity, Gemini CLI, Claude
                Desktop, Cursor, OpenCode, Kimi, and MiniMax.
              </p>
            </div>

            <div className="mt-6 border-t border-hairline pt-4">
              <div className="mb-3 flex items-center justify-between font-mono text-[11px] text-text-secondary">
                <span className="truncate">{RELEASE_ASSETS.configsZip.filename}</span>
                <span className="shrink-0 pl-2">{RELEASE_ASSETS.configsZip.size}</span>
              </div>
              <a
                href={RELEASE_ASSETS.configsZip.url}
                download={RELEASE_ASSETS.configsZip.filename}
                className="inline-flex w-full items-center justify-center gap-2 rounded-md border border-hairline bg-surface-2 px-3.5 py-2 text-xs font-medium text-text-primary transition-colors duration-150 ease-editorial hover:border-hairline-strong"
              >
                <Download className="h-3.5 w-3.5 text-text-secondary" aria-hidden="true" />
                <span>Download Configs (.zip)</span>
              </a>
            </div>
          </article>

          {/* 5. Remote Streamable HTTP /mcp & /.well-known/mcp.json */}
          <article className="flex flex-col justify-between rounded-lg border border-hairline bg-surface p-6 transition-colors duration-150 ease-editorial hover:border-hairline-strong">
            <div>
              <div className="mb-4 flex items-center justify-between">
                <span className="inline-flex items-center gap-2 text-xs font-medium uppercase tracking-[0.08em] text-text-secondary">
                  <Radio className="h-3.5 w-3.5 text-gold" aria-hidden="true" />
                  Live Endpoint
                </span>
                <span className="rounded-full border border-hairline bg-surface-2 px-2.5 py-0.5 font-mono text-[11px] text-text-secondary">
                  21 tools
                </span>
              </div>
              <h3 className="text-base font-semibold tracking-tight text-text-primary">
                Remote Streamable HTTP MCP
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-text-secondary">
                Zero-install hosted endpoint at{" "}
                <code className="font-mono text-xs text-text-primary">/mcp</code>{" "}
                with full discovery manifest at{" "}
                <code className="font-mono text-xs text-text-primary">
                  /.well-known/mcp.json
                </code>
                .
              </p>
            </div>

            <div className="mt-6 border-t border-hairline pt-4">
              <div className="mb-3 truncate font-mono text-[11px] text-text-secondary">
                eventology-backend-kffn.onrender.com/mcp
              </div>
              <div className="grid grid-cols-2 gap-2">
                <a
                  href="https://eventology-backend-kffn.onrender.com/.well-known/mcp.json"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 rounded-md border border-hairline bg-surface-2 px-3 py-2 text-xs font-medium text-text-primary transition-colors duration-150 ease-editorial hover:border-hairline-strong"
                >
                  <span>mcp.json</span>
                  <ArrowUpRight className="h-3.5 w-3.5 text-text-secondary" aria-hidden="true" />
                </a>
                <a
                  href="https://eventology-backend-kffn.onrender.com/mcp"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 rounded-md border border-hairline bg-surface-2 px-3 py-2 text-xs font-medium text-text-primary transition-colors duration-150 ease-editorial hover:border-hairline-strong"
                >
                  <span>/mcp</span>
                  <ArrowUpRight className="h-3.5 w-3.5 text-text-secondary" aria-hidden="true" />
                </a>
              </div>
            </div>
          </article>

          {/* 6. Android APK v1.1.0 & Web Studio */}
          <article className="flex flex-col justify-between rounded-lg border border-hairline bg-surface p-6 transition-colors duration-150 ease-editorial hover:border-hairline-strong">
            <div>
              <div className="mb-4 flex items-center justify-between">
                <span className="inline-flex items-center gap-2 text-xs font-medium uppercase tracking-[0.08em] text-text-secondary">
                  <Smartphone className="h-3.5 w-3.5 text-text-secondary" aria-hidden="true" />
                  Client Apps
                </span>
                <span className="rounded-full border border-hairline bg-surface-2 px-2.5 py-0.5 font-mono text-[11px] text-text-secondary">
                  v1.1.0
                </span>
              </div>
              <h3 className="text-base font-semibold tracking-tight text-text-primary">
                Android APK &amp; Web Studio
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-text-secondary">
                Install the native Eventology Android release (61.3 MB) or open
                Web Studio at{" "}
                <code className="font-mono text-xs text-text-primary">
                  /studio
                </code>{" "}
                for floorplans and escrow checkout.
              </p>
            </div>

            <div className="mt-6 border-t border-hairline pt-4">
              <div className="mb-3 flex items-center justify-between font-mono text-[11px] text-text-secondary">
                <span className="truncate">{RELEASE_ASSETS.androidApk.filename}</span>
                <span className="shrink-0 pl-2">{RELEASE_ASSETS.androidApk.size}</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <a
                  href={RELEASE_ASSETS.androidApk.url}
                  download={RELEASE_ASSETS.androidApk.filename}
                  className="inline-flex items-center justify-center gap-1.5 rounded-md border border-hairline bg-surface-2 px-3 py-2 text-xs font-medium text-text-primary transition-colors duration-150 ease-editorial hover:border-hairline-strong"
                >
                  <Download className="h-3.5 w-3.5 text-text-secondary" aria-hidden="true" />
                  <span>APK</span>
                </a>
                <a
                  href="https://eventology-website.vercel.app/studio"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 rounded-md border border-hairline bg-surface-2 px-3 py-2 text-xs font-medium text-text-primary transition-colors duration-150 ease-editorial hover:border-hairline-strong"
                >
                  <span>Studio</span>
                  <ArrowUpRight className="h-3.5 w-3.5 text-text-secondary" aria-hidden="true" />
                </a>
              </div>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}
