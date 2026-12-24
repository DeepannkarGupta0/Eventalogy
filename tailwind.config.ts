import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        background: "#F7F3EC",
        surface: "#FFFFFF",
        surfaceElevated: "#F1EBDF",
        surfaceWarm: "#FCF9F4",
        borderLight: "#E7DFD0",
        textPrimary: "#111114",
        textSecondary: "#53535E",
        textMuted: "#7A7A86",
        ink: {
          DEFAULT: "#111114",
          soft: "#1B1B22",
          muted: "#2A2A33",
        },
        accent: {
          DEFAULT: "#F25F3A",
          dark: "#C2410C",
          light: "#FFF0EA",
          amber: "#F59E0B",
          magenta: "#C026D3",
          violet: "#7C3AED",
        },
        brand: {
          gold: "#C59B27",
          goldDark: "#996515",
          goldBright: "#D4AF37",
          goldLight: "#FBF3DE",
          goldCream: "#FFF9E6",
          emerald: "#059669",
          emeraldLight: "#ECFDF5",
        },
      },
      fontFamily: {
        outfit: ["var(--font-outfit)", "Outfit", "system-ui", "sans-serif"],
        sora: ["var(--font-sora)", "Sora", "system-ui", "sans-serif"],
        display: ["var(--font-sora)", "Sora", "system-ui", "sans-serif"],
        // Legacy heading class now uses the bold event-tech display face.
        playfair: ["var(--font-sora)", "Sora", "system-ui", "sans-serif"],
        sans: ["var(--font-outfit)", "Outfit", "system-ui", "sans-serif"],
      },
      boxShadow: {
        soft: "0 10px 40px -12px rgba(17, 17, 20, 0.12)",
        card: "0 18px 50px -24px rgba(17, 17, 20, 0.25)",
        glow: "0 0 60px -12px rgba(242, 95, 58, 0.55)",
      },
      borderRadius: {
        "4xl": "2rem",
      },
      keyframes: {
        marquee: {
          "0%": { transform: "translateX(0)" },
          "100%": { transform: "translateX(-50%)" },
        },
        float: {
          "0%, 100%": { transform: "translateY(0)" },
          "50%": { transform: "translateY(-8px)" },
        },
      },
      animation: {
        marquee: "marquee 38s linear infinite",
        float: "float 6s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};
export default config;
