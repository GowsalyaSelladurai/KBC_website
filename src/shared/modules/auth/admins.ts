// Authentication module — administrator accounts. Admins are ordinary rows in `users` (role='admin') with their own
// email / mobile, bcrypt password and session, so any number of admins can exist and a new one needs no code change.
// admin_role: 'super_admin' may create other admins; 'admin' is a regular administrator.
import bcrypt from "bcryptjs";
import { z } from "zod";
import { q, tx } from "@/shared/services/db";
import { HttpError } from "@/shared/utils/api";
import { normalizeEmail, normalizePhone, phoneKey } from "./contact";
import { passwordSchema } from "./schemas";

export const createAdminSchema = z.object({
  name: z.string().trim().min(2, "Name is required").max(100, "Name is too long"),
  email: z.string().trim().email("Enter a valid email"),
  phone: z.string().trim().max(20).optional().transform((v) => v || undefined),
  password: passwordSchema,
  adminRole: z.enum(["super_admin", "admin"]).default("admin"),
}).refine((v) => !v.phone || phoneKey(v.phone).length >= 8, { message: "Enter a valid phone number", path: ["phone"] });

export type CreateAdminInput = z.infer<typeof createAdminSchema>;

export async function createAdmin(i: CreateAdminInput) {
  const email = normalizeEmail(i.email), phone = i.phone ? normalizePhone(i.phone) : null;
  const hash = await bcrypt.hash(i.password, 12);
  return tx(async (c) => {
    await c.query("select pg_advisory_xact_lock(hashtext('kbc-create-admin'))"); // two simultaneous creations cannot both pass the duplicate check
    // Login finds accounts by email or mobile, so neither may already belong to ANY account (admin or student).
    const { rows } = await c.query("select 1 from users where lower(email)=$1 or ($2::text is not null and phone is not null and right(regexp_replace(phone,'\\D','','g'),10)=$2) limit 1", [email, phone ? phoneKey(phone) : null]);
    if (rows.length) throw new HttpError(409, "An account with this email or mobile number already exists");
    const { rows: [a] } = await c.query(`insert into users(name,email,phone,password_hash,role,admin_role,status,activated_at,created_at,updated_at)
      values($1,$2,$3,$4,'admin',$5::admin_role,'active',now(),now(),now()) returning id,name,email,phone,admin_role,status,created_at`, [i.name.trim(), email, phone, hash, i.adminRole]);
    return a;
  });
}

export const listAdmins = () => q("select id,name,email,phone,admin_role,status,created_at from users where role='admin' order by id");
