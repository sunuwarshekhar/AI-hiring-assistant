export const RATE_LIMIT_USER_MESSAGE =
  "We're receiving too many requests right now. Please wait about a minute, then try again.";

export function isRateLimitError(status: number, message: string): boolean {
  if (status === 429) return true;
  const lower = message.toLowerCase();
  return (
    lower.includes("rate limit") ||
    lower.includes("too many requests") ||
    lower.includes("tokens per minute") ||
    lower.includes("requests per minute") ||
    lower.includes("resource exhausted") ||
    lower.includes("quota exceeded") ||
    lower.includes("quota")
  );
}

export function toUserFacingMessage(
  input: unknown,
  fallback = "Something went wrong during analysis. Please try again."
): string {
  const message =
    typeof input === "string"
      ? input
      : input instanceof Error
        ? input.message
        : fallback;

  if (isRateLimitError(0, message)) {
    return RATE_LIMIT_USER_MESSAGE;
  }

  return message.trim() || fallback;
}
