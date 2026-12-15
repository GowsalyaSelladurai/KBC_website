
import { route, ok } from "./../../../../shared/services/api";
import { requireUser } from "../../../../shared/services/auth";
import {
  createSalonCustomer,
  createSalonCustomerSchema,
  listSalonCustomers,
} from "../../../../shared/modules/salon-customers";

// GET: List or search salon customers.
export const GET = route(async (req) => {
  await requireUser(true);

  const url = new URL(req.url);
  const search = url.searchParams.get("search") ?? undefined;

  const customers = await listSalonCustomers(search);

  return ok({ customers });
});

// POST: Create a salon customer.
export const POST = route(async (req) => {
  await requireUser(true);

  const input = createSalonCustomerSchema.parse(await req.json());

  const customer = await createSalonCustomer(input);

  return ok({ customer }, 201);
});
