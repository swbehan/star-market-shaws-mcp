/** What a tool hands back: a sentence or list for Claude to read, plus the same facts as data. */
export type ToolResult = { text: string; data?: unknown };
