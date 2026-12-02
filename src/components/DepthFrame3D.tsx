"use client";

import { useState, type ReactNode } from "react";

interface DepthFrame3DProps {
  children: ReactNode;
  className?: string;
  specularRim?: boolean;
  maxTiltDeg?: number;
}

export default function DepthFrame3D({
  children,
  className = "",
  specularRim = true,
  maxTiltDeg = 4,
}: DepthFrame3DProps) {
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, hovered: false });

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({
      rx: Number((-py * maxTiltDeg * 2).toFixed(2)),
      ry: Number((px * maxTiltDeg * 2).toFixed(2)),
      hovered: true,
    });
  };

  const handleMouseLeave = () => {
    setTilt({ rx: 0, ry: 0, hovered: false });
  };

  return (
    <div
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={{ perspective: "1400px" }}
      className={`relative ${className}`}
    >
      <div
        style={{
          transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) translateZ(0)`,
          transition: tilt.hovered
            ? "transform 120ms ease-out, box-shadow 250ms ease-out"
            : "transform 700ms cubic-bezier(0.16, 1, 0.3, 1), box-shadow 500ms ease-out",
          transformStyle: "preserve-3d",
          boxShadow: tilt.hovered
            ? "0 4px 12px rgba(24,24,27,0.08), 0 36px 80px -20px rgba(24,24,27,0.22)"
            : "0 2px 6px rgba(24,24,27,0.05), 0 24px 60px -24px rgba(24,24,27,0.16)",
        }}
        className="relative rounded-3xl will-change-transform"
      >
        {specularRim && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-6 top-0 z-20 h-[1.5px] rounded-full bg-gradient-to-r from-transparent via-[#D4AF37]/80 to-transparent"
          />
        )}
        {children}
      </div>
    </div>
  );
}
