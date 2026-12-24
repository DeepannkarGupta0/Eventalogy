import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  FileCode2,
  Layers,
  Ruler,
  Wallet,
} from "lucide-react";

const FEATURES = [
  {
    icon: Ruler,
    title: "2D floor planning",
    body: "Set room dimensions, doors, stage, seating zones and equipment areas so everyone works from the same layout.",
  },
  {
    icon: Layers,
    title: "Layout checks that flag issues",
    body: "The studio highlights things worth a second look, such as narrow exits, overlapping zones or equipment that does not fit. These checks are a planning aid, not a safety certificate.",
  },
  {
    icon: FileCode2,
    title: "Shareable drawings",
    body: "Floorplans can be exported as PDF, vector files and DXF for CAD tools, so venues and production crews can review the same plan.",
  },
  {
    icon: Wallet,
    title: "Itemised budgets and quotes",
    body: "Costs are grouped by category, and vendor quotes are recorded against the same brief so you can compare them fairly.",
  },
];

export default function TechnologyPage() {
  return (
    <div className="bg-background text-textPrimary">
      <section className="border-b border-borderLight bg-surfaceWarm">
        <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
          <p className="text-sm font-semibold text-brand-goldDark">Inside the studio</p>
          <h1 className="mt-3 font-playfair text-4xl font-bold leading-tight tracking-tight text-textPrimary sm:text-5xl">
            Planning tools that show their working
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-textSecondary">
            Eventalogy combines floor planning, budget estimates and vendor quotes in one workspace.
            Here is what the tools do — and what they do not.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {FEATURES.map((feature) => (
            <div
              key={feature.title}
              className="rounded-2xl border border-borderLight bg-surface p-6"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-surfaceElevated text-brand-goldDark">
                <feature.icon className="h-5 w-5" />
              </span>
              <h2 className="mt-4 text-xl font-bold text-textPrimary">{feature.title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-textSecondary">{feature.body}</p>
            </div>
          ))}
        </div>

        <div className="mt-10 rounded-2xl border border-borderLight bg-surfaceWarm p-6">
          <h2 className="text-lg font-bold text-textPrimary">What the checks are not</h2>
          <ul className="mt-3 space-y-2.5 text-sm leading-relaxed text-textSecondary">
            <li className="flex gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
              <span>
                They are not a structural, fire or electrical certification. A qualified professional
                and the venue must approve the final layout, rigging and power setup.
              </span>
            </li>
            <li className="flex gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
              <span>
                Budget figures are estimates until a vendor confirms them in a quote. Final amounts
                appear on the booking and its payment milestones.
              </span>
            </li>
          </ul>
        </div>

        <div className="mt-10 flex flex-wrap gap-3">
          <Link
            href="/app"
            className="inline-flex items-center gap-2 rounded-xl bg-textPrimary px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-brand-goldDark"
          >
            <span>Open the planning studio</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            href="/escrow"
            className="inline-flex items-center gap-2 rounded-xl border border-borderLight bg-surface px-6 py-3 text-sm font-semibold text-textPrimary hover:border-brand-gold"
          >
            <span>How payments work</span>
          </Link>
        </div>
      </section>
    </div>
  );
}
