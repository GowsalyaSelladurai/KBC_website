import { route, ok, HttpError } from "@/shared/utils/api";
import { PRIVATE_NO_STORE_HEADERS } from "@/shared/utils/csrf";
import { getUser } from "@/shared/services/auth";
import { adminRoleLabel } from "@/shared/services/admin-role";
// Who is signed in right now, read from the database through the session cookie (never from the browser).
export const GET = route(async () => {
  const u = await getUser(); if (!u) throw new HttpError(401, "Please log in again");
  return ok(
    {
      id: u.id,
      name: u.name,
      role: u.role,
      ...(u.role === "admin"
        ? { adminRole: u.admin_role, roleLabel: adminRoleLabel(u.admin_role) }
        : {}),
    },
    200,
    PRIVATE_NO_STORE_HEADERS,
  );
});
