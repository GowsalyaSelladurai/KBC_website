import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { getUser } from "@/lib/auth";

export default async function SiteLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getUser();
  const isStudent = Boolean(user && user.role === "student");

  return (
    <>
      <div className="print:hidden">
        <Navbar isStudent={isStudent} />
      </div>

      <main>{children}</main>

      <div className="print:hidden">
        <Footer />
      </div>
    </>
  );
}
