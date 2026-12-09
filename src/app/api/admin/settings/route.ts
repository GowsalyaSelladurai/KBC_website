
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";

export async function GET() {
  await requireUser(true);

 const setting = await prisma.siteSetting.findUnique({
    where: { key: "academy_logo" },
  });

  return NextResponse.json({
    logoUrl: setting?.value ?? "",
  });
}

export async function PUT(request: Request) {
  await requireUser(true);

  const body = await request.json();
  const logoUrl = body.logoUrl;

  if (typeof logoUrl !== "string") {
    return NextResponse.json(
      { error: "Invalid logo URL" },
      { status: 400 }
    );
  }

  const setting = await prisma.siteSetting.upsert({
  where: { key: "academy_logo" },
  update: { value: logoUrl },
  create: {
    key: "academy_logo",
    value: logoUrl,
  },
});

  return NextResponse.json({
    success: true,
    logoUrl: setting.value,
  });
}
