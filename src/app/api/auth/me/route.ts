import { route, ok, HttpError } from "@/lib/api"; import { getUser } from "@/lib/auth"; import { adminRoleLabel } from "@/lib/admin-role";
// Who is signed in right now, read from the database through the session cookie (never from the browser).
export const GET = route(async () => {
  const u = await getUser(); if (!u) throw new HttpError(401, "Please log in again");
  return ok({ id: u.id, name: u.name, role: u.role, ...(u.role === "admin" ? { adminRole: u.admin_role, roleLabel: adminRoleLabel(u.admin_role) } : {}) });
});
