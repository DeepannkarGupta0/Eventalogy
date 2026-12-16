import { WORKFLOW_CARDS } from "@/data/connectors";

export function WorkflowPreview() {
  return (
    <section id="studio" className="border-b border-hairline">
      <div className="mx-auto max-w-6xl px-6 py-16 sm:py-20">
        <div className="mb-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.14em] text-text-secondary">
              Client-Ready Workflow
            </p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight text-text-primary sm:text-3xl">
              Designed for live corporate room reviews.
            </h2>
          </div>
          <p className="max-w-md text-sm leading-relaxed text-text-secondary">
            One deterministic pipeline shared between Eventology Studio, MCP
            coding assistants, and quick messaging channels.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {WORKFLOW_CARDS.map((card) => (
            <article
              key={card.step}
              className="flex flex-col justify-between rounded-lg border border-hairline bg-surface p-6 transition-colors duration-150 ease-editorial hover:border-hairline-strong"
            >
              <div>
                <div className="mb-5 flex items-center justify-between">
                  <span className="font-mono text-xs text-text-secondary">
                    {card.step}
                  </span>
                  <span className="h-1.5 w-1.5 rounded-full bg-white/20" />
                </div>
                <h3 className="text-base font-semibold tracking-tight text-text-primary">
                  {card.title}
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-text-secondary">
                  {card.description}
                </p>
              </div>

              <div className="mt-6 border-t border-hairline pt-4">
                <span className="text-xs font-medium text-text-secondary">
                  {card.meta}
                </span>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
