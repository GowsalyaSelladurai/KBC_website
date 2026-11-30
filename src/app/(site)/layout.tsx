
import type { ReactNode } from "react";

import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import HomeIntroGate from "@/components/HomeIntroGate";

export default function SiteLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <HomeIntroGate>
      <Navbar />

      <main>{children}</main>

      <Footer />
    </HomeIntroGate>
  );
}
