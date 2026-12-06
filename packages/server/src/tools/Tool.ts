import type { z } from "zod";
import type { ExtensionBridge } from "../bridge/ExtensionBridge";
import type { ToolResult } from "./ToolResult";

/** One MCP tool. Adding a tool means adding a class like this and one line in `createToolRegistry`. */
export interface Tool<I = unknown> {
  readonly name: string;
  readonly description: string;
  /** True when the tool changes the cart or clips coupons. Read-only mode refuses these before they run. */
  readonly writes: boolean;
  readonly input: z.ZodObject;
  execute(input: I, bridge: ExtensionBridge): Promise<ToolResult>;
}
