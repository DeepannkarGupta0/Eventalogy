"use client";

import { useEffect, useState } from "react";

const STATEMENTS = [
  "5,600+ Verified Venues Across India",
  "3,248+ Vetted Production Partners",
  "25 / 50 / 25 Milestone Escrow Protection",
  "Single-Desk Execution from Brief to Strike",
];

export default function CredoDrum3D() {
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    const id = setInterval(() => {
      setActiveIndex((prev) => prev + 1);
    }, 3200);
    return () => clearInterval(id);
  }, []);

  const angle = activeIndex * -90;

  return (
    <section className="relative z-10 bg-[#141518] border-y border-white/10 py-14 px-4 sm:px-6 lg:px-8 text-white overflow-hidden">
      <div className="mx-auto max-w-4xl text-center space-y-5">
        <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#D4AF37]">
          Built on Certainty
        </p>

        <div
          className="relative mx-auto h-16 sm:h-20 w-full max-w-3xl"
          style={{ perspective: "1400px" }}
        >
          <div
            className="relative h-full w-full"
            style={{
              transformStyle: "preserve-3d",
              transform: `translateZ(-36px) rotateX(${angle}deg)`,
              transition: "transform 950ms cubic-bezier(0.16, 1, 0.3, 1)",
            }}
          >
            {STATEMENTS.map((text, idx) => (
              <div
                key={text}
                style={{
                  transform: `rotateX(${idx * 90}deg) translateZ(36px)`,
                  backfaceVisibility: "hidden",
                }}
                className="absolute inset-0 flex items-center justify-center px-4"
              >
                <p className="font-outfit text-xl sm:text-3xl font-extrabold tracking-tight text-white">
                  {text}
                </p>
              </div>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-center gap-2 pt-1">
          {STATEMENTS.map((_, idx) => {
            const isActive = activeIndex % STATEMENTS.length === idx;
            return (
              <button
                key={idx}
                type="button"
                aria-label={`Show pillar ${idx + 1}`}
                onClick={() => setActiveIndex(idx)}
                className={`h-1.5 rounded-full transition-all duration-300 ${
                  isActive ? "w-6 bg-[#D4AF37]" : "w-1.5 bg-white/25 hover:bg-white/45"
                }`}
              />
            );
          })}
        </div>
      </div>
    </section>
  );
}
