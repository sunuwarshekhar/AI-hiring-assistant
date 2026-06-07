const GROQ_API_KEY = process.env.GROQ_API_KEY ?? "";
const DEFAULT_MODEL = process.env.GROQ_MODEL ?? "llama-3.1-8b-instant";
const GROQ_BASE_URL = "https://api.groq.com/openai/v1";

// Free tier: 30 RPM, 6K TPM — space calls out and retry generously on 429
const MAX_RETRIES = 5;
const MIN_DELAY_MS = Number(process.env.GROQ_MIN_DELAY_MS ?? "3000");

export interface GroqMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface GroqChatOptions {
  model?: string;
  temperature?: number;
  jsonMode?: boolean;
}

interface GroqChatResponse {
  choices?: Array<{
    message?: { content?: string };
  }>;
  error?: { message?: string };
}

let lastRequestAt = 0;

function requireApiKey(): string {
  if (!GROQ_API_KEY) {
    throw new Error(
      "GROQ_API_KEY is not set. Get a free key at https://console.groq.com/keys"
    );
  }
  return GROQ_API_KEY;
}

function isRateLimitError(status: number, message: string): boolean {
  if (status === 429) return true;
  const lower = message.toLowerCase();
  return (
    lower.includes("rate limit") ||
    lower.includes("too many requests") ||
    lower.includes("tokens per minute") ||
    lower.includes("requests per minute")
  );
}

function rateLimitRetryMs(attempt: number, retryAfterHeader: string | null): number {
  if (retryAfterHeader) {
    const seconds = Number(retryAfterHeader);
    if (!Number.isNaN(seconds) && seconds > 0) {
      return Math.max(seconds * 1000, 20_000);
    }
  }
  // TPM limits often need 30–60s for the rolling window to recover
  return Math.min(20_000 * attempt, 65_000);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForSpacing(): Promise<void> {
  const elapsed = Date.now() - lastRequestAt;
  if (elapsed < MIN_DELAY_MS) {
    await sleep(MIN_DELAY_MS - elapsed);
  }
}

async function groqFetch(
  model: string,
  messages: GroqMessage[],
  options: GroqChatOptions
): Promise<string> {
  const apiKey = requireApiKey();

  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    await waitForSpacing();

    const res = await fetch(`${GROQ_BASE_URL}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages,
        temperature: options.temperature ?? 0.2,
        ...(options.jsonMode
          ? { response_format: { type: "json_object" } }
          : {}),
      }),
    });

    const data = (await res.json()) as GroqChatResponse;

    if (res.ok) {
      lastRequestAt = Date.now();
      const text = data.choices?.[0]?.message?.content;
      if (!text) {
        throw new Error("Groq returned an empty response");
      }
      return text;
    }

    const message = data.error?.message ?? res.statusText;

    if (isRateLimitError(res.status, message) && attempt < MAX_RETRIES) {
      const delay = rateLimitRetryMs(attempt, res.headers.get("retry-after"));
      await sleep(delay);
      continue;
    }

    if (isRateLimitError(res.status, message)) {
      throw new Error(
        "Groq rate limit reached (free tier: 30 req/min, 6K tokens/min). Wait 60 seconds and try again, or set GROQ_MIN_DELAY_MS=4000 in .env.local."
      );
    }

    throw new Error(`Groq request failed (${res.status}): ${message}`);
  }

  throw new Error("Groq request failed after retries");
}

export async function groqChat(
  messages: GroqMessage[],
  options: GroqChatOptions = {}
): Promise<string> {
  const model = options.model ?? DEFAULT_MODEL;
  return groqFetch(model, messages, options);
}

export async function groqHealthCheck(): Promise<boolean> {
  if (!GROQ_API_KEY) return false;

  try {
    const res = await fetch(`${GROQ_BASE_URL}/models`, {
      headers: { Authorization: `Bearer ${GROQ_API_KEY}` },
    });
    return res.ok;
  } catch {
    return false;
  }
}

export function getDefaultModel(): string {
  return DEFAULT_MODEL;
}
