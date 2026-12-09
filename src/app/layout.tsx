// @ts-expect-error Next.js handles global CSS imports through its bundler.
import "./globals.css";
import type { Metadata } from "next";
import type { ReactNode } from "react";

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