"use client";

import { useState } from "react";
import { ArrowUpRight, KeyRound } from "lucide-react";
import { CONNECTORS, type ConnectorId } from "@/data/connectors";
import { CopyBlock } from "./CopyBlock";

type SnippetView = "mcp" | "cli" | "skill";

export function ConnectorsDirectory() {
  const [activeId, setActiveId] = useState<ConnectorId>("antigravity");
  const [snippetView, setSnippetView] = useState<SnippetView>("mcp");

  const active =
    CONNECTORS.find((connector) => connector.id === activeId) ?? CONNECTORS[0];

  return (
    <section id="connectors" className="border-b border-hairline">
      <div className="mx-auto max-w-6xl px-6 py-16 sm:py-20">
        <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.14em] text-text-secondary">
              Connectors, MCP &amp; Skills Directory
            </p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight text-text-primary sm:text-3xl">
              Connect Eventology to your AI client or channel.
            </h2>
          </div>

          <a
            href="https://eventology-website.vercel.app/studio/connectors"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 self-start rounded-md border border-hairline bg-surface px-3.5 py-2 text-xs font-medium text-text-primary transition-colors duration-150 ease-editorial hover:border-hairline-strong sm:self-auto"
          >
            <KeyRound className="h-3.5 w-3.5 text-gold" aria-hidden="true" />
            <span>Generate evt_mcp_ Key</span>
            <ArrowUpRight
              className="h-3.5 w-3.5 text-text-secondary"
              aria-hidden="true"
            />
          </a>
        </div>

        {/* Client Selector Tabs */}
        <div
          role="tablist"
          aria-label="Eventology connectors"
          className="flex items-center gap-1 overflow-x-auto border-b border-hairline"
        >
          {CONNECTORS.map((connector) => {
            const isActive = connector.id === active.id;
            return (
              <button
                key={connector.id}
                role="tab"
                type="button"
                aria-selected={isActive}
                onClick={() => setActiveId(connector.id)}
                className={`relative flex shrink-0 items-center gap-2 px-4 py-3 text-sm font-medium transition-colors duration-150 ease-editorial ${
                  isActive
                    ? "text-text-primary"
                    : "text-text-secondary hover:text-text-primary"
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`h-1.5 w-1.5 rounded-full transition-colors duration-150 ease-editorial ${
                    isActive ? "bg-gold" : "bg-transparent"
                  }`}
                />
                <span>{connector.name}</span>
                {isActive ? (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-[2px] bg-gold"
                  />
                ) : null}
              </button>
            );
          })}
        </div>

        {/* Active Connector Panel */}
        <div
          role="tabpanel"
          className="mt-6 rounded-lg border border-hairline bg-surface p-6 sm:p-8"
        >
          {active.kind === "mcp" ? (
            <div className="space-y-6">
              <div className="flex flex-col justify-between gap-4 border-b border-hairline pb-6 md:flex-row md:items-start">
                <div className="max-w-2xl">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h3 className="text-lg font-semibold text-text-primary">
                      {active.name}
                    </h3>
                    <span className="rounded-full border border-hairline bg-surface-2 px-2.5 py-0.5 font-mono text-[11px] text-text-secondary">
                      {active.transport}
                    </span>
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-text-secondary">
                    {active.summary}
                  </p>
                </div>

                {/* Snippet Switcher */}
                <div
                  className="inline-flex shrink-0 rounded-md border border-hairline bg-midnight p-1"
                  aria-label="Snippet format"
                >
                  {(
                    [
                      { id: "mcp", label: "mcp.json" },
                      { id: "cli", label: "Stdio / CLI" },
                      { id: "skill", label: "SKILL.md" },
                    ] as const
                  ).map((mode) => {
                    const selected = snippetView === mode.id;
                    return (
                      <button
                        key={mode.id}
                        type="button"
                        onClick={() => setSnippetView(mode.id)}
                        className={`rounded px-3 py-1.5 font-mono text-xs transition-colors duration-150 ease-editorial ${
                          selected
                            ? "bg-surface-2 text-text-primary"
                            : "text-text-secondary hover:text-text-primary"
                        }`}
                      >
                        {mode.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {snippetView === "mcp" && (
                <CopyBlock
                  label="Configuration"
                  meta={active.configPath}
                  code={active.mcpJson}
                />
              )}

              {snippetView === "cli" && (
                <CopyBlock
                  label="Stdio / CLI Setup"
                  meta="@eventology/mcp (v1.0.0)"
                  code={active.cliCommand}
                />
              )}

              {snippetView === "skill" && (
                <CopyBlock
                  label="Install Portable Skill"
                  meta="eventology-planner/SKILL.md"
                  code={active.skillCommand}
                />
              )}

              <div className="flex flex-col justify-between gap-2 text-xs text-text-secondary sm:flex-row sm:items-center">
                <span>{active.note}</span>
                <span className="font-mono text-[11px]">
                  Discovery: https://eventology-backend-kffn.onrender.com/.well-known/mcp.json
                </span>
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="flex flex-col justify-between gap-4 border-b border-hairline pb-6 md:flex-row md:items-center">
                <div className="max-w-2xl">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h3 className="text-lg font-semibold text-text-primary">
                      {active.name}
                    </h3>
                    <span className="rounded-full border border-hairline bg-surface-2 px-2.5 py-0.5 font-mono text-[11px] text-text-secondary">
                      {active.channel}
                    </span>
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-text-secondary">
                    {active.summary}
                  </p>
                </div>

                <a
                  href={active.deepLinkUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-md bg-gold px-4 py-2 text-xs font-semibold text-midnight transition-colors duration-150 ease-editorial hover:bg-champagne md:self-auto"
                >
                  <span>{active.deepLinkLabel}</span>
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </div>

              <div className="grid gap-4 md:grid-cols-3">
                {active.steps.map((step) => (
                  <div
                    key={step.title}
                    className="rounded-lg border border-hairline bg-midnight p-4"
                  >
                    <h4 className="text-sm font-semibold text-text-primary">
                      {step.title}
                    </h4>
                    <p className="mt-1.5 text-xs leading-relaxed text-text-secondary">
                      {step.detail}
                    </p>
                  </div>
                ))}
              </div>

              <CopyBlock
                label={active.sampleLabel}
                code={active.sampleSnippet}
              />
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
