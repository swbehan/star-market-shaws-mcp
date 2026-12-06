import type { z } from "zod";

/** One MCP prompt. Adding a prompt means adding a class like this and one line in `main.ts`. */
export interface Prompt {
  readonly name: string;
  readonly description: string;
  readonly args: z.ZodRawShape;
  render(args: Record<string, string | undefined>): string;
}
