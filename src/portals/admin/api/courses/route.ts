import { NextRequest, NextResponse } from "next/server";
import { toErrorResponse } from "@/shared/utils/api";
import { requireUser } from "@/shared/services/auth";
import { parseAdminCoursesQuery } from "@/shared/utils/params";
import {
  validateCreateCourse,
  validateMinimumCourseVideos,
} from "@/portals/admin/services/courses/validation";
import {
  createAdminCourse,
  listAdminCourses,
} from "@/portals/admin/services/courses/adminCourseService";

export async function GET(request: NextRequest) {
  try {
    await requireUser(true);
    const searchParams = request.nextUrl.searchParams;

    const parsed = parseAdminCoursesQuery(searchParams);
    if (parsed.ok === false) {
      return NextResponse.json(
        { error: parsed.error, message: parsed.error },
        { status: 400 },
      );
    }

    const result = await listAdminCourses({
      search: parsed.search,
      status: parsed.status,
      category: parsed.category,
      sortBy: parsed.sortBy,
      page: parsed.page,
      pageSize: parsed.pageSize,
    });

    return NextResponse.json(result, { status: 200 });
  } catch (error: unknown) {
    return toErrorResponse(error, {
      fallbackMessage: "Failed to fetch courses.",
      includeMessageField: true,
      logLabel: "GET courses error:",
    });
  }
}

export async function POST(request: NextRequest) {
  try {
    await requireUser(true);
    const body = await request.json();

    const validation = validateCreateCourse(body);
    if (validation.success === false) {
      return NextResponse.json(
        {
          message: "Validation failed.",
          errors: validation.errors,
        },
        { status: 400 },
      );
    }

    const data = validation.data;
    if (data.durationDays === undefined) {
      return NextResponse.json(
        {
          message:
            "Course duration is required and must be a positive number of days.",
          errors: [
            "Course duration is required and must be a positive number of days.",
          ],
        },
        { status: 400 },
      );
    }

    const videoRuleError = validateMinimumCourseVideos(
      data.durationDays,
      data.modules,
    );
    if (videoRuleError) {
      return NextResponse.json(
        {
          message: videoRuleError,
          errors: [videoRuleError],
        },
        { status: 400 },
      );
    }

    const course = await createAdminCourse({
      ...data,
      durationDays: data.durationDays,
    });

    return NextResponse.json(course, { status: 201 });
  } catch (error: unknown) {
    return toErrorResponse(error, {
      conflictMessage: "This course code already exists.",
      fallbackMessage: "Failed to create course.",
      includeMessageField: true,
      logLabel: "POST course error:",
    });
  }
}
