// @ts-expect-error Next.js handles this global stylesheet import.

import "../shared/styles/globals.css";
import type { Metadata } from "next";
import type { ReactNode } from "react";

export const viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" };

export const metadata: Metadata = {
  title: "KBC Saloon Academy",
  description:
    "Online beauty & makeover classes by Kavyas Beauty Centre",
};

export default function RootLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}