"use client";

import { useEffect, useState } from "react";

interface PersonSpec {
  id: number;
  gatherX: number;
  boardDelay: number;
  heightScale: number;
  isWoman: boolean;
  phaseOffset: number;
}

const GUESTS: PersonSpec[] = [
  { id: 1, gatherX: 430, boardDelay: 0.0, heightScale: 1.0, isWoman: false, phaseOffset: 0 },
  { id: 2, gatherX: 465, boardDelay: 0.14, heightScale: 0.94, isWoman: true, phaseOffset: 1.3 },
  { id: 3, gatherX: 502, boardDelay: 0.28, heightScale: 1.02, isWoman: false, phaseOffset: 2.5 },
  { id: 4, gatherX: 538, boardDelay: 0.42, heightScale: 0.96, isWoman: true, phaseOffset: 0.8 },
  { id: 5, gatherX: 574, boardDelay: 0.56, heightScale: 0.99, isWoman: false, phaseOffset: 3.4 },
];

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * clamp01(t);
}

function easeInOut(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
}

export default function EventJourneyBackground() {
  const [progress, setProgress] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    setReducedMotion(window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false);

    let rafId: number | null = null;
    const updateScroll = () => {
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      setProgress(clamp01(window.scrollY / maxScroll));
      rafId = null;
    };

    const onScroll = () => {
      if (rafId === null) {
        rafId = requestAnimationFrame(updateScroll);
      }
    };

    updateScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, []);

  const p = progress;

  // Paced smoothly across the entire page scroll (0% hero -> 100% footer):
  // 0.00 - 0.16: Guests stand calmly gathered in the center (zero walking on initial load)
  // 0.16 - 0.40: Luxury EVENTALOGY coach glides into the center pickup point
  // 0.40 - 0.68: Golden door opens; guests' legs walk cleanly as they board inside
  // 0.68 - 1.00: Door closes; coach rides across and arrives at Heritage Arch at bottom of site
  const coachArriveT = easeInOut((p - 0.16) / 0.24);
  const doorOpenT =
    p < 0.38
      ? 0
      : p < 0.68
      ? easeInOut(Math.min(1, (p - 0.38) / 0.06))
      : Math.max(0, 1 - easeInOut((p - 0.68) / 0.06));
  const boardPhase = clamp01((p - 0.4) / 0.28);
  const driveAwayT = easeInOut((p - 0.7) / 0.3);

  const coachBaseX = p < 0.69 ? lerp(-340, 290, coachArriveT) : lerp(290, 935, driveAwayT);
  const wheelAngleDeg = (coachBaseX * 2.2) % 360;
  const doorWorldX = coachBaseX + 206;
  const venueGlow = 0.25 + driveAwayT * 0.75;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 top-1/2 -translate-y-1/2 z-0 select-none opacity-[0.09] sm:opacity-[0.11]"
    >
      <svg
        viewBox="0 0 1440 240"
        preserveAspectRatio="xMidYMid slice"
        className="w-full h-44 sm:h-56 block"
      >
        <defs>
          <linearGradient id="evBgRoad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#D4AF37" stopOpacity="0.15" />
            <stop offset="50%" stopColor="#B8860B" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#D4AF37" stopOpacity="0.95" />
          </linearGradient>
          <radialGradient id="evBgDoorGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FDE68A" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#D4AF37" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="evBgVenueGlow" cx="50%" cy="60%" r="55%">
            <stop offset="0%" stopColor="#FDE68A" stopOpacity="0.75" />
            <stop offset="100%" stopColor="#D4AF37" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Subtle Festive String Lights */}
        <path
          d="M 120 34 Q 320 60 520 36 T 920 38 T 1320 32"
          fill="none"
          stroke="#C59B27"
          strokeWidth="1.2"
          strokeOpacity="0.7"
        />
        {[190, 280, 370, 460, 560, 650, 740, 840, 930, 1020, 1110].map((lx, idx) => (
          <circle
            key={lx}
            cx={lx}
            cy={40 + (idx % 3) * 4}
            r={2.8}
            fill="#D4AF37"
            fillOpacity={0.8}
          />
        ))}

        {/* Ground Horizon & Gold Pathway */}
        <line x1="0" y1="204" x2="1440" y2="204" stroke="#B8860B" strokeWidth="1.5" strokeOpacity="0.5" />
        <line x1="0" y1="206" x2="1440" y2="206" stroke="url(#evBgRoad)" strokeWidth="2.5" />
        <line
          x1="0"
          y1="212"
          x2="1440"
          y2="212"
          stroke="#C59B27"
          strokeWidth="1"
          strokeDasharray="10 12"
          strokeOpacity="0.55"
        />

        {/* Heritage Venue Celebration Arch (Destination on Right) */}
        <g transform="translate(1195, 42)">
          <ellipse cx="105" cy="130" rx="105" ry="60" fill="url(#evBgVenueGlow)" opacity={venueGlow} />
          <path d="M18 162 V78 H192 V162" fill="none" stroke="#B8860B" strokeWidth="2.2" />
          <rect x="26" y="86" width="28" height="76" fill="none" stroke="#B8860B" strokeWidth="1.5" />
          <rect x="156" y="86" width="28" height="76" fill="none" stroke="#B8860B" strokeWidth="1.5" />
          <path
            d="M70 162 V114 C70 86 140 86 140 114 V162"
            fill="#D4AF37"
            fillOpacity={0.18 + driveAwayT * 0.32}
            stroke="#C59B27"
            strokeWidth="2.4"
          />
          <path d="M48 78 C62 50 148 50 162 78" fill="none" stroke="#C59B27" strokeWidth="2.2" />
          <line x1="105" y1="34" x2="105" y2="52" stroke="#D4AF37" strokeWidth="2" />
          <circle cx="105" cy="32" r="3.5" fill="#D4AF37" />
        </g>

        {/* Guests: Completely Still on Load; Legs Walk Only During Scroll Boarding */}
        <g>
          {GUESTS.map((person) => {
            const personBoardProgress = clamp01((boardPhase - person.boardDelay) / 0.4);
            const isWalking = !reducedMotion && personBoardProgress > 0.01 && personBoardProgress < 0.97;
            const isBoarded = personBoardProgress >= 0.97;

            if (isBoarded) return null;

            const x = isWalking
              ? lerp(person.gatherX, doorWorldX, easeInOut(personBoardProgress))
              : person.gatherX;

            const travelDist = Math.abs(x - person.gatherX);
            const stride = isWalking ? Math.sin(travelDist * 0.19 + person.phaseOffset) : 0;
            const legAngleA = stride * 26;
            const legAngleB = -stride * 26;
            const armAngleA = -stride * 18;
            const armAngleB = stride * 18;
            const bobY = isWalking ? Math.abs(Math.sin(travelDist * 0.19 + person.phaseOffset)) * -2.2 : 0;
            const opacity = personBoardProgress > 0.8 ? 1 - (personBoardProgress - 0.8) / 0.17 : 1;

            return (
              <g
                key={person.id}
                transform={`translate(${x.toFixed(1)}, ${(bobY - 30).toFixed(1)}) scale(${person.heightScale})`}
                opacity={opacity}
              >
                <g transform={`translate(-2, 198) rotate(${legAngleB.toFixed(1)})`}>
                  <line x1="0" y1="0" x2="0" y2="34" stroke="#B8860B" strokeWidth="4.2" strokeLinecap="round" />
                  <line x1="0" y1="34" x2="4.5" y2="34" stroke="#B8860B" strokeWidth="3.2" strokeLinecap="round" />
                </g>

                <g transform={`translate(-3, 173) rotate(${armAngleB.toFixed(1)})`}>
                  <line x1="0" y1="0" x2="0" y2="21" stroke="#C59B27" strokeWidth="3.4" strokeLinecap="round" />
                </g>

                {person.isWoman ? (
                  <path d="M-6 170 L6 170 L9 203 L-9 203 Z" fill="#18181B" stroke="#D4AF37" strokeWidth="1.2" />
                ) : (
                  <rect x="-6.5" y="169" width="13" height="29" rx="3.5" fill="#18181B" stroke="#D4AF37" strokeWidth="1.1" />
                )}

                <circle cx="0" cy="160" r="5.5" fill="#18181B" stroke="#D4AF37" strokeWidth="1" />

                <g transform={`translate(2.5, 198) rotate(${legAngleA.toFixed(1)})`}>
                  <line x1="0" y1="0" x2="0" y2="34" stroke="#B8860B" strokeWidth="4.4" strokeLinecap="round" />
                  <line x1="0" y1="34" x2="4.5" y2="34" stroke="#B8860B" strokeWidth="3.4" strokeLinecap="round" />
                </g>

                <g transform={`translate(4, 173) rotate(${armAngleA.toFixed(1)})`}>
                  <line x1="0" y1="0" x2="0" y2="21" stroke="#C59B27" strokeWidth="3.5" strokeLinecap="round" />
                </g>
              </g>
            );
          })}
        </g>

        {/* Luxury EVENTALOGY Hospitality Coach */}
        <g transform={`translate(${coachBaseX.toFixed(1)}, 94)`}>
          <path
            d="M14 14 H268 C286 14 294 26 296 46 L298 92 C298 98 293 102 286 102 H14 C6 102 2 96 2 88 V26 C2 19 7 14 14 14 Z"
            fill="#141518"
            stroke="#D4AF37"
            strokeWidth="1.8"
          />
          <rect x="44" y="9" width="180" height="5" rx="2.5" fill="#18181B" stroke="#D4AF37" strokeWidth="1" />
          <path
            d="M16 26 H276 C282 26 286 30 287 40 L288 52 H16 Z"
            fill="#23262E"
            stroke="#D4AF37"
            strokeWidth="1"
          />

          {boardPhase > 0.25 && (
            <g>
              {[38, 72, 106, 140, 174].map((sx, idx) =>
                boardPhase > 0.25 + idx * 0.14 ? (
                  <g key={sx} transform={`translate(${sx}, 34)`}>
                    <circle cx="0" cy="4" r="3.8" fill="#D4AF37" />
                    <path d="M-5 17 C-5 10 5 10 5 17 Z" fill="#D4AF37" />
                  </g>
                ) : null
              )}
            </g>
          )}

          <text
            x="112"
            y="78"
            textAnchor="middle"
            fontSize="16"
            fontWeight="700"
            letterSpacing="4.5"
            fill="#D4AF37"
          >
            EVENTALOGY
          </text>

          <rect x="194" y="42" width="24" height="58" rx="3" fill="#0B0C0E" stroke="#D4AF37" strokeWidth="1.1" />
          {doorOpenT > 0.05 && (
            <ellipse cx="206" cy="75" rx={28 * doorOpenT} ry={36 * doorOpenT} fill="url(#evBgDoorGlow)" />
          )}
          <rect
            x={(194 + doorOpenT * 21).toFixed(1)}
            y="43"
            width="22"
            height="56"
            rx="2"
            fill="#1D2026"
            stroke="#D4AF37"
            strokeWidth="1"
            opacity={1 - doorOpenT * 0.35}
          />

          <polygon
            points="296,76 355,66 355,98 296,86"
            fill="#FDE68A"
            fillOpacity={0.18 + coachArriveT * 0.25}
          />
          <circle cx="293" cy="81" r="3.2" fill="#FDE68A" />

          {[62, 246].map((wx) => (
            <g key={wx} transform={`translate(${wx}, 101)`}>
              <circle cx="0" cy="0" r="16" fill="#0E0F12" stroke="#D4AF37" strokeWidth="1.6" />
              <circle cx="0" cy="0" r="9.5" fill="#1E2026" stroke="#D4AF37" strokeWidth="1" />
              <g transform={`rotate(${wheelAngleDeg.toFixed(1)})`}>
                <line x1="-8" y1="0" x2="8" y2="0" stroke="#D4AF37" strokeWidth="1.3" />
                <line x1="0" y1="-8" x2="0" y2="8" stroke="#D4AF37" strokeWidth="1.3" />
              </g>
              <circle cx="0" cy="0" r="2.8" fill="#D4AF37" />
            </g>
          ))}
        </g>
      </svg>
    </div>
  );
}
