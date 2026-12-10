import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/shared/services/prisma";
import { toErrorResponse } from "@/shared/utils/api";
import { requireUser } from "@/shared/services/auth";
import {
  parsePositiveIntId,
  validateCreateCourse,
  validateMinimumCourseVideos,
} from "@/portals/admin/services/courses/validation";
import {
  deleteAdminCourse,
  getAdminCourseById,
  updateAdminCourse,
} from "@/portals/admin/services/courses/adminCourseService";

type RouteContext = {
  params: {
    id: string;
  };
};

export async function GET(
  _request: NextRequest,
  { params }: RouteContext,
) {
  try {
    await requireUser(true);
    const courseId = parsePositiveIntId(params.id);
    if (courseId === null) {
      return NextResponse.json(
        { message: "Invalid course ID." },
        { status: 400 },
      );
    }

    const course = await getAdminCourseById(courseId);
    if (!course) {
      return NextResponse.json(
        { message: "Course not found." },
        { status: 404 },
      );
    }

    return NextResponse.json(course, { status: 200 });
  } catch (error: unknown) {
    return toErrorResponse(error, {
      fallbackMessage: "Failed to fetch course.",
      includeMessageField: true,
      logLabel: "GET single course error:",
    });
  }
}

export async function PUT(
  request: NextRequest,
  { params }: RouteContext,
) {
  try {
    await requireUser(true);
    const courseId = parsePositiveIntId(params.id);
    if (courseId === null) {
      return NextResponse.json(
        { message: "Invalid course ID." },
        { status: 400 },
      );
    }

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

    const existingCourseCheck = await prisma.course.findUnique({
      where: { id: courseId },
      include: {
        modules: {
          include: { lessons: true },
        },
      },
    });

    if (!existingCourseCheck) {
      return NextResponse.json(
        { message: "Course not found." },
        { status: 404 },
      );
    }

    const modulesToValidate = data.modules ?? existingCourseCheck.modules;
    const videoRuleError = validateMinimumCourseVideos(
      data.durationDays,
      modulesToValidate,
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

    const updated = await updateAdminCourse({
      courseId,
      data: {
        ...data,
        durationDays: data.durationDays,
      },
      existingModules: existingCourseCheck.modules,
    });

    if (!updated) {
      return NextResponse.json(
        { message: "Course not found." },
        { status: 404 },
      );
    }

    return NextResponse.json(updated, { status: 200 });
  } catch (error: unknown) {
    return toErrorResponse(error, {
      conflictMessage: "This course code already exists.",
      notFoundMessage: "Course not found.",
      fallbackMessage: "Failed to update course.",
      includeMessageField: true,
      logLabel: "PUT course error:",
    });
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: RouteContext,
) {
  try {
    await requireUser(true);
    const courseId = parsePositiveIntId(params.id);
    if (courseId === null) {
      return NextResponse.json(
        { message: "Invalid course ID." },
        { status: 400 },
      );
    }

    const deleted = await deleteAdminCourse(courseId);
    if (!deleted) {
      return NextResponse.json(
        { message: "Course not found." },
        { status: 404 },
      );
    }

    return NextResponse.json(
      {
        message: "Course deleted successfully.",
        id: courseId,
      },
      { status: 200 },
    );
  } catch (error: unknown) {
    return toErrorResponse(error, {
      notFoundMessage: "Course not found.",
      foreignKeyMessage:
        "Cannot delete this course because enrollments or certificates reference it.",
      fallbackMessage: "Failed to delete course.",
      includeMessageField: true,
      logLabel: "DELETE course error:",
    });
  }
}
