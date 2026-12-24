import type { Metadata } from "next";
import { Outfit, Plus_Jakarta_Sans, Be_Vietnam_Pro, Red_Hat_Mono } from "next/font/google";
import "./globals.css";

const outfit = Outfit({
  variable: "--font-outfit",
  subsets: ["latin"],
});

const plusJakartaSans = Plus_Jakarta_Sans({
  variable: "--font-plus-jakarta",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

const beVietnamPro = Be_Vietnam_Pro({
  variable: "--font-be-vietnam",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const redHatMono = Red_Hat_Mono({
  variable: "--font-red-hat-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://www.desakatravel.com"),
  title: "Desaka Travel — Your Journey, Our Passion",
  description:
    "Desaka Travel menyediakan layanan tour dan travel, paket wisata, transportasi, dan akomodasi terpercaya untuk wisatawan lokal maupun internasional.",
  alternates: {
    canonical: "https://www.desakatravel.com",
  },
  openGraph: {
    title: "Desaka Travel — Your Journey, Our Passion",
    description:
      "Desaka Travel menyediakan layanan tour dan travel, paket wisata, transportasi, dan akomodasi terpercaya untuk wisatawan lokal maupun internasional.",
    url: "https://www.desakatravel.com",
    siteName: "Desaka Travel",
    images: [
      {
        url: "/images/logodesaka.png",
        width: 500,
        height: 500,
        alt: "Desaka Travel",
      },
    ],
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Desaka Travel — Your Journey, Our Passion",
    description:
      "Desaka Travel menyediakan layanan tour dan travel, paket wisata, transportasi, dan akomodasi terpercaya untuk wisatawan lokal maupun internasional.",
    images: ["/images/logodesaka.png"],
  },
  icons: {
    icon: [
      { url: "/images/logodesaka.png?v=2", type: "image/png" },
      { url: "/icon.png?v=2", type: "image/png" },
      { url: "/favicon.ico?v=2" },
    ],
    shortcut: "/images/logodesaka.png?v=2",
    apple: "/apple-touch-icon.png?v=2",
  },
  manifest: "/site.webmanifest",
};

import SmoothScroll from "@/components/smooth-scroll";
import { LanguageProvider } from "@/components/LanguageProvider";

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="id"
      className={`${outfit.variable} ${plusJakartaSans.variable} ${beVietnamPro.variable} ${redHatMono.variable} antialiased`}
    >
      <body className="font-outfit bg-white text-slate-800">
        <LanguageProvider>
          <SmoothScroll>{children}</SmoothScroll>
        </LanguageProvider>
      </body>
    </html>
  );
}
