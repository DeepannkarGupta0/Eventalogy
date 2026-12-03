import Link from "next/link";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";

interface SitemapPageProps {
  eyebrow: string;
  title: string;
  subtitle: string;
  cards: { title: string; body: string; tag?: string }[];
  ctaLabel?: string;
  ctaHref?: string;
}

export default function SitemapPageShell({
  eyebrow,
  title,
  subtitle,
  cards,
  ctaLabel = "Start Planning in Web App",
  ctaHref = "/app",
}: SitemapPageProps) {
  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#18181B] font-outfit">
      <Navbar />

      <section className="border-b border-[#E8E2D5] bg-white py-14 px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-5xl space-y-4">
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#B8860B]">
            {eyebrow}
          </p>
          <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-[#18181B]">
            {title}
          </h1>
          <p className="text-base text-slate-600 max-w-2xl leading-relaxed">
            {subtitle}
          </p>
          <div className="pt-2 flex flex-wrap gap-3">
            <Link
              href={ctaHref}
              className="inline-flex items-center gap-2 rounded-xl bg-[#18181B] px-5 py-3 text-xs font-bold text-white hover:bg-slate-800 transition-colors"
            >
              <span>{ctaLabel}</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/browse"
              className="inline-flex items-center gap-2 rounded-xl border border-[#E8E2D5] bg-white px-5 py-3 text-xs font-bold text-[#18181B] hover:border-[#B8860B] transition-colors"
            >
              <span>Browse Venues &amp; Vendors</span>
            </Link>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-5xl py-12 px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {cards.map((card) => (
            <div
              key={card.title}
              className="rounded-2xl border border-[#E8E2D5] bg-white p-6 shadow-sm flex flex-col justify-between space-y-4"
            >
              <div className="space-y-2">
                {card.tag && (
                  <span className="inline-block rounded-full bg-[#FFF8E7] border border-[#FDE68A] px-2.5 py-0.5 text-[10px] font-bold text-[#B8860B] uppercase tracking-wider">
                    {card.tag}
                  </span>
                )}
                <h2 className="text-lg font-extrabold text-[#18181B]">{card.title}</h2>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{card.body}</p>
              </div>
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700 pt-2 border-t border-slate-100">
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>Eventalogy Verified Standard</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      <Footer />
    </div>
  );
}
