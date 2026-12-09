
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const setting = await prisma.siteSetting.findUnique({
      where: { key: "academy_logo" },
    });

    const logoUrl =
      setting?.value?.startsWith("/uploads/academy/")
        ? setting.value
        : "/kavyas-logo.png";

    return NextResponse.redirect(
      new URL(logoUrl, request.url),
      {
        status: 307,
        headers: {
          "Cache-Control": "no-store, max-age=0",
        },
      },
    );
  } catch {
    return NextResponse.redirect(
      new URL("/kavyas-logo.png", request.url),
      { status: 307 },
    );
  }
}
