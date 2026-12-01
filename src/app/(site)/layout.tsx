

"use client";
import { usePathname } from "next/navigation";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";

export default function SiteLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  const hideFooter = pathname === "/student";

  return (
    <>
      <Navbar />

      <main>{children}</main>

      {!hideFooter && <Footer />}
    </>
  );
}