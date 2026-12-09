"use client";

import { createContext, useContext } from "react";
import type { ReactNode } from "react";

// The signed-in admin, read from the database on the server (admin/layout.tsx) and shared with the Admin Portal UI.
// Every place that shows the admin's name or role reads it from here, so they can never disagree.
export type AdminSession = { name: string; roleLabel: string };

const Ctx = createContext<AdminSession>({ name: "", roleLabel: "" });

export function AdminSessionProvider({ admin, children }: { admin: AdminSession; children: ReactNode }) {
  return <Ctx.Provider value={admin}>{children}</Ctx.Provider>;
}

export const useAdminSession = () => useContext(Ctx);
