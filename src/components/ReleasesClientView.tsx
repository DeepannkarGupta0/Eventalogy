"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Download,
  Copy,
  Check,
  ExternalLink,
  Terminal,
  FileCode2,
  Cpu,
  Smartphone,
  Laptop,
  Package,
  ShieldCheck,
  KeyRound,
  ArrowRight,
  BookOpen,
} from "lucide-react";
import {
  RELEASE_ASSETS,
  CLIENT_CONFIG_PRESETS,
  MCP_ENDPOINTS,
  MCP_TOOL_GROUPS,
  GITHUB_RELEASE_PAGE,
  type ReleaseAsset,
} from "@/data/releases";

function CopyButton({
  value,
  label = "Copy",
  variant = "dark",
}: {
  value: string;
  label?: string;
  variant?: "dark" | "light";
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback ignored if clipboard permissions are restricted
    }
  };

  const baseClass =
    variant === "dark"
      ? "border-white/15 bg-white/10 text-slate-100 hover:bg-white/15"
      : "border-[#E8E2D5] bg-[#FAF8F5] text-[#18181B] hover:border-[#D4AF37]";

  return (
    <button
      type="button"
      onClick={handleCopy}
      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition-colors shrink-0 ${baseClass}`}
    >
      {copied ? (
        <>
          <Check className="h-3.5 w-3.5 text-emerald-500" />
          <span>Copied</span>
        </>
      ) : (
        <>
          <Copy className="h-3.5 w-3.5" />
          <span>{label}</span>
        </>
      )}
    </button>
  );
}

function getAssetIcon(id: string) {
  switch (id) {
    case "agentic-bundle":
      return <Package className="h-5 w-5" />;
    case "mcp-stdio-tgz":
      return <Terminal className="h-5 w-5" />;
    case "planner-skill":
      return <BookOpen className="h-5 w-5" />;
    case "client-configs":
      return <FileCode2 className="h-5 w-5" />;
    case "android-apk":
      return <Smartphone className="h-5 w-5" />;
    default:
      return <Laptop className="h-5 w-5" />;
  }
}

export default function ReleasesClientView({
  assets = RELEASE_ASSETS,
  presets = CLIENT_CONFIG_PRESETS,
}: {
  assets?: ReleaseAsset[];
  presets?: typeof CLIENT_CONFIG_PRESETS;
}) {
  const [activePresetId, setActivePresetId] = useState(presets[0].id);
  const activePreset =
    presets.find((item) => item.id === activePresetId) || presets[0];

  const endpointRows = [
    {
      label: "Streamable HTTP MCP Endpoint",
      value: MCP_ENDPOINTS.streamableHttp,
      note: "Primary remote MCP transport (POST /mcp) with Bearer evt_mcp_... auth",
    },
    {
      label: "MCP Discovery Manifest",
      value: MCP_ENDPOINTS.discoveryManifest,
      note: "Public /.well-known/mcp.json metadata & capabilities descriptor",
    },
    {
      label: "Legacy SSE Transport",
      value: MCP_ENDPOINTS.legacySse,
      note: "Server-Sent Events transport (/mcp/sse) for older MCP clients",
    },
    {
      label: "Connector Keys API",
      value: MCP_ENDPOINTS.connectorsKeysApi,
      note: "Scoped key management (or generate directly in Studio Connectors)",
    },
  ];

  return (
    <main className="flex-1">
      {/* ── 1. Hero ──────────────────────────────────────────────────────────── */}
      <section className="border-b border-[#E8E2D5] bg-gradient-to-b from-[#FFFDF9] via-[#FAF8F5] to-white py-14 md:py-20 px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-6xl space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#FDE68A] bg-[#FFF8E7] px-3.5 py-1 text-xs font-bold uppercase tracking-widest text-[#B8860B]">
            <span>Official Releases &bull; v1.1.0</span>
          </div>

          <h1 className="font-outfit text-4xl sm:text-5xl lg:text-6xl font-black tracking-tight text-[#18181B] leading-[1.08] max-w-4xl">
            Agentic MCP Packages, AI Skills &amp;{" "}
            <span className="gold-gradient-text">Client Builds.</span>
          </h1>

          <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-2xl">
            Download verified distribution packages for Eventalogy — including the{" "}
            <code className="rounded bg-[#F5F1E8] px-1.5 py-0.5 font-mono text-sm text-[#18181B]">
              @eventology/mcp
            </code>{" "}
            stdio bridge, portable{" "}
            <code className="rounded bg-[#F5F1E8] px-1.5 py-0.5 font-mono text-sm text-[#18181B]">
              eventology-planner
            </code>{" "}
            skill, 7 AI client config presets, Web Studio, and Android APK v1.1.0.
          </p>

          <div className="pt-2 flex flex-wrap items-center gap-3">
            <a
              href={`${GITHUB_RELEASE_PAGE.replace("/tag/v1.1.0", "/download/v1.1.0/eventology-agentic-bundle.zip")}`}
              className="inline-flex items-center gap-2 rounded-xl bg-[#18181B] px-6 py-3 text-sm font-bold text-white hover:bg-slate-800 transition-colors shadow-sm"
            >
              <Download className="h-4 w-4 text-[#D4AF37]" />
              <span>Download Agentic Suite (.zip)</span>
            </a>

            <a
              href={`${GITHUB_RELEASE_PAGE.replace("/tag/v1.1.0", "/download/v1.1.0/eventology-release.apk")}`}
              download="eventology-release.apk"
              className="inline-flex items-center gap-2 rounded-xl border border-[#E8E2D5] bg-white px-5 py-3 text-sm font-semibold text-[#18181B] hover:border-[#D4AF37] transition-colors"
            >
              <Smartphone className="h-4 w-4 text-[#B8860B]" />
              <span>Android APK v1.1.0 (61.3 MB)</span>
            </a>

            <Link
              href="/studio/index.html"
              className="inline-flex items-center gap-2 rounded-xl border border-[#E8E2D5] bg-white px-5 py-3 text-sm font-semibold text-[#18181B] hover:border-[#D4AF37] transition-colors"
            >
              <Laptop className="h-4 w-4 text-[#B8860B]" />
              <span>Open Web Studio</span>
            </Link>

            <a
              href={GITHUB_RELEASE_PAGE}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-600 hover:text-[#18181B] transition-colors"
            >
              <span>GitHub Releases (v1.1.0)</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
      </section>

      {/* ── 2. Downloadable Releases Grid ────────────────────────────────────── */}
      <section className="py-16 px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-6xl space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-1.5">
              <p className="text-xs font-bold uppercase tracking-widest text-[#B8860B]">
                Verified Release Artifacts
              </p>
              <h2 className="font-outfit text-2xl sm:text-3xl font-black text-[#18181B] tracking-tight">
                Direct Downloads &amp; Installers
              </h2>
            </div>
            <p className="text-xs text-slate-500 font-mono">
              Tag: DeepannkarGupta0/Eventalogy@v1.1.0
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {assets.map((asset) => (
              <div
                key={asset.id}
                className="rounded-3xl border border-[#E8E2D5] bg-white p-6 flex flex-col justify-between shadow-sm hover:border-[#D4AF37] transition-colors"
              >
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#FFF8E7] border border-[#FDE68A] text-[#B8860B]">
                      {getAssetIcon(asset.id)}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="rounded-full border border-[#E8E2D5] bg-[#FAF8F5] px-2.5 py-0.5 text-[11px] font-bold text-[#18181B]">
                        {asset.version}
                      </span>
                      <span className="rounded-full border border-[#FDE68A] bg-[#FFF8E7] px-2.5 py-0.5 text-[11px] font-bold text-[#B8860B]">
                        {asset.sizeLabel}
                      </span>
                    </div>
                  </div>

                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      {asset.badge}
                    </p>
                    <h3 className="font-outfit text-xl font-bold text-[#18181B] mt-0.5">
                      {asset.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-600 mt-1.5 leading-relaxed">
                      {asset.subtitle}
                    </p>
                  </div>

                  <div className="rounded-xl border border-[#E8E2D5] bg-[#FAF8F5] px-3 py-2 font-mono text-[11px] text-slate-700 truncate">
                    {asset.filename}
                  </div>

                  <ul className="space-y-1.5 text-xs text-slate-600">
                    {asset.highlights.map((item) => (
                      <li key={item} className="flex items-start gap-2">
                        <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-[#B8860B] shrink-0" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>

                  {asset.installCommand && (
                    <div className="rounded-xl bg-[#141518] p-3 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          Quick Run
                        </span>
                        <CopyButton value={asset.installCommand} label="Copy" variant="dark" />
                      </div>
                      <pre className="overflow-x-auto font-mono text-[11px] text-slate-100 leading-relaxed">
                        {asset.installCommand}
                      </pre>
                    </div>
                  )}
                </div>

                <div className="pt-5 mt-5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                  {asset.isExternal ? (
                    <a
                      href={asset.downloadUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#18181B] px-4 py-2 text-xs font-bold text-white hover:bg-slate-800 transition-colors"
                    >
                      <Download className="h-3.5 w-3.5 text-[#D4AF37]" />
                      <span>Download</span>
                    </a>
                  ) : (
                    <a
                      href={asset.downloadUrl}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#18181B] px-4 py-2 text-xs font-bold text-white hover:bg-slate-800 transition-colors"
                    >
                      <span>Open Studio</span>
                      <ArrowRight className="h-3.5 w-3.5 text-[#D4AF37]" />
                    </a>
                  )}

                  {asset.secondaryHref && asset.secondaryLabel && (
                    asset.secondaryHref.startsWith("http") ? (
                      <a
                        href={asset.secondaryHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-bold text-[#B8860B] hover:underline"
                      >
                        <span>{asset.secondaryLabel}</span>
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    ) : (
                      <Link
                        href={asset.secondaryHref}
                        className="inline-flex items-center gap-1 text-xs font-bold text-[#B8860B] hover:underline"
                      >
                        <span>{asset.secondaryLabel}</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    )
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── 3. Live Remote MCP Endpoints & Discovery ─────────────────────────── */}
      <section className="py-12 px-4 sm:px-6 lg:px-8 border-y border-[#E8E2D5] bg-white">
        <div className="mx-auto max-w-6xl space-y-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-1.5 max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-widest text-[#B8860B]">
                Live Remote MCP Server
              </p>
              <h2 className="font-outfit text-2xl sm:text-3xl font-black text-[#18181B] tracking-tight">
                Hosted Streamable HTTP &amp; Discovery Manifest
              </h2>
              <p className="text-sm text-slate-600">
                Connect directly without local installation using any MCP-compatible client, or authenticate with a personal{" "}
                <code className="rounded bg-[#FAF8F5] px-1.5 py-0.5 font-mono text-xs text-[#18181B]">
                  evt_mcp_...
                </code>{" "}
                key.
              </p>
            </div>

            <a
              href={MCP_ENDPOINTS.studioConnectorsUrl}
              className="inline-flex items-center gap-2 rounded-xl border border-[#D4AF37] bg-[#FFF8E7] px-4 py-2.5 text-xs font-bold text-[#78350F] hover:bg-[#FEF0C7] transition-colors shrink-0"
            >
              <KeyRound className="h-4 w-4 text-[#B8860B]" />
              <span>Generate evt_mcp_ Key in Studio</span>
            </a>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {endpointRows.map((row) => (
              <div
                key={row.label}
                className="rounded-2xl border border-[#E8E2D5] bg-[#FAF8F5] p-5 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#18181B]">
                    {row.label}
                  </span>
                  <CopyButton value={row.value} label="Copy URL" variant="light" />
                </div>
                <div className="rounded-xl border border-[#E8E2D5] bg-white px-3.5 py-2.5 font-mono text-xs text-[#18181B] overflow-x-auto">
                  {row.value}
                </div>
                <p className="text-xs text-slate-600">{row.note}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── 4. 7 AI Client Config Presets ────────────────────────────────────── */}
      <section id="client-configs" className="py-16 px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-6xl space-y-8">
          <div className="space-y-1.5 max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-widest text-[#B8860B]">
              7 Ready-to-Use Client Presets
            </p>
            <h2 className="font-outfit text-2xl sm:text-3xl font-black text-[#18181B] tracking-tight">
              AI Client Configuration Switcher
            </h2>
            <p className="text-sm text-slate-600">
              Select your AI assistant, copy its audited JSON config, and replace{" "}
              <code className="rounded bg-[#F5F1E8] px-1.5 py-0.5 font-mono text-xs text-[#18181B]">
                evt_mcp_YOUR_KEY
              </code>{" "}
              with your key from{" "}
              <Link href="/studio/connectors" className="font-semibold text-[#B8860B] hover:underline">
                Studio Connectors
              </Link>
              .
            </p>
          </div>

          <div className="rounded-3xl border border-[#E8E2D5] bg-white shadow-sm overflow-hidden">
            {/* Client Tabs */}
            <div className="border-b border-[#E8E2D5] bg-[#FAF8F5] px-4 py-3 flex flex-wrap gap-2">
              {presets.map((preset) => {
                const isActive = preset.id === activePreset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setActivePresetId(preset.id)}
                    className={`rounded-xl px-3.5 py-2 text-xs font-bold transition-colors ${
                      isActive
                        ? "bg-[#18181B] text-white shadow-sm"
                        : "bg-white border border-[#E8E2D5] text-slate-700 hover:border-[#D4AF37] hover:text-[#18181B]"
                    }`}
                  >
                    {preset.name}
                  </button>
                );
              })}
            </div>

            {/* Active Config Body */}
            <div className="p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-outfit text-lg font-bold text-[#18181B]">
                      {activePreset.name}
                    </h3>
                    <span className="rounded-full border border-[#FDE68A] bg-[#FFF8E7] px-2.5 py-0.5 text-[11px] font-bold text-[#B8860B]">
                      {activePreset.transport}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600">{activePreset.notes}</p>
                </div>

                <div className="flex items-center gap-2">
                  <span className="rounded-lg border border-[#E8E2D5] bg-[#FAF8F5] px-2.5 py-1.5 font-mono text-[11px] text-slate-600">
                    {activePreset.filePath}
                  </span>
                </div>
              </div>

              <div className="rounded-2xl bg-[#141518] p-4 space-y-3">
                <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
                  <span className="font-mono text-[11px] text-slate-400">
                    {activePreset.filePath}
                  </span>
                  <CopyButton
                    value={activePreset.configJson}
                    label="Copy Config"
                    variant="dark"
                  />
                </div>
                <pre className="overflow-x-auto font-mono text-xs text-slate-100 leading-relaxed">
                  {activePreset.configJson}
                </pre>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── 5. MCP Tooling & Agentic Standards ───────────────────────────────── */}
      <section className="pb-16 px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-6xl space-y-8">
          <div className="rounded-3xl border border-[#E8E2D5] bg-white p-8 space-y-6 shadow-sm">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#E8E2D5] pb-6">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-[#B8860B]">
                  <Cpu className="h-4 w-4" />
                  <span>21 Verified MCP Tools</span>
                </div>
                <h2 className="font-outfit text-2xl font-black text-[#18181B]">
                  Deterministic Production &amp; Safety Tooling
                </h2>
              </div>

            <div className="flex flex-wrap items-center gap-3 text-xs font-bold">
              <a
                href="/skills/eventology-planner/SKILL.md"
                className="rounded-xl border border-[#E8E2D5] bg-[#FAF8F5] px-3.5 py-2 text-[#18181B] hover:border-[#D4AF37] transition-colors"
              >
                Local SKILL.md
              </a>
              <a
                href={`${GITHUB_RELEASE_PAGE.replace("/tag/v1.1.0", "/download/v1.1.0/eventology-planner-SKILL.md")}`}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-xl border border-[#E8E2D5] bg-[#FAF8F5] px-3.5 py-2 text-[#18181B] hover:border-[#D4AF37] transition-colors"
              >
                Release SKILL.md
              </a>
              <a
                href="/llms.txt"
                className="rounded-xl border border-[#E8E2D5] bg-[#FAF8F5] px-3.5 py-2 text-[#18181B] hover:border-[#D4AF37] transition-colors"
              >
                llms.txt
              </a>
              <a
                href="/llms-full.txt"
                className="rounded-xl border border-[#E8E2D5] bg-[#FAF8F5] px-3.5 py-2 text-[#18181B] hover:border-[#D4AF37] transition-colors"
              >
                llms-full.txt
              </a>
            </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {MCP_TOOL_GROUPS.map((group) => (
                <div
                  key={group.category}
                  className="rounded-2xl border border-[#E8E2D5] bg-[#FAF8F5] p-5 space-y-3"
                >
                  <h3 className="font-outfit text-base font-bold text-[#18181B]">
                    {group.category}
                  </h3>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {group.description}
                  </p>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {group.tools.map((tool) => (
                      <code
                        key={tool}
                        className="rounded-md border border-[#E8E2D5] bg-white px-2 py-0.5 font-mono text-[11px] text-[#18181B]"
                      >
                        {tool}
                      </code>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start sm:items-center gap-2.5 text-xs text-emerald-900">
                <ShieldCheck className="h-4 w-4 text-emerald-700 shrink-0 mt-0.5 sm:mt-0" />
                <span>
                  <strong>Two-Step Checkout Guarantee:</strong> AI agents can prepare draft checkouts via{" "}
                  <code className="font-mono">prepare_booking_checkout</code>, while final Razorpay 25/50/25 escrow payment always requires human sign-off in Eventalogy Studio.
                </span>
              </div>
              <Link
                href="/escrow"
                className="text-xs font-bold text-emerald-800 hover:underline shrink-0"
              >
                Read Escrow Policy &rarr;
              </Link>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
