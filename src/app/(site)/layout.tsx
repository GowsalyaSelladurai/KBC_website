
import Navbar from "@/components/Navbar";
import { getUser } from "@/lib/auth";

export default async function SiteLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getUser();
  const isStudent = Boolean(user && user.role === "student");

  return (
    <div className="relative min-h-screen">
      {/* NAVIGATION */}
      <div className="print:hidden relative z-[1000]">
        <Navbar isStudent={isStudent} />
      </div>

      {/* PAGE CONTENT */}
      <main className="relative z-0 min-h-screen pb-20 print:pb-0">
        {children}
      </main>
    </div>
  );
}
