import { route, ok } from "@/shared/utils/api";
import { getUser } from "@/shared/services/auth";
import {
  authenticatedCheckoutSchema,
  checkoutSchema,
  startCheckout,
} from "@/shared/modules/enrollment";

// Step 1 of self-enrolment: validates details, creates a payment order (amount comes from the DB, never from the client).
export const POST = route(async (req) => {
  const rawBody = await req.json();
  const user = await getUser();

  if (user && user.role === "student") {
    const parsed = authenticatedCheckoutSchema.parse(rawBody);
    return ok(
      await startCheckout({
        courseId: parsed.courseId,
        authenticatedStudent: {
          id: Number(user.id),
          name: user.name,
          email: user.email,
          phone: user.phone ?? parsed.phone ?? "",
        },
      }),
      201,
    );
  }

  return ok(
    await startCheckout(
      checkoutSchema.parse(rawBody) as Parameters<typeof startCheckout>[0],
    ),
    201,
  );
});
