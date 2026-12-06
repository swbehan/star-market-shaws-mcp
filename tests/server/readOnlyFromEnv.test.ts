import { describe, expect, it } from "vitest";
import { readOnlyFromEnv } from "../../packages/server/src/config/readOnlyFromEnv";

function run(value: string | undefined) {
  const warnings: string[] = [];
  return { result: readOnlyFromEnv(value, (line) => warnings.push(line)), warnings };
}

describe("readOnlyFromEnv", () => {
  it.each(["1", "true", "TRUE", "True"])("turns on for %s", (value) => {
    expect(run(value)).toEqual({ result: true, warnings: [] });
  });

  it.each([undefined, "", "0", "false"])("stays off for %s without a warning", (value) => {
    expect(run(value)).toEqual({ result: false, warnings: [] });
  });

  it("stays off and warns for a value it doesn't understand", () => {
    expect(run("yes")).toEqual({
      result: false,
      warnings: [
        'STORE_MCP_READ_ONLY="yes" isn\'t understood; read-only mode is off. Use 1 or true to turn it on.',
      ],
    });
  });
});
