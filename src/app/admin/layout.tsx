import type { ReactNode } from "react";
import AdminLayout from "@/components/AdminLayout";
import KbcAIAssistant from "@/components/KbcAIAssistant";
import AdminLogin from "@/app/admin/login/page";
import { getUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function Layout({ children }: { children: ReactNode }) {
  const user = await getUser();

  if (!user || user.role !== "admin") {
    return <AdminLogin />;
  }

  return (
    <AdminLayout>
      <div className="kbc-admin-pages-theme min-h-screen bg-[#FAF5ED] text-[#242424]">
        {children}
      </div>

      <KbcAIAssistant />
    </AdminLayout>
  );
}
