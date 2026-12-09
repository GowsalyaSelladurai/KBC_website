import Navbar from "@/portals/visitor/components/Navbar";
import Footer from "@/portals/visitor/components/Footer";
import { getUser } from "@/shared/services/auth";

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
