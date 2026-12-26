"use client";

import { useEffect, useRef, useState } from "react";
import { animate, motion, useInView } from "framer-motion";

const EASE = [0.22, 1, 0.36, 1] as const;

export function Reveal({
  children,
  delay = 0,
  y = 20,
  className = "",
}: {
  children: React.ReactNode;
  delay?: number;
  y?: number;
  className?: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.16 }}
      transition={{ duration: 0.55, delay, ease: EASE }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function CountUpNumber({
  value,
  fallback,
}: {
  value: number;
  fallback: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.5 });
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    if (!inView || value <= 0) return;
    const controls = animate(0, value, {
      duration: 1.15,
      ease: EASE,
      onUpdate: (latest) => setDisplay(Math.round(latest)),
    });
    return () => controls.stop();
  }, [inView, value]);

  if (value <= 0) return <span ref={ref}>{fallback}</span>;

  return (
    <span ref={ref} className="tabular-nums">
      {display.toLocaleString("en-IN")}
    </span>
  );
}

export function AnimatedBar({
  width,
  className = "",
  delay = 0,
}: {
  width: string;
  className?: string;
  delay?: number;
}) {
  return (
    <motion.div
      initial={{ width: "0%" }}
      whileInView={{ width }}
      viewport={{ once: true, amount: 0.4 }}
      transition={{ duration: 0.9, delay, ease: EASE }}
      className={className}
    />
  );
}
