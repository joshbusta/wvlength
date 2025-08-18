import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Sarina } from "next/font/google";
import "./globals.css";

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
        className={`${geistSans.variable} ${geistMono.variable} ${sarina.variable} antialiased`}
      >
        {children}
      </body>
    </html>
  );
}
