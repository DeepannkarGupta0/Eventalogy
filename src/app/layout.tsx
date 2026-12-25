import { Suspense } from "react";
import type { Metadata } from "next";
import "./globals.css";
import AnalyticsProvider from "@/components/AnalyticsProvider";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import ConciergeBar from "@/components/ConciergeBar";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://eventalogy.com"),
  title: "Eventalogy | Event Venues, Vendors & Production Platform",
  description:
    "Plan weddings, corporate galas, concerts and celebrations with verified venues, production vendors, and a digital planning studio.",
  keywords: [
    "Eventalogy",
    "Eventalogy International",
    "luxury event planning",
    "destination wedding planners",
    "event venues India",
    "corporate event production",
    "event planning web app",
    "event milestone escrow",
  ],
  authors: [{ name: "Eventalogy International" }],
  icons: {
    icon: "/logo.png",
    apple: "/logo.png",
  },
  openGraph: {
    title: "Eventalogy | Event Venues, Vendors & Production Platform",
    description:
      "Verified venues, production partners, and milestone escrow for weddings, corporate summits, and live events across India.",
    url: process.env.NEXT_PUBLIC_SITE_URL || "https://eventalogy.com",
    siteName: "Eventalogy International",
    images: [
      {
        url: "https://images.unsplash.com/photo-1519741497674-611481863552?q=80&w=1200&auto=format&fit=crop",
        width: 1200,
        height: 630,
        alt: "Eventalogy International",
      },
    ],
    locale: "en_IN",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Eventalogy | Event Venues, Vendors & Production Platform",
    description:
      "Verified venues, production partners, and milestone escrow for weddings, corporate summits, and live events across India.",
    images: ["https://images.unsplash.com/photo-1519741497674-611481863552?q=80&w=1200&auto=format&fit=crop"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="light">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600;700;800;900&family=Sora:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
        <script async src="https://www.googletagmanager.com/gtag/js?id=G-1S2VP9J9WY" />
        <script
          dangerouslySetInnerHTML={{
            __html: `window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
gtag('consent', 'default', { analytics_storage: 'denied' });
gtag('config', 'G-1S2VP9J9WY');`,
          }}
        />
        <script
          dangerouslySetInnerHTML={{
            __html: `var _paq = window._paq = window._paq || [];
_paq.push(['requireConsent']);
_paq.push(['enableLinkTracking']);
(function() {
  var u="https://analytics.eventalogy.com/";
  _paq.push(['setTrackerUrl', u+'matomo.php']);
  _paq.push(['setSiteId', '1']);
  var d=document, g=d.createElement('script'), s=d.getElementsByTagName('script')[0];
  g.async=true; g.src=u+'matomo.js'; s.parentNode.insertBefore(g,s);
})();`,
          }}
        />
      </head>
      <body className="bg-[#FAF8F5] text-[#18181B] antialiased min-h-screen font-outfit selection:bg-[#FDE68A] selection:text-[#78350F] flex flex-col">
        <Suspense fallback={null}>
          <AnalyticsProvider />
        </Suspense>
        <Navbar />
        <main className="flex-1 pb-[72px] md:pb-0">{children}</main>
        <Footer />
        <ConciergeBar />
      </body>
    </html>
  );
}
