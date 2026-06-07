import {
  geminiChat,
  geminiHealthCheck,
  getDefaultModel as getGeminiDefaultModel,
} from "./gemini";
import {
  groqChat,
  groqHealthCheck,
  getDefaultModel as getGroqDefaultModel,
} from "./groq";
import {
  ollamaChat,
  ollamaEmbed,
  ollamaHealthCheck,
  getDefaultModel as getOllamaDefaultModel,
} from "./ollama";

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface ChatOptions {
  model?: string;
  temperature?: number;
  jsonMode?: boolean;
}

export interface LLMProvider {
  name: string;
  chat(messages: ChatMessage[], options?: ChatOptions): Promise<string>;
  embed(text: string): Promise<number[]>;
  healthCheck(): Promise<boolean>;
  getDefaultModel(): string;
}

class OllamaProvider implements LLMProvider {
  name = "ollama";

  async chat(messages: ChatMessage[], options?: ChatOptions): Promise<string> {
    return ollamaChat(messages, {
      model: options?.model,
      temperature: options?.temperature,
      format: options?.jsonMode ? "json" : undefined,
    });
  }

  async embed(text: string): Promise<number[]> {
    return ollamaEmbed(text);
  }

  async healthCheck(): Promise<boolean> {
    return ollamaHealthCheck();
  }

  getDefaultModel(): string {
    return getOllamaDefaultModel();
  }
}

class GeminiProvider implements LLMProvider {
  name = "gemini";

  async chat(messages: ChatMessage[], options?: ChatOptions): Promise<string> {
    return geminiChat(messages, {
      model: options?.model,
      temperature: options?.temperature,
      jsonMode: options?.jsonMode,
    });
  }

  async embed(text: string): Promise<number[]> {
    void text;
    throw new Error("Embeddings are not configured for the Gemini provider");
  }

  async healthCheck(): Promise<boolean> {
    return geminiHealthCheck();
  }

  getDefaultModel(): string {
    return getGeminiDefaultModel();
  }
}

class GroqProvider implements LLMProvider {
  name = "groq";

  async chat(messages: ChatMessage[], options?: ChatOptions): Promise<string> {
    return groqChat(messages, {
      model: options?.model,
      temperature: options?.temperature,
      jsonMode: options?.jsonMode,
    });
  }

  async embed(text: string): Promise<number[]> {
    void text;
    throw new Error("Embeddings are not configured for the Groq provider");
  }

  async healthCheck(): Promise<boolean> {
    return groqHealthCheck();
  }

  getDefaultModel(): string {
    return getGroqDefaultModel();
  }
}

type ProviderName = "groq" | "gemini" | "ollama";

function resolveProviderName(): ProviderName {
  const configured = process.env.LLM_PROVIDER?.toLowerCase();
  if (configured === "groq" || configured === "gemini" || configured === "ollama") {
    return configured;
  }
  if (process.env.GROQ_API_KEY) return "groq";
  if (process.env.GEMINI_API_KEY) return "gemini";
  return "ollama";
}

function createProvider(): LLMProvider {
  switch (resolveProviderName()) {
    case "groq":
      return new GroqProvider();
    case "gemini":
      return new GeminiProvider();
    default:
      return new OllamaProvider();
  }
}

let activeProvider: LLMProvider = createProvider();

export function getLLM(): LLMProvider {
  return activeProvider;
}

export function setLLMProvider(provider: LLMProvider): void {
  activeProvider = provider;
}

export async function chat(
  messages: ChatMessage[],
  options?: ChatOptions,
): Promise<string> {
  return getLLM().chat(messages, options);
}

export async function embed(text: string): Promise<number[]> {
  return getLLM().embed(text);
}

export async function chatJSON<T>(
  messages: ChatMessage[],
  options?: ChatOptions,
): Promise<T> {
  const raw = await chat(messages, { ...options, jsonMode: true });
  const cleaned = extractJSON(raw);
  return JSON.parse(cleaned) as T;
}

function extractJSON(text: string): string {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fenced) return fenced[1].trim();

  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start !== -1 && end !== -1) return text.slice(start, end + 1);

  const arrStart = text.indexOf("[");
  const arrEnd = text.lastIndexOf("]");
  if (arrStart !== -1 && arrEnd !== -1) return text.slice(arrStart, arrEnd + 1);

  return text.trim();
}
