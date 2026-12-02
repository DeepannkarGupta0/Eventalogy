"use client";

import { useEffect, useRef, useState } from "react";

interface PersonSpec {
  id: number;
  startX: number;
  gatherX: number;
  boardDelay: number; // 0..0.22 within boarding phase
  heightScale: number;
  isWoman: boolean;
  phaseOffset: number;
}

const GUESTS: PersonSpec[] = [
  { id: 1, startX: 110, gatherX: 350, boardDelay: 0.0, heightScale: 1.0, isWoman: false, phaseOffset: 0 },
  { id: 2, startX: 190, gatherX: 382, boardDelay: 0.12, heightScale: 0.94, isWoman: true, phaseOffset: 1.4 },
  { id: 3, startX: 540, gatherX: 416, boardDelay: 0.24, heightScale: 1.02, isWoman: false, phaseOffset: 2.6 },
  { id: 4, startX: 620, gatherX: 448, boardDelay: 0.36, heightScale: 0.96, isWoman: true, phaseOffset: 0.7 },
  { id: 5, startX: 700, gatherX: 480, boardDelay: 0.48, heightScale: 0.99, isWoman: false, phaseOffset: 3.5 },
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
  const [frame, setFrame] = useState({ scroll: 0, time: 0 });
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    const start = performance.now();

    const tick = (now: number) => {
      const time = (now - start) / 1000;
      const scrollRange = Math.max(900, window.innerHeight * 1.9);
      const scroll = clamp01(window.scrollY / scrollRange);
      setFrame({ scroll, time });
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  // Blend continuous subtle idle time so people visibly gather even before scrolling,
  // while scroll smoothly drives the 4-stage story (0..1):
  // 0.00 - 0.24: Guests walk & gather under subtle celebration string lights
  // 0.24 - 0.48: Luxury EVENTALOGY coach glides in smoothly from the left
  // 0.48 - 0.72: Door opens (gold glow), guests walk step-by-step & board inside
  // 0.72 - 1.00: Door closes, coach drives right to the glowing Heritage Venue Arch
  const p = clamp01(frame.scroll + Math.min(0.14, frame.time * 0.035) * (1 - frame.scroll));

  // Phases
  const gatherT = easeInOut(p / 0.24);
  const coachArriveT = easeInOut((p - 0.22) / 0.24);
  const doorOpenT =
    p < 0.46
      ? 0
      : p < 0.72
      ? easeInOut(Math.min(1, (p - 0.46) / 0.06))
      : Math.max(0, 1 - easeInOut((p - 0.72) / 0.06));
  const boardPhase = clamp01((p - 0.48) / 0.24);
  const driveAwayT = easeInOut((p - 0.75) / 0.25);

  // Coach horizontal X & suspension bounce
  const coachBaseX = p < 0.74 ? lerp(-340, 290, coachArriveT) : lerp(290, 885, driveAwayT);
  const isCoachMoving = (p > 0.22 && p < 0.46) || (p > 0.75 && p < 0.99);
  const wheelAngleDeg = (coachBaseX * 2.4) % 360;
  const coachBounceY = isCoachMoving ? Math.sin(frame.time * 16) * 0.9 : 0;

  // Coach door center in SVG coordinates
  const doorWorldX = coachBaseX + 206;

  // Venue arch glow intensifies as coach approaches it
  const venueGlow = 0.25 + driveAwayT * 0.75;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-0 h-[34vh] min-h-[210px] max-h-[340px] overflow-hidden select-none opacity-[0.26] sm:opacity-[0.32]"
    >
      {/* Top feather mask so editorial text stays crisp */}
      <div className="absolute inset-0 bg-gradient-to-b from-[#FAF8F5] via-transparent to-transparent z-10 h-20" />

      <svg
        viewBox="0 0 1440 280"
        preserveAspectRatio="xMidYMax slice"
        className="w-full h-full"
      >
        <defs>
          <linearGradient id="evRoadGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#D4AF37" stopOpacity="0.1" />
            <stop offset="50%" stopColor="#B8860B" stopOpacity="0.85" />
            <stop offset="100%" stopColor="#D4AF37" stopOpacity="0.9" />
          </linearGradient>
          <radialGradient id="evDoorGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FDE68A" stopOpacity="0.85" />
            <stop offset="100%" stopColor="#D4AF37" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="evVenueGlow" cx="50%" cy="60%" r="55%">
            <stop offset="0%" stopColor="#FDE68A" stopOpacity="0.65" />
            <stop offset="100%" stopColor="#D4AF37" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Subtle Festive String Lights / Event Impression in Distance */}
        <path
          d="M 80 55 Q 240 85 400 58 T 720 62 T 1040 52"
          fill="none"
          stroke="#D4AF37"
          strokeWidth="0.9"
          strokeOpacity="0.45"
        />
        {[140, 210, 280, 350, 440, 520, 600, 680, 780, 860, 940].map((lx, idx) => {
          const shimmer = 0.4 + 0.6 * Math.abs(Math.sin(frame.time * 2.1 + idx));
          return (
            <circle
              key={lx}
              cx={lx}
              cy={62 + (idx % 3) * 4}
              r={2.2}
              fill="#D4AF37"
              fillOpacity={0.35 + shimmer * 0.5}
            />
          );
        })}

        {/* Floating Event Ambiance Sparks */}
        {[
          { x: 340, y: 120, s: 1.1 },
          { x: 520, y: 95, s: 0.9 },
          { x: 1120, y: 92, s: 1.3 },
          { x: 1235, y: 78, s: 1.2 },
          { x: 1320, y: 110, s: 1.0 },
        ].map((sp, i) => {
          const floatY = Math.sin(frame.time * 1.8 + i * 1.3) * 5;
          return (
            <circle
              key={i}
              cx={sp.x}
              cy={sp.y + floatY}
              r={2.2 * sp.s}
              fill="#D4AF37"
              fillOpacity={0.35 + 0.4 * Math.abs(Math.cos(frame.time * 1.4 + i))}
            />
          );
        })}

        {/* Ground Horizon & Gold Event Pathway */}
        <line x1="0" y1="236" x2="1440" y2="236" stroke="#18181B" strokeWidth="1" strokeOpacity="0.2" />
        <line x1="0" y1="238" x2="1440" y2="238" stroke="url(#evRoadGrad)" strokeWidth="2.2" />
        <line
          x1="0"
          y1="244"
          x2="1440"
          y2="244"
          stroke="#B8860B"
          strokeWidth="0.9"
          strokeDasharray="10 12"
          strokeOpacity="0.4"
        />

        {/* Destination Heritage Palace & Celebration Arch (Right Side) */}
        <g transform="translate(1155, 58)">
          <ellipse cx="115" cy="145" rx="115" ry="70" fill="url(#evVenueGlow)" opacity={venueGlow} />
          {/* Architectural Domes & Pillars */}
          <path
            d="M20 178 V88 H210 V178"
            fill="none"
            stroke="#18181B"
            strokeWidth="2"
            strokeOpacity="0.7"
          />
          <rect x="28" y="96" width="32" height="82" fill="none" stroke="#18181B" strokeWidth="1.5" strokeOpacity="0.55" />
          <rect x="170" y="96" width="32" height="82" fill="none" stroke="#18181B" strokeWidth="1.5" strokeOpacity="0.55" />
          {/* Grand Center Arch */}
          <path
            d="M78 178 V124 C78 96 152 96 152 124 V178"
            fill="#FDE68A"
            fillOpacity={0.14 + driveAwayT * 0.25}
            stroke="#B8860B"
            strokeWidth="2.2"
          />
          {/* Top Pavilion Crown */}
          <path d="M55 88 C68 58 162 58 175 88" fill="none" stroke="#B8860B" strokeWidth="2" />
          <line x1="115" y1="42" x2="115" y2="62" stroke="#D4AF37" strokeWidth="2" />
          <circle cx="115" cy="40" r="3.5" fill="#D4AF37" />
          {/* Hanging Chandelier / Toran inside Arch */}
          <path d="M84 108 Q115 124 146 108" fill="none" stroke="#D4AF37" strokeWidth="1.4" />
          <circle cx="115" cy="122" r="3" fill="#D4AF37" fillOpacity={0.6 + 0.4 * Math.sin(frame.time * 3)} />
        </g>

        {/* Articulated People: Walking, Gathering & Boarding */}
        <g>
          {GUESTS.map((person) => {
            // Walk from startX to gatherX during Phase 1, then walk to doorWorldX during Phase 3
            const personBoardProgress = clamp01((boardPhase - person.boardDelay) / 0.42);
            const isBoarded = personBoardProgress >= 0.96;

            let x = person.startX;
            let walkingSpeed = 0;

            if (boardPhase <= person.boardDelay) {
              x = lerp(person.startX, person.gatherX, gatherT);
              walkingSpeed = gatherT > 0.02 && gatherT < 0.97 ? 1 : 0.25;
            } else {
              x = lerp(person.gatherX, doorWorldX, easeInOut(personBoardProgress));
              walkingSpeed = 1.25;
            }

            if (isBoarded) return null;

            // Smooth kinematic leg & arm stride cycle driven by time + displacement
            const cycle = frame.time * 6.5 * walkingSpeed + x * 0.14 + person.phaseOffset;
            const stride = Math.sin(cycle);
            const kneeLiftA = Math.max(0, Math.cos(cycle)) * 8 * walkingSpeed;
            const kneeLiftB = Math.max(0, -Math.cos(cycle)) * 8 * walkingSpeed;

            const hipY = 198;
            const legLen = 36;
            const legAngleA = stride * 24 * (walkingSpeed > 0.3 ? 1 : 0.35);
            const legAngleB = -stride * 24 * (walkingSpeed > 0.3 ? 1 : 0.35);
            const armAngleA = -stride * 18 * (walkingSpeed > 0.3 ? 1 : 0.25);
            const armAngleB = stride * 18 * (walkingSpeed > 0.3 ? 1 : 0.25);
            const bobY = Math.abs(Math.sin(cycle)) * -2.5 * (walkingSpeed > 0.3 ? 1 : 0.2);

            const opacity = personBoardProgress > 0.78 ? 1 - (personBoardProgress - 0.78) / 0.2 : 1;

            return (
              <g
                key={person.id}
                transform={`translate(${x.toFixed(1)}, ${bobY.toFixed(1)}) scale(${person.heightScale})`}
                opacity={opacity}
              >
                {/* Back Leg */}
                <g transform={`translate(-2, ${hipY}) rotate(${legAngleB.toFixed(1)})`}>
                  <line x1="0" y1="0" x2="0" y2={legLen - kneeLiftB * 0.3} stroke="#18181B" strokeWidth="4.2" strokeLinecap="round" />
                  <line x1="0" y1={legLen - kneeLiftB * 0.3} x2="5" y2={legLen - kneeLiftB * 0.3} stroke="#18181B" strokeWidth="3.2" strokeLinecap="round" />
                </g>

                {/* Back Arm */}
                <g transform={`translate(-3, 173) rotate(${armAngleB.toFixed(1)})`}>
                  <line x1="0" y1="0" x2="0" y2="22" stroke="#27272A" strokeWidth="3.4" strokeLinecap="round" />
                </g>

                {/* Torso / Evening Attire Silhouette */}
                {person.isWoman ? (
                  <path
                    d="M-6 170 L6 170 L9 204 L-9 204 Z"
                    fill="#18181B"
                    stroke="#D4AF37"
                    strokeWidth="0.9"
                  />
                ) : (
                  <rect
                    x="-6.5"
                    y="169"
                    width="13"
                    height="30"
                    rx="3.5"
                    fill="#18181B"
                    stroke="#D4AF37"
                    strokeWidth="0.8"
                  />
                )}

                {/* Head */}
                <circle cx="0" cy="160" r="5.6" fill="#18181B" />
                <path d="M-2.5 170 L0 176 L2.5 170" fill="none" stroke="#D4AF37" strokeWidth="1" />

                {/* Front Leg */}
                <g transform={`translate(2.5, ${hipY}) rotate(${legAngleA.toFixed(1)})`}>
                  <line x1="0" y1="0" x2="0" y2={legLen - kneeLiftA * 0.3} stroke="#18181B" strokeWidth="4.4" strokeLinecap="round" />
                  <line x1="0" y1={legLen - kneeLiftA * 0.3} x2="5" y2={legLen - kneeLiftA * 0.3} stroke="#18181B" strokeWidth="3.4" strokeLinecap="round" />
                </g>

                {/* Front Arm */}
                <g transform={`translate(4, 173) rotate(${armAngleA.toFixed(1)})`}>
                  <line x1="0" y1="0" x2="0" y2="22" stroke="#18181B" strokeWidth="3.5" strokeLinecap="round" />
                </g>
              </g>
            );
          })}
        </g>

        {/* Luxury EVENTALOGY Hospitality Coach */}
        <g transform={`translate(${coachBaseX.toFixed(1)}, ${(124 + coachBounceY).toFixed(1)})`}>
          {/* Ground Shadow */}
          <ellipse cx="145" cy="113" rx="140" ry="5" fill="#18181B" fillOpacity="0.22" />

          {/* Main Coach Body */}
          <path
            d="M14 14 H268 C286 14 294 26 296 46 L298 92 C298 98 293 102 286 102 H14 C6 102 2 96 2 88 V26 C2 19 7 14 14 14 Z"
            fill="#141518"
            stroke="#D4AF37"
            strokeWidth="1.6"
          />

          {/* Gold Roof Specular Trim */}
          <rect x="44" y="9" width="180" height="5" rx="2.5" fill="#18181B" stroke="#D4AF37" strokeWidth="1" />
          <line x1="16" y1="18" x2="278" y2="18" stroke="#FDE68A" strokeWidth="0.9" strokeOpacity="0.6" />

          {/* Panoramic Tinted Windows */}
          <path
            d="M16 26 H276 C282 26 286 30 287 40 L288 52 H16 Z"
            fill="#23262E"
            stroke="#D4AF37"
            strokeWidth="0.9"
            strokeOpacity="0.65"
          />

          {/* Subtle Seated Guest Silhouettes Visible Inside Windows After Boarding */}
          {boardPhase > 0.2 && (
            <g opacity={Math.min(0.85, boardPhase)}>
              {[38, 72, 106, 140, 174].map((sx, idx) => (
                boardPhase > idx * 0.16 && (
                  <g key={sx} transform={`translate(${sx}, 34)`}>
                    <circle cx="0" cy="4" r="3.8" fill="#D4AF37" fillOpacity="0.7" />
                    <path d="M-5 17 C-5 10 5 10 5 17 Z" fill="#D4AF37" fillOpacity="0.55" />
                  </g>
                )
              ))}
            </g>
          )}

          {/* Brand Wordmark on Coach Side */}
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

          {/* Coach Doorway & Sliding Door */}
          <rect x="194" y="42" width="24" height="58" rx="3" fill="#0B0C0E" stroke="#D4AF37" strokeWidth="1" />
          {doorOpenT > 0.05 && (
            <ellipse
              cx="206"
              cy="75"
              rx={28 * doorOpenT}
              ry={36 * doorOpenT}
              fill="url(#evDoorGlow)"
            />
          )}
          {/* Sliding Door Panel */}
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

          {/* Warm Headlight Beam */}
          <polygon
            points="296,76 355,66 355,98 296,86"
            fill="#FDE68A"
            fillOpacity={0.12 + coachArriveT * 0.16}
          />
          <circle cx="293" cy="81" r="3.2" fill="#FDE68A" />

          {/* Spinning Front & Rear Wheels */}
          {[62, 246].map((wx) => (
            <g key={wx} transform={`translate(${wx}, 101)`}>
              <circle cx="0" cy="0" r="16" fill="#0E0F12" stroke="#D4AF37" strokeWidth="1.5" />
              <circle cx="0" cy="0" r="9.5" fill="#1E2026" stroke="#D4AF37" strokeWidth="0.9" />
              <g transform={`rotate(${wheelAngleDeg.toFixed(1)})`}>
                <line x1="-8" y1="0" x2="8" y2="0" stroke="#D4AF37" strokeWidth="1.1" />
                <line x1="0" y1="-8" x2="0" y2="8" stroke="#D4AF37" strokeWidth="1.1" />
              </g>
              <circle cx="0" cy="0" r="2.8" fill="#D4AF37" />
            </g>
          ))}
        </g>
      </svg>
    </div>
  );
}
