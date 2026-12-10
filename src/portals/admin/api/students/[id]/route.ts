import { route, ok, HttpError } from "@/shared/utils/api";
import { positiveIntIdSchema } from "@/shared/utils/params";
import { requireUser } from "@/shared/services/auth";
import { q } from "@/shared/services/db";
import { contactSchema as personSchema } from "@/shared/modules/enrollment";
import { normalizeEmail, normalizePhone } from "@/shared/modules/auth";

const studentIdSchema = positiveIntIdSchema("student ID");

export const PUT = route(async (req, { params }) => {
  await requireUser(true);
  const studentId = studentIdSchema.parse(params.id);
  const b = personSchema.parse(await req.json());
  const r = await q(
    "update users set name=$1,email=$2,phone=$3 where id=$4 and role='student' returning id",
    [b.name, normalizeEmail(b.email), normalizePhone(b.phone), studentId],
  );
  if (!r.length) throw new HttpError(404, "Student not found");
  return ok({ ok: true });
});

export const DELETE = route(async (_r, { params }) => {
  await requireUser(true);
  const studentId = studentIdSchema.parse(params.id);
  await q("delete from users where id=$1 and role='student'", [studentId]);
  return ok({ ok: true });
});
