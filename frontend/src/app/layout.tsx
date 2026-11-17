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
      // Arlon SemiBold (demo cut). font-semibold and heavier resolve here;
      // normal weight (e.g. the "LENGTH" logo) falls back down to Thin.
      path: "../fonts/arlon.ttf",
      weight: "600",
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
