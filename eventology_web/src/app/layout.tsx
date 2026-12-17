import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-sans",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Eventology — Corporate Event Production & AI Connectors",
  description:
    "Corporate event production, engineered in minutes. Connect Eventology MCP & Skills to Antigravity, Gemini, Claude, Cursor, OpenCode, Kimi, MiniMax, WhatsApp, and Instagram.",
  metadataBase: new URL("https://eventologyweb.vercel.app"),
  openGraph: {
    title: "Eventology — Corporate Event Production, Engineered in Minutes",
    description:
      "Search verified venues and crews, validate NBC 2016 spatial egress, and generate client-ready quotes from Studio or your AI workspace.",
    url: "https://eventologyweb.vercel.app",
    siteName: "Eventology",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} ${jetbrainsMono.variable}`}>
      <body className="min-h-screen bg-midnight font-sans text-text-primary antialiased">
        {children}
      </body>
    </html>
  );
}
