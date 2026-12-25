import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Eventalogy has moved",
  description: "Eventalogy releases, MCP setup and AI client configs now live on the main Eventalogy website.",
  robots: { index: false, follow: true },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen">{children}</body>
    </html>
  );
}
