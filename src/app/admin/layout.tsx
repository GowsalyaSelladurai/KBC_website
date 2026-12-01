import type { ReactNode } from "react";
import AdminLayout from "@/components/AdminLayout";
import KbcAIAssistant from "@/components/KbcAIAssistant";
import AdminLoginForm from "@/components/auth/AdminLoginForm";
import { getUser } from "@/lib/auth";
import { adminRoleLabel } from "@/lib/admin-role";
import { AdminSessionProvider } from "@/components/admin/AdminSession";

export const dynamic = "force-dynamic";

// Every /admin/* page sits behind this gate:
//  - not signed in, or signed in as a student → the Admin Login screen (kbc_academy2) is shown at the requested URL
//  - signed in as an admin                     → the existing Admin Portal (sidebar, header, pages) renders as before
export default async function Layout({
  children,
}: {
  children: ReactNode;
}) {
  const user = await getUser();

  if (!user || user.role !== "admin") {
    return <AdminLoginForm />;
  }

  // Name and role come from the signed-in admin's own database row (name, admin_role).
  const admin = { name: user.name, roleLabel: adminRoleLabel(user.admin_role) };

  return (
    <AdminSessionProvider admin={admin}>
      <AdminLayout>
        <div className="kbc-admin-pages-theme min-h-screen bg-[#FAF5ED] text-[#242424]">
          {children}
        </div>

        <KbcAIAssistant />
      </AdminLayout>
    </AdminSessionProvider>
  );
}
