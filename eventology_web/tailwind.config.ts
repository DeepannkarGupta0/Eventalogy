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
        midnight: "#070709",
        surface: "#141416",
        "surface-2": "#1F1F22",
        "text-primary": "#F9FAFB",
        "text-secondary": "#9CA3AF",
        gold: "#FFD700",
        champagne: "#FFF0A8",
      },
      borderColor: {
        hairline: "rgba(255, 255, 255, 0.10)",
        "hairline-strong": "rgba(255, 255, 255, 0.18)",
      },
      fontFamily: {
        sans: ["var(--font-sans)", "Inter", "Plus Jakarta Sans", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "SFMono-Regular", "monospace"],
      },
      transitionTimingFunction: {
        editorial: "cubic-bezier(0.22, 1, 0.36, 1)",
      },
    },
  },
  plugins: [],
};

export default config;
