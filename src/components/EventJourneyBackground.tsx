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
  { id: 1, gatherX: 345, boardDelay: 0.0, heightScale: 1.0, isWoman: false, phaseOffset: 0 },
  { id: 2, gatherX: 380, boardDelay: 0.14, heightScale: 0.94, isWoman: true, phaseOffset: 1.3 },
  { id: 3, gatherX: 416, boardDelay: 0.28, heightScale: 1.02, isWoman: false, phaseOffset: 2.5 },
  { id: 4, gatherX: 452, boardDelay: 0.42, heightScale: 0.96, isWoman: true, phaseOffset: 0.8 },
  { id: 5, gatherX: 488, boardDelay: 0.56, heightScale: 0.99, isWoman: false, phaseOffset: 3.4 },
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

interface EventJourneyStageProps {
  /** Normalized 0..1 progress driven strictly by scroll/chapter (no idle jitter) */
  progress: number;
}

export default function EventJourneyStage({ progress }: EventJourneyStageProps) {
  const p = clamp01(progress);

  // Clean scroll-driven phases (zero continuous walking at rest):
  // 0.00 - 0.25: Guests stand calmly gathered under warm festive lights
  // 0.25 - 0.50: Sleek EVENTALOGY coach glides into the center from left
  // 0.50 - 0.78: Golden doorway opens; each guest's legs animate smoothly as they walk into the coach
  // 0.78 - 1.00: Door closes; coach rides smoothly across to the Heritage Celebration Arch
  const coachArriveT = easeInOut((p - 0.22) / 0.26);
  const doorOpenT =
    p < 0.46
      ? 0
      : p < 0.76
      ? easeInOut(Math.min(1, (p - 0.46) / 0.07))
      : Math.max(0, 1 - easeInOut((p - 0.76) / 0.06));
  const boardPhase = clamp01((p - 0.48) / 0.28);
  const driveAwayT = easeInOut((p - 0.78) / 0.22);

  // Coach X across the 1120px centered stage
  const coachBaseX = p < 0.77 ? lerp(-330, 210, coachArriveT) : lerp(210, 625, driveAwayT);
  const wheelAngleDeg = (coachBaseX * 2.5) % 360;
  const doorWorldX = coachBaseX + 206;
  const venueGlow = 0.25 + driveAwayT * 0.75;

  const [reducedMotion, setReducedMotion] = useState(false);
  useEffect(() => {
    setReducedMotion(window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false);
  }, []);

  return (
    <div className="relative w-full rounded-2xl border border-[#E5DEC9] bg-[#FAF8F5] overflow-hidden shadow-inner">
      <svg
        viewBox="0 0 1120 220"
        preserveAspectRatio="xMidYMid meet"
        className="w-full h-40 sm:h-48 block"
        role="img"
        aria-label="Guests gathering, boarding the Eventalogy coach, and arriving at the event venue"
      >
        <defs>
          <linearGradient id="evStageRoad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#D4AF37" stopOpacity="0.15" />
            <stop offset="50%" stopColor="#B8860B" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#D4AF37" stopOpacity="0.95" />
          </linearGradient>
          <radialGradient id="evStageDoorGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FDE68A" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#D4AF37" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="evStageVenueGlow" cx="50%" cy="60%" r="55%">
            <stop offset="0%" stopColor="#FDE68A" stopOpacity="0.7" />
            <stop offset="100%" stopColor="#D4AF37" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Subtle Festive String Lights Overhead */}
        <path
          d="M 40 28 Q 220 52 400 30 T 760 32 T 1080 26"
          fill="none"
          stroke="#D4AF37"
          strokeWidth="1"
          strokeOpacity="0.55"
        />
        {[110, 190, 270, 350, 440, 520, 600, 680, 770, 850, 930].map((lx, idx) => (
          <circle
            key={lx}
            cx={lx}
            cy={34 + (idx % 3) * 4}
            r={2.5}
            fill="#D4AF37"
            fillOpacity={0.75}
          />
        ))}

        {/* Ground Horizon & Gold Pathway */}
        <line x1="24" y1="186" x2="1096" y2="186" stroke="#18181B" strokeWidth="1" strokeOpacity="0.15" />
        <line x1="24" y1="188" x2="1096" y2="188" stroke="url(#evStageRoad)" strokeWidth="2.4" />
        <line
          x1="24"
          y1="194"
          x2="1096"
          y2="194"
          stroke="#B8860B"
          strokeWidth="0.9"
          strokeDasharray="10 12"
          strokeOpacity="0.45"
        />

        {/* Heritage Palace Celebration Arch (Right Side) */}
        <g transform="translate(885, 36)">
          <ellipse cx="98" cy="122" rx="98" ry="56" fill="url(#evStageVenueGlow)" opacity={venueGlow} />
          <path d="M18 150 V72 H178 V150" fill="none" stroke="#18181B" strokeWidth="2" />
          <rect x="25" y="80" width="26" height="70" fill="none" stroke="#18181B" strokeWidth="1.4" strokeOpacity="0.65" />
          <rect x="145" y="80" width="26" height="70" fill="none" stroke="#18181B" strokeWidth="1.4" strokeOpacity="0.65" />
          <path
            d="M66 150 V106 C66 80 130 80 130 106 V150"
            fill="#FDE68A"
            fillOpacity={0.22 + driveAwayT * 0.35}
            stroke="#B8860B"
            strokeWidth="2.2"
          />
          <path d="M46 72 C58 46 138 46 150 72" fill="none" stroke="#B8860B" strokeWidth="2" />
          <line x1="98" y1="32" x2="98" y2="48" stroke="#D4AF37" strokeWidth="2" />
          <circle cx="98" cy="30" r="3" fill="#D4AF37" />
          <path d="M72 94 Q98 108 124 94" fill="none" stroke="#D4AF37" strokeWidth="1.4" />
        </g>

        {/* Guests: Completely Still at Rest; Legs Walk ONLY When Moving Into Coach */}
        <g>
          {GUESTS.map((person) => {
            const personBoardProgress = clamp01((boardPhase - person.boardDelay) / 0.4);
            const isWalking = !reducedMotion && personBoardProgress > 0.01 && personBoardProgress < 0.97;
            const isBoarded = personBoardProgress >= 0.97;

            if (isBoarded) return null;

            const x = isWalking
              ? lerp(person.gatherX, doorWorldX, easeInOut(personBoardProgress))
              : person.gatherX;

            // Stride driven purely by displacement distance (0 when stationary!)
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
                transform={`translate(${x.toFixed(1)}, ${(bobY - 48).toFixed(1)}) scale(${person.heightScale})`}
                opacity={opacity}
              >
                {/* Back Leg */}
                <g transform={`translate(-2, 198) rotate(${legAngleB.toFixed(1)})`}>
                  <line x1="0" y1="0" x2="0" y2="34" stroke="#18181B" strokeWidth="4" strokeLinecap="round" />
                  <line x1="0" y1="34" x2="4.5" y2="34" stroke="#18181B" strokeWidth="3" strokeLinecap="round" />
                </g>

                {/* Back Arm */}
                <g transform={`translate(-3, 173) rotate(${armAngleB.toFixed(1)})`}>
                  <line x1="0" y1="0" x2="0" y2="21" stroke="#27272A" strokeWidth="3.2" strokeLinecap="round" />
                </g>

                {/* Torso / Formal Event Attire */}
                {person.isWoman ? (
                  <path d="M-6 170 L6 170 L9 203 L-9 203 Z" fill="#18181B" stroke="#D4AF37" strokeWidth="0.9" />
                ) : (
                  <rect x="-6.5" y="169" width="13" height="29" rx="3.5" fill="#18181B" stroke="#D4AF37" strokeWidth="0.8" />
                )}

                {/* Head */}
                <circle cx="0" cy="160" r="5.5" fill="#18181B" />
                <path d="M-2.2 170 L0 175 L2.2 170" fill="none" stroke="#D4AF37" strokeWidth="1" />

                {/* Front Leg */}
                <g transform={`translate(2.5, 198) rotate(${legAngleA.toFixed(1)})`}>
                  <line x1="0" y1="0" x2="0" y2="34" stroke="#18181B" strokeWidth="4.2" strokeLinecap="round" />
                  <line x1="0" y1="34" x2="4.5" y2="34" stroke="#18181B" strokeWidth="3.2" strokeLinecap="round" />
                </g>

                {/* Front Arm */}
                <g transform={`translate(4, 173) rotate(${armAngleA.toFixed(1)})`}>
                  <line x1="0" y1="0" x2="0" y2="21" stroke="#18181B" strokeWidth="3.4" strokeLinecap="round" />
                </g>
              </g>
            );
          })}
        </g>

        {/* Luxury EVENTALOGY Hospitality Coach */}
        <g transform={`translate(${coachBaseX.toFixed(1)}, 76)`}>
          <ellipse cx="145" cy="112" rx="138" ry="4.5" fill="#18181B" fillOpacity="0.2" />

          {/* Main Body */}
          <path
            d="M14 14 H268 C286 14 294 26 296 46 L298 92 C298 98 293 102 286 102 H14 C6 102 2 96 2 88 V26 C2 19 7 14 14 14 Z"
            fill="#141518"
            stroke="#D4AF37"
            strokeWidth="1.6"
          />

          <rect x="44" y="9" width="180" height="5" rx="2.5" fill="#18181B" stroke="#D4AF37" strokeWidth="1" />
          <line x1="16" y1="18" x2="278" y2="18" stroke="#FDE68A" strokeWidth="0.9" strokeOpacity="0.65" />

          {/* Windows */}
          <path
            d="M16 26 H276 C282 26 286 30 287 40 L288 52 H16 Z"
            fill="#23262E"
            stroke="#D4AF37"
            strokeWidth="0.9"
            strokeOpacity="0.7"
          />

          {/* Seated Passengers Appearing as Each Guest Boards */}
          {boardPhase > 0.25 && (
            <g>
              {[38, 72, 106, 140, 174].map((sx, idx) =>
                boardPhase > 0.25 + idx * 0.14 ? (
                  <g key={sx} transform={`translate(${sx}, 34)`}>
                    <circle cx="0" cy="4" r="3.8" fill="#D4AF37" fillOpacity="0.85" />
                    <path d="M-5 17 C-5 10 5 10 5 17 Z" fill="#D4AF37" fillOpacity="0.7" />
                  </g>
                ) : null
              )}
            </g>
          )}

          {/* Brand Wordmark */}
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
          <line x1="34" y1="86" x2="184" y2="86" stroke="#D4AF37" strokeWidth="0.9" strokeOpacity="0.55" />

          {/* Sliding Door */}
          <rect x="194" y="42" width="24" height="58" rx="3" fill="#0B0C0E" stroke="#D4AF37" strokeWidth="1" />
          {doorOpenT > 0.05 && (
            <ellipse cx="206" cy="75" rx={28 * doorOpenT} ry={36 * doorOpenT} fill="url(#evStageDoorGlow)" />
          )}
          <rect
            x={(194 + doorOpenT * 21).toFixed(1)}
            y="43"
            width="22"
            height="56"
            rx="2"
            fill="#1D2026"
            stroke="#D4AF37"
            strokeWidth="0.9"
            opacity={1 - doorOpenT * 0.35}
          />

          {/* Headlight Beam */}
          <polygon
            points="296,76 355,66 355,98 296,86"
            fill="#FDE68A"
            fillOpacity={0.14 + coachArriveT * 0.2}
          />
          <circle cx="293" cy="81" r="3.2" fill="#FDE68A" />

          {/* Wheels */}
          {[62, 246].map((wx) => (
            <g key={wx} transform={`translate(${wx}, 101)`}>
              <circle cx="0" cy="0" r="16" fill="#0E0F12" stroke="#D4AF37" strokeWidth="1.5" />
              <circle cx="0" cy="0" r="9.5" fill="#1E2026" stroke="#D4AF37" strokeWidth="0.9" />
              <g transform={`rotate(${wheelAngleDeg.toFixed(1)})`}>
                <line x1="-8" y1="0" x2="8" y2="0" stroke="#D4AF37" strokeWidth="1.2" />
                <line x1="0" y1="-8" x2="0" y2="8" stroke="#D4AF37" strokeWidth="1.2" />
              </g>
              <circle cx="0" cy="0" r="2.8" fill="#D4AF37" />
            </g>
          ))}
        </g>
      </svg>
    </div>
  );
}
