
import { route, ok } from "../../../../shared/services/api";
import { requireUser } from "../../../../shared/services/auth";
import {
  listSalonStaff,
  syncSalonStaff,
  syncSalonStaffSchema,
} from "../../../../shared/modules/salon-staff";

// GET: List or search eligible salon staff.
export const GET = route(async (req) => {
  await requireUser(true);

  const url = new URL(req.url);
  const search = url.searchParams.get("search") ?? undefined;

  const staff = await listSalonStaff(search);

  return ok({ staff });
});

// POST: Manually synchronize staff from the Admin Staff page.
export const POST = route(async (req) => {
  await requireUser(true);

  const input = syncSalonStaffSchema.parse(await req.json());

  const result = await syncSalonStaff(input);

  return ok({
    message: "Staff synchronization completed successfully",
    result,
  });
});
