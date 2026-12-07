import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Sarina } from "next/font/google";
import localFont from "next/font/local";
import "./globals.css";
import { ErrorBoundary } from "@/shared/components/ErrorBoundary";
import { SiteHeader } from "@/shared/components/SiteHeader";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const sarina = Sarina({
  variable: "--font-sarina",
  weight: "400",
  subsets: ["latin"],
});

const arlon = localFont({
  src: [
    {
      path: "../fonts/Arlon_Thin.ttf",
      weight: "100",
      style: "normal",
    },
    {
      // Used by the search input (font-extralight). Text that doesn't set a
      // weight would fall back to this face, so Arlon text sets one explicitly.
      path: "../fonts/Arlon-UltraLight.ttf",
      weight: "200",
      style: "normal",
    },
  ],
  variable: "--font-arlon",
});

export const metadata: Metadata = {
  title: "WVLength",
  description: "A Next.js app scaffolded with TypeScript and TailwindCSS",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${geistSans.variable} ${geistMono.variable} ${sarina.variable} ${arlon.variable} antialiased`}
      >
        <ErrorBoundary>
            <SiteHeader />
            {children}
        </ErrorBoundary>
      </body>
    </html>
  );
}
