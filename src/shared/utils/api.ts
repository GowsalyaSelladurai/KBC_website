import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { verifySameOriginRequest } from "@/shared/utils/csrf";

export class HttpError extends Error {
  constructor(
    public status: number,
    msg: string,
    public code?: string,
  ) {
    super(msg);
  }
}

export const ok = (d: any, s = 200, headers?: HeadersInit) =>
  NextResponse.json(d, { status: s, ...(headers ? { headers } : {}) });

export type MappedError = {
  status: number;
  message: string;
  code?: string;
};

export type MapErrorOptions = {
  conflictMessage?: string;
  notFoundMessage?: string;
  foreignKeyMessage?: string;
  fallbackMessage?: string;
};

function getErrorCode(error: unknown): string | undefined {
  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    typeof (error as { code?: unknown }).code === "string"
  ) {
    return (error as { code: string }).code;
  }
  return undefined;
}

/**
 * Maps known validation, HTTP, Prisma, and PostgreSQL errors to safe client
 * HTTP status codes and messages without exposing SQL, stack traces, or secrets.
 */
export function mapApiError(
  error: unknown,
  options?: MapErrorOptions,
): MappedError {
  if (error instanceof ZodError) {
    return {
      status: 400,
      message: error.issues[0]?.message ?? "Invalid request input",
    };
  }

  if (error instanceof HttpError) {
    return {
      status: error.status,
      message: error.message,
      ...(error.code ? { code: error.code } : {}),
    };
  }

  const dbCode = getErrorCode(error);
  if (dbCode === "P2002" || dbCode === "23505") {
    return {
      status: 409,
      message: options?.conflictMessage ?? "Already exists",
    };
  }
  if (dbCode === "P2025") {
    return {
      status: 404,
      message: options?.notFoundMessage ?? "Record not found",
    };
  }
  if (dbCode === "P2003" || dbCode === "23503") {
    return {
      status: 409,
      message:
        options?.foreignKeyMessage ??
        "Cannot complete operation because related records exist",
    };
  }

  return {
    status: 500,
    message: options?.fallbackMessage ?? "Server error",
  };
}

export function toErrorResponse(
  error: unknown,
  options?: MapErrorOptions & { includeMessageField?: boolean; logLabel?: string },
) {
  const mapped = mapApiError(error, options);
  if (mapped.status === 500) {
    console.error(options?.logLabel ?? "API error:", error);
  }
  return NextResponse.json(
    {
      error: mapped.message,
      ...(options?.includeMessageField ? { message: mapped.message } : {}),
      ...(mapped.code ? { code: mapped.code } : {}),
    },
    { status: mapped.status },
  );
}

export const route =
  (fn: (req: Request, ctx: any) => Promise<Response>) =>
  async (req: Request, ctx: any) => {
    const csrfError = verifySameOriginRequest(req);
    if (csrfError) {
      return csrfError;
    }

    try {
      return await fn(req, ctx);
    } catch (e: unknown) {
      return toErrorResponse(e);
    }
  };
