import { redirect } from "next/navigation";
import { getUser } from "@/shared/services/auth";

// Server pages that read admin data call this themselves: layouts are not re-run on every client-side
// navigation, so the page must not rely on the /admin layout gate alone.
export async function requireAdminPage() {
  const u = await getUser();
  if (!u || u.role !== "admin") redirect("/admin");
  return u;
}