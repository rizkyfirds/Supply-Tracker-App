import type React from "react";
import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import { Toaster } from "@/components/ui/toaster";
import ClientRoot from "./client-root";
import "./globals.css";

const geist = Geist({ subsets: ["latin"] });
const geistMono = Geist_Mono({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "IOTA Supply Chain Tracker",
  description:
    "Track and manage supply chain on IOTA blockchain with Web3 technology",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body
        className={`${geist.className} ${geistMono.className} font-sans antialiased`}
      >
        <ClientRoot>
          {children}
          <Toaster />
          <Analytics />
        </ClientRoot>
      </body>
    </html>
  );
}
