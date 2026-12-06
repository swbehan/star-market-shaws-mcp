import {
  InvalidInputError,
  ReadOnlyModeError,
  StoreMcpError,
  storeNames,
  supportedBanners,
} from "@smsmcp/shared";
import type { ExtensionBridge } from "../bridge/ExtensionBridge";
import type { Tool } from "./Tool";
import type { ToolResult } from "./ToolResult";

/** Used in error messages, since the server can't know which enabled store the browser uses. */
export const STORE_NAME = storeNames(supportedBanners());

export class ToolRegistry {
  constructor(
    private readonly tools: readonly Tool[],
    private readonly options: { readOnly: boolean },
  ) {}

  /** The tools Claude is offered. In read-only mode the write tools aren't offered at all. */
  list(): readonly Tool[] {
    return this.options.readOnly ? this.tools.filter((tool) => !tool.writes) : this.tools;
  }

  async run(name: string, rawInput: unknown, bridge: ExtensionBridge): Promise<ToolResult> {
    try {
      const tool = this.tools.find((candidate) => candidate.name === name);
      if (!tool) throw new InvalidInputError(`unknown tool "${name}"`);
      if (tool.writes && this.options.readOnly) throw new ReadOnlyModeError();
      const input = tool.input.safeParse(rawInput ?? {});
      if (!input.success)
        throw new InvalidInputError(input.error.issues[0]?.message ?? "bad input");
      return await tool.execute(input.data, bridge);
    } catch (error) {
      if (error instanceof StoreMcpError) return { text: error.userMessage(STORE_NAME) };
      return { text: "Unexpected error." };
    }
  }
}
