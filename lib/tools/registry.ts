import { z } from "zod";

export interface ToolDefinition<TInput = Record<string, unknown>, TResult = unknown> {
  name: string;
  description: string;
  argsSchema: z.ZodType<TInput>;
  execute: (args: z.output<z.ZodType<TInput>>) => Promise<TResult>;
}

const registry = new Map<string, ToolDefinition>();

export function registerTool<TArgs, TResult>(tool: ToolDefinition<TArgs, TResult>): void {
  registry.set(tool.name, tool as ToolDefinition);
}

export function getTool(name: string): ToolDefinition | undefined {
  return registry.get(name);
}

export function getAllTools(): ToolDefinition[] {
  return Array.from(registry.values());
}

export function getToolDescriptions(): string {
  return getAllTools()
    .map((t) => `- ${t.name}: ${t.description}`)
    .join("\n");
}

export function isToolRegistered(name: string): boolean {
  return registry.has(name);
}
