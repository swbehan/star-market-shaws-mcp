/** Reads STORE_MCP_READ_ONLY: 1 or true (any case) turns read-only mode on. Anything else is off. */
export function readOnlyFromEnv(value: string | undefined, warn: (line: string) => void): boolean {
  const text = (value ?? "").toLowerCase();
  if (text === "1" || text === "true") return true;
  if (text !== "" && text !== "0" && text !== "false")
    warn(
      `STORE_MCP_READ_ONLY="${value}" isn't understood; read-only mode is off. Use 1 or true to turn it on.`,
    );
  return false;
}
