// Display label for an admin's role (users.admin_role). Pure helper: safe to import from server and client code.
export const adminRoleLabel = (adminRole?: string | null) => (adminRole === "super_admin" ? "Super Administrator" : "Administrator");
