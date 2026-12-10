import { NextRequest } from "next/server";
import { ok, route } from "@/shared/utils/api";
import { positiveIntIdSchema } from "@/shared/utils/params";
import { requireUser } from "@/shared/services/auth";
import { prisma } from "@/shared/services/prisma";

export const dynamic = "force-dynamic";

export const GET = route(async (req: Request) => {
  await requireUser(true);

  const url =
    req instanceof NextRequest
      ? req.nextUrl
      : new URL(req.url, "http://localhost");
  const query = (url.searchParams.get("q") || "").trim();
  const limit = url.searchParams.has("limit")
    ? Math.min(
        positiveIntIdSchema("limit parameter").parse(
          url.searchParams.get("limit") ?? "",
        ),
        50,
      )
    : 20;

  const students = await prisma.user.findMany({
    where: {
      role: "STUDENT",
      ...(query
        ? {
            OR: [
              { name: { contains: query, mode: "insensitive" } },
              { email: { contains: query, mode: "insensitive" } },
              { phone: { contains: query, mode: "insensitive" } },
            ],
          }
        : {}),
    },
    orderBy: [{ name: "asc" }, { id: "desc" }],
    take: limit,
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      status: true,
    },
  });

  return ok({ students });
});
