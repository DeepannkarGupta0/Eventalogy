import Link from "next/link";
import { ArrowRight, MessageCircle } from "lucide-react";

interface SitemapCard {
  title: string;
  body: string;
  tag?: string;
  href?: string;
  cta?: string;
}

interface SitemapPageProps {
  eyebrow: string;
  title: string;
  subtitle: string;
  cards: SitemapCard[];
  ctaLabel?: string;
  ctaHref?: string;
  note?: string;
}

export default function SitemapPageShell({
  eyebrow,
  title,
  subtitle,
  cards,
  ctaLabel = "Open the planning studio",
  ctaHref = "/app",
  note,
}: SitemapPageProps) {
  return (
    <div className="bg-background text-textPrimary">
      <section className="border-b border-borderLight bg-surfaceWarm">
        <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
          <p className="text-sm font-semibold text-brand-goldDark">{eyebrow}</p>
          <h1 className="mt-3 font-playfair text-4xl font-bold leading-tight tracking-tight text-textPrimary sm:text-5xl">
            {title}
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-textSecondary">
            {subtitle}
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link
              href={ctaHref}
              className="inline-flex items-center gap-2 rounded-xl bg-textPrimary px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-brand-goldDark"
            >
              <span>{ctaLabel}</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/browse"
              className="inline-flex items-center gap-2 rounded-xl border border-borderLight bg-surface px-5 py-3 text-sm font-semibold text-textPrimary transition-colors hover:border-brand-gold"
            >
              <span>Browse venues &amp; vendors</span>
            </Link>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {cards.map((card) => {
            const inner = (
              <>
                {card.tag && (
                  <p className="text-xs font-semibold text-brand-goldDark">{card.tag}</p>
                )}
                <h2 className="mt-2 text-lg font-bold leading-snug text-textPrimary">
                  {card.title}
                </h2>
                <p className="mt-2 flex-1 text-sm leading-relaxed text-textSecondary">
                  {card.body}
                </p>
                {card.href && (
                  <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-goldDark">
                    {card.cta || "Read more"}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                )}
              </>
            );

            if (card.href) {
              return (
                <Link
                  key={card.title}
                  href={card.href}
                  className="flex flex-col rounded-2xl border border-borderLight bg-surface p-6 shadow-sm transition-colors hover:border-brand-gold"
                >
                  {inner}
                </Link>
              );
            }

            return (
              <div
                key={card.title}
                className="flex flex-col rounded-2xl border border-borderLight bg-surface p-6"
              >
                {inner}
              </div>
            );
          })}
        </div>

        {note && (
          <p className="mt-8 max-w-3xl text-sm leading-relaxed text-textSecondary">{note}</p>
        )}
      </section>

      <section className="border-t border-borderLight bg-surface">
        <div className="mx-auto flex max-w-5xl flex-col items-start justify-between gap-4 px-4 py-10 sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <div>
            <h2 className="text-lg font-bold text-textPrimary">Still have a question?</h2>
            <p className="mt-1 text-sm text-textSecondary">
              Message us on WhatsApp and we&apos;ll reply there.
            </p>
          </div>
          <a
            href="https://wa.me/918000093812?text=Hi%20Eventology!%20I%20have%20a%20question."
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-xl border border-borderLight bg-background px-5 py-2.5 text-sm font-semibold text-textPrimary transition-colors hover:border-brand-gold"
          >
            <MessageCircle className="h-4 w-4 text-brand-goldDark" />
            <span>Chat on WhatsApp</span>
          </a>
        </div>
      </section>
    </div>
  );
}
