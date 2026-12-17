import { ArrowUpRight } from "lucide-react";
import { SKILL_TOOL_GROUPS } from "@/data/connectors";
import { CopyBlock } from "./CopyBlock";

const PORTABLE_SKILL_SNIPPET = `mkdir -p ~/.agents/skills/eventology-planner && \\
curl -fsSL https://eventology-website.vercel.app/skills/eventology-planner/SKILL.md \\
  -o ~/.agents/skills/eventology-planner/SKILL.md`;

export function SkillsSection() {
  return (
    <section id="skills" className="border-b border-hairline">
      <div className="mx-auto max-w-6xl px-6 py-16 sm:py-20">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-start">
          <div className="lg:col-span-5">
            <p className="text-xs font-medium uppercase tracking-[0.14em] text-text-secondary">
              Portable AI Skill
            </p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight text-text-primary sm:text-3xl">
              One SKILL.md across every coding agent.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-text-secondary">
              The <code className="font-mono text-text-primary">eventology-planner</code>{" "}
              skill teaches any MCP-capable assistant the exact corporate
              planning sequence: gather brief, verify availability, validate NBC
              2016 spatial safety, and prepare a human-approved checkout link.
            </p>

            <div className="mt-6">
              <CopyBlock
                label="Install SKILL.md"
                meta="~/.agents/skills/eventology-planner/SKILL.md"
                code={PORTABLE_SKILL_SNIPPET}
              />
            </div>

            <div className="mt-5 flex items-center gap-4 text-xs text-text-secondary">
              <a
                href="https://eventology-website.vercel.app/studio/connectors"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-medium text-text-primary transition-colors duration-150 ease-editorial hover:text-gold"
              >
                <span>Mint API Key in Studio</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
              <span aria-hidden="true" className="text-white/20">
                â€¢
              </span>
              <span>Two-step booking safety</span>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3 lg:col-span-7">
            {SKILL_TOOL_GROUPS.map((group) => (
              <div
                key={group.category}
                className="rounded-lg border border-hairline bg-surface p-5"
              >
                <h3 className="text-xs font-semibold uppercase tracking-[0.08em] text-text-secondary">
                  {group.category}
                </h3>
                <ul className="mt-4 space-y-2.5">
                  {group.tools.map((tool) => (
                    <li
                      key={tool}
                      className="rounded border border-hairline bg-midnight px-2.5 py-1.5 font-mono text-xs text-text-primary"
                    >
                      {tool}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
