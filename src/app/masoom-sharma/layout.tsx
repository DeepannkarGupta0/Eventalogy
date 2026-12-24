import type { Metadata } from "next";
import "./masoom-sharma.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://eventology-website.vercel.app"),
  title: "Masoom Sharma Live in Raipur — 26 Dec 2026 | Eventalogy",
  description:
    "Masoom Sharma Live at Hotel Hukam's Lalit Mahal, Raipur. Saturday, 26 December 2026 at 6:00 PM IST. Passes from ₹1,299.",
  openGraph: {
    title: "Masoom Sharma Live in Raipur — 26 Dec 2026",
    description:
      "JM Events presents FIRST: Masoom Sharma Live at Hotel Hukam's Lalit Mahal, Raipur. Gates open 6:00 PM IST. Passes from ₹1,299.",
    url: "https://eventology-website.vercel.app/masoom-sharma",
    images: [{ url: "/masoom-sharma/poster.webp", width: 1200, height: 1500, alt: "Masoom Sharma Live in Raipur" }],
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Masoom Sharma Live in Raipur — 26 Dec 2026",
    description:
      "JM Events presents FIRST: Masoom Sharma Live at Hotel Hukam's Lalit Mahal, Raipur. Gates open 6:00 PM IST. Passes from ₹1,299.",
    images: ["/masoom-sharma/poster.webp"],
  },
};

export default function MasoomSharmaLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="ms-editorial min-h-screen bg-[#FAF8F5] text-[#141413] antialiased selection:bg-[#141413] selection:text-[#FAF8F5]">
      {children}
    </div>
  );
}
