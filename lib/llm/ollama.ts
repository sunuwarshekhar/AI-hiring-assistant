const OLLAMA_BASE_URL = process.env.OLLAMA_BASE_URL ?? "http://localhost:11434";
const DEFAULT_MODEL = process.env.OLLAMA_MODEL ?? "llama3.1:8b";
const DEFAULT_EMBED_MODEL =
  process.env.OLLAMA_EMBED_MODEL ?? "nomic-embed-text";

export interface OllamaMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface OllamaChatOptions {
  model?: string;
  temperature?: number;
  format?: "json";
  stream?: false;
}

export interface OllamaChatResponse {
  model: string;
  message: { role: string; content: string };
  done: boolean;
}

export interface OllamaEmbedResponse {
  embedding: number[];
}

async function ollamaFetch<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${OLLAMA_BASE_URL}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Ollama request failed (${res.status}): ${text}`);
  }

  return res.json() as Promise<T>;
}

export async function ollamaChat(
  messages: OllamaMessage[],
  options: OllamaChatOptions = {},
): Promise<string> {
  const response = await ollamaFetch<OllamaChatResponse>("/api/chat", {
    model: options.model ?? DEFAULT_MODEL,
    messages,
    stream: false,
    format: options.format,
    options: {
      temperature: options.temperature ?? 0.2,
    },
  });

  return response.message.content;
}

export async function ollamaEmbed(
  text: string,
  model?: string,
): Promise<number[]> {
  const response = await ollamaFetch<OllamaEmbedResponse>("/api/embeddings", {
    model: model ?? DEFAULT_EMBED_MODEL,
    prompt: text,
  });

  return response.embedding;
}

export async function ollamaHealthCheck(): Promise<boolean> {
  try {
    const res = await fetch(`${OLLAMA_BASE_URL}/api/tags`);
    return res.ok;
  } catch {
    return false;
  }
}

export function getDefaultModel(): string {
  return DEFAULT_MODEL;
}

export function getEmbedModel(): string {
  return DEFAULT_EMBED_MODEL;
}
