"use client";

import Link from "next/link";
import {
  Sparkles,
  Award,
  Users,
  MapPin,
  ArrowRight,
  Quote,
  CheckCircle2,
  Building2,
} from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import {
  COMPANY_INFO,
  MARQUEE_EVENTS,
  MEDIA_RECOGNITION,
  TEAM_MEMBERS,
  CLIENT_TESTIMONIALS,
  TIMELINE_MILESTONES,
  EVENT_GALLERY,
  PARTNER_LOGOS,
} from "@/data/legacySiteData";

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-[#0B0D12] text-white flex flex-col font-outfit">
      <Navbar />

      <div className="flex-1 py-14 md:py-24 px-6 lg:px-8 max-w-6xl mx-auto w-full space-y-20">
        {/* Hero / Story */}
        <section className="space-y-6 border-b border-white/10 pb-14">
          <span className="inline-flex items-center gap-2 rounded-full border border-[#D4AF37]/30 bg-[#D4AF37]/10 px-3.5 py-1 text-[11px] font-bold tracking-[0.2em] text-[#D4AF37] uppercase">
            <Sparkles className="h-3.5 w-3.5" />
            <span>Serving Since {COMPANY_INFO.since}</span>
          </span>

          <h1 className="font-outfit text-3xl sm:text-5xl md:text-6xl font-black tracking-tight leading-[1.08]">
            Technology Meets{" "}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#F3E5AB] via-[#D4AF37] to-[#B8860B]">
              Human Celebration.
            </span>
          </h1>

          <p className="text-base sm:text-lg text-slate-300 max-w-3xl leading-relaxed font-light">
            At <strong className="text-white font-semibold">{COMPANY_INFO.brandName}</strong> ({COMPANY_INFO.legalEntity}), every celebration — whether an intimate birthday, a college fest, a cricket league, or a destination wedding — deserves effortless, personalised execution. We combine AI-assisted planning with verified venues, artists, and production crews so you can enjoy the moment rather than just manage it.
          </p>

          <div className="flex flex-wrap items-center gap-4 pt-2 text-xs text-slate-400">
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-3 py-1.5">
              <MapPin className="h-3.5 w-3.5 text-[#D4AF37]" />
              {COMPANY_INFO.address}
            </span>
          </div>
        </section>

        {/* Marquee Events & Media Recognition */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <div className="rounded-3xl border border-white/10 bg-[#121622] p-8 space-y-5">
            <div className="flex items-center gap-2 text-xs font-bold tracking-widest text-[#D4AF37] uppercase">
              <Award className="h-4 w-4" />
              <span>Featured Productions &amp; Leagues</span>
            </div>
            <h2 className="font-outfit text-2xl font-bold text-white">
              Proven on Large-Scale Stages
            </h2>
            <ul className="space-y-3 text-sm text-slate-300">
              {MARQUEE_EVENTS.map((ev) => (
                <li key={ev} className="flex items-center gap-2.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                  <span>{ev}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-3xl border border-white/10 bg-[#121622] p-8 space-y-5">
            <div className="flex items-center gap-2 text-xs font-bold tracking-widest text-[#D4AF37] uppercase">
              <Building2 className="h-4 w-4" />
              <span>Recognition &amp; Ecosystem</span>
            </div>
            <h2 className="font-outfit text-2xl font-bold text-white">
              Featured &amp; Backed Across India
            </h2>
            <p className="text-sm text-slate-400 font-light leading-relaxed">
              Our founders and platform have been recognized across national startup and developer ecosystems while delivering TV-grade and live consumer productions.
            </p>
            <div className="flex flex-wrap gap-2.5 pt-2">
              {MEDIA_RECOGNITION.map((m) => (
                <span
                  key={m}
                  className="rounded-full border border-[#D4AF37]/30 bg-[#D4AF37]/10 px-4 py-1.5 text-xs font-semibold text-[#F3E5AB]"
                >
                  {m}
                </span>
              ))}
            </div>
          </div>
        </section>

        {/* Leadership Team */}
        <section className="space-y-8">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 text-xs font-bold tracking-widest text-[#D4AF37] uppercase">
              <Users className="h-4 w-4" />
              <span>Leadership</span>
            </div>
            <h2 className="font-outfit text-3xl sm:text-4xl font-black text-white">
              The Team Behind Eventalogy
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {TEAM_MEMBERS.map((member) => (
              <div
                key={member.name}
                className="rounded-2xl border border-white/10 bg-[#121622] overflow-hidden hover:border-[#D4AF37]/40 transition-colors group"
              >
                <div className="h-52 w-full bg-[#191E2D] overflow-hidden">
                  <img
                    src={member.image}
                    alt={member.name}
                    loading="lazy"
                    className="h-full w-full object-cover object-top group-hover:scale-105 transition-transform duration-500"
                  />
                </div>
                <div className="p-5 space-y-1">
                  <h3 className="font-outfit text-lg font-bold text-white">
                    {member.name}
                  </h3>
                  <p className="text-xs font-mono uppercase tracking-wider text-[#D4AF37]">
                    {member.role}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Journey Timeline */}
        <section className="space-y-8">
          <div className="space-y-2">
            <span className="text-xs font-bold tracking-widest text-[#D4AF37] uppercase">
              Milestones
            </span>
            <h2 className="font-outfit text-3xl sm:text-4xl font-black text-white">
              Our Journey &amp; Timeline
            </h2>
          </div>

          <div className="relative border-l border-[#D4AF37]/30 pl-6 sm:pl-8 space-y-8 ml-2">
            {TIMELINE_MILESTONES.map((item) => (
              <div key={item.date} className="relative">
                <span className="absolute -left-[31px] sm:-left-[39px] top-1.5 h-3 w-3 rounded-full bg-[#D4AF37] ring-4 ring-[#0B0D12]" />
                <p className="text-xs font-mono font-bold tracking-widest text-[#D4AF37] uppercase">
                  {item.date}
                </p>
                <h3 className="font-outfit text-xl font-bold text-white mt-1">
                  {item.title}
                </h3>
                <p className="text-sm text-slate-400 font-light mt-1 max-w-2xl leading-relaxed">
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Real Event Gallery */}
        <section className="space-y-8">
          <div className="space-y-2">
            <span className="text-xs font-bold tracking-widest text-[#D4AF37] uppercase">
              Proof in Execution
            </span>
            <h2 className="font-outfit text-3xl sm:text-4xl font-black text-white">
              Events We&apos;ve Delivered
            </h2>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
            {EVENT_GALLERY.map((photo) => (
              <div
                key={photo.src}
                className="group relative h-48 rounded-2xl overflow-hidden border border-white/10 bg-[#121622]"
              >
                <img
                  src={photo.src}
                  alt={photo.caption}
                  loading="lazy"
                  className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
                <p className="absolute bottom-2.5 left-3 right-3 text-[11px] font-semibold text-white line-clamp-1">
                  {photo.caption}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Partners & Collaborations */}
        <section className="space-y-6">
          <div className="space-y-1">
            <span className="text-xs font-bold tracking-widest text-[#D4AF37] uppercase">
              Ecosystem
            </span>
            <h2 className="font-outfit text-2xl sm:text-3xl font-black text-white">
              Our Partners &amp; Collaborations
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            {PARTNER_LOGOS.map((logo, idx) => (
              <div
                key={logo}
                className="h-14 w-28 rounded-xl border border-white/10 bg-white/95 p-2 flex items-center justify-center overflow-hidden"
              >
                <img
                  src={logo}
                  alt={`Partner ${idx + 1}`}
                  loading="lazy"
                  className="max-h-full max-w-full object-contain"
                />
              </div>
            ))}
          </div>
        </section>

        {/* Client Testimonials */}
        <section className="space-y-8">
          <div className="space-y-2">
            <span className="text-xs font-bold tracking-widest text-[#D4AF37] uppercase">
              Real Events &bull; Real Reviews
            </span>
            <h2 className="font-outfit text-3xl sm:text-4xl font-black text-white">
              Client Stories
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {CLIENT_TESTIMONIALS.map((t) => (
              <div
                key={t.author}
                className="rounded-3xl border border-white/10 bg-[#121622] p-7 flex flex-col justify-between space-y-5"
              >
                <div className="space-y-3">
                  <Quote className="h-5 w-5 text-[#D4AF37]/60" />
                  <p className="text-sm text-slate-300 leading-relaxed font-light">
                    &ldquo;{t.quote}&rdquo;
                  </p>
                </div>
                <div className="border-t border-white/10 pt-4">
                  <p className="font-outfit font-bold text-white text-sm">{t.author}</p>
                  <p className="text-xs text-slate-400">
                    {t.role} &bull; {t.location}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* CTA */}
        <div className="rounded-3xl border border-[#D4AF37]/30 bg-gradient-to-r from-[#141824] to-[#1A1F2E] p-8 sm:p-12 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="space-y-2">
            <h3 className="font-outfit text-2xl font-bold text-white">
              Ready to plan your next celebration?
            </h3>
            <p className="text-sm text-slate-400">
              Explore live venues and verified vendors or reach our NIT Raipur team directly.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/browse?tab=venues"
              className="inline-flex items-center gap-2 rounded-xl bg-[#D4AF37] px-5 py-3 text-xs font-bold uppercase tracking-wider text-black hover:brightness-110 transition-all"
            >
              <span>Explore Venues</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/contact"
              className="inline-flex items-center gap-2 rounded-xl border border-white/20 px-5 py-3 text-xs font-bold uppercase tracking-wider text-white hover:bg-white/10 transition-all"
            >
              <span>Contact Us</span>
            </Link>
          </div>
        </div>
      </div>

      <Footer />
    </div>
  );
}
