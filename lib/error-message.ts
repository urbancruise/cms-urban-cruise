export function getErrorMessage(
  error: unknown,
  fallback = "An unexpected error occurred"
): string {
  if (error instanceof Error) return error.message || fallback;

  if (
    typeof error === "object" &&
    error !== null &&
    "message" in error &&
    typeof error.message === "string"
  ) {
    return error.message || fallback;
  }

  return fallback;
}

export function getHttpErrorDetails(
  error: unknown
): { status: number; message: string } | null {
  if (typeof error !== "object" || error === null || !("status" in error)) {
    return null;
  }

  const { status, message } = error as { status?: unknown; message?: unknown };
  return typeof status === "number" && typeof message === "string"
    ? { status, message }
    : null;
}
