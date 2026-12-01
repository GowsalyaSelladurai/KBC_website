import { redirect } from "next/navigation";

// Kept so the old kbc_academy2 URL still works: the Admin Login screen is served by /admin itself.
export default function AdminLoginRedirect() {
  redirect("/admin");
}
