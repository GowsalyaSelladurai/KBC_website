import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { getUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const u = await getUser();
  return (<><Navbar studentSession={!!u && u.role === "student"} /><main>{children}</main><Footer /></>);
}
