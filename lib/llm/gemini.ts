const GEMINI_API_KEY = process.env.GEMINI_API_KEY ?? "";
const DEFAULT_MODEL = process.env.GEMINI_MODEL ?? "gemini-2.0-flash";
const GEMINI_BASE_URL = "https://generativelanguage.googleapis.com/v1beta";
const MAX_RETRIES = 3;
const MIN_DELAY_MS = Number(process.env.GEMINI_MIN_DELAY_MS ?? "1500");

export interface GeminiMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface GeminiChatOptions {
  model?: string;
  temperature?: number;
  jsonMode?: boolean;
}

interface GeminiGenerateResponse {
  candidates?: Array<{
    content?: { parts?: Array<{ text?: string }> };
  }>;
  error?: { message?: string; status?: string };
}

let lastRequestAt = 0;

function requireApiKey(): string {
  if (!GEMINI_API_KEY) {
    throw new Error(
      "GEMINI_API_KEY is not set. Get a free key at https://aistudio.google.com/apikey"
    );
  }
  return GEMINI_API_KEY;
}

function toGeminiPayload(messages: GeminiMessage[], options: GeminiChatOptions) {
  const systemParts: string[] = [];
  const contents: Array<{ role: "user" | "model"; parts: Array<{ text: string }> }> =
    [];

  for (const message of messages) {
    if (message.role === "system") {
      systemParts.push(message.content);
      continue;
    }

    contents.push({
      role: message.role === "assistant" ? "model" : "user",
      parts: [{ text: message.content }],
    });
  }

  if (contents.length === 0) {
    contents.push({ role: "user", parts: [{ text: "Respond to the request." }] });
  }

  return {
    systemInstruction: systemParts.length
      ? { parts: [{ text: systemParts.join("\n\n") }] }
      : undefined,
    contents,
    generationConfig: {
      temperature: options.temperature ?? 0.2,
      ...(options.jsonMode ? { responseMimeType: "application/json" } : {}),
    },
  };
}

function isRateLimitError(status: number, message: string): boolean {
  if (status === 429) return true;
  const lower = message.toLowerCase();
  return (
    lower.includes("rate limit") ||
    lower.includes("resource exhausted") ||
    lower.includes("quota")
  );
}

function retryDelayMs(status: number, attempt: number, retryAfterHeader: string | null): number {
  if (retryAfterHeader) {
    const seconds = Number(retryAfterHeader);
    if (!Number.isNaN(seconds) && seconds > 0) {
      return seconds * 1000;
    }
  }
  if (status === 429) {
    return attempt * 5000;
  }
  return attempt * 2000;
}

async function waitForSpacing(): Promise<void> {
  const elapsed = Date.now() - lastRequestAt;
  if (elapsed < MIN_DELAY_MS) {
    await sleep(MIN_DELAY_MS - elapsed);
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function geminiFetch(
  model: string,
  body: ReturnType<typeof toGeminiPayload>
): Promise<string> {
  const apiKey = requireApiKey();

  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    await waitForSpacing();
    lastRequestAt = Date.now();

    const res = await fetch(
      `${GEMINI_BASE_URL}/models/${model}:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      }
    );

    const data = (await res.json()) as GeminiGenerateResponse;

    if (res.ok) {
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!text) {
        throw new Error("Gemini returned an empty response");
      }
      return text;
    }

    const message = data.error?.message ?? res.statusText;

    if (isRateLimitError(res.status, message) && attempt < MAX_RETRIES) {
      const delay = retryDelayMs(res.status, attempt, res.headers.get("retry-after"));
      await sleep(delay);
      continue;
    }

    if (isRateLimitError(res.status, message)) {
      throw new Error(
        "Gemini rate limit reached. Wait 1–2 minutes and try again."
      );
    }

    if (res.status === 404) {
      throw new Error(
        `Gemini model "${model}" is not available for your API key. Try GEMINI_MODEL=gemini-2.0-flash or gemini-2.5-flash-lite in .env.local.`
      );
    }

    throw new Error(`Gemini request failed (${res.status}): ${message}`);
  }

  throw new Error("Gemini request failed after retries");
}

export async function geminiChat(
  messages: GeminiMessage[],
  options: GeminiChatOptions = {}
): Promise<string> {
  const model = options.model ?? DEFAULT_MODEL;
  const body = toGeminiPayload(messages, options);
  return geminiFetch(model, body);
}

export async function geminiHealthCheck(): Promise<boolean> {
  if (!GEMINI_API_KEY) return false;

  try {
    const res = await fetch(`${GEMINI_BASE_URL}/models?key=${GEMINI_API_KEY}`);
    return res.ok;
  } catch {
    return false;
  }
}

export function getDefaultModel(): string {
  return DEFAULT_MODEL;
}
