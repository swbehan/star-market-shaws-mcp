import type { Transport } from "@modelcontextprotocol/sdk/shared/transport.js";
import { describe, expect, it } from "vitest";
import { ServeCommand } from "../../packages/server/src/cli/ServeCommand";

function setup(closeAdapter: () => Promise<void> = async () => undefined) {
  const events: string[] = [];
  const logs: string[] = [];
  let close!: () => void;
  const closed = new Promise<void>((resolve) => {
    close = resolve;
  });
  const transport = {} as Transport;
  const bridge = {
    start: async () => void events.push("start"),
    stop: async () => void events.push("stop"),
    state: () => "listening" as const,
    port: () => 47823,
  };
  const adapter = {
    connect: async (t: Transport) => {
      events.push(t === transport ? "connect" : "connect-wrong-transport");
    },
    close: async () => {
      events.push("close");
      await closeAdapter();
    },
  };
  const command = new ServeCommand(bridge, adapter, (line) => logs.push(line), {
    transport: () => transport,
    closed,
  });
  return { command, events, logs, close };
}

describe("ServeCommand", () => {
  it("keeps running until the client goes away", async () => {
    const { command, events, close } = setup();
    let done = false;
    const run = command.run().then((code) => {
      done = true;
      return code;
    });
    await new Promise((r) => setTimeout(r, 20));
    expect(done).toBe(false);
    expect(events).toEqual(["start", "connect"]);
    close();
    expect(await run).toBe(0);
  });

  it("closes the adapter and frees the bridge once the client is gone", async () => {
    const { command, events, logs, close } = setup();
    const run = command.run();
    close();
    await run;
    expect(events).toEqual(["start", "connect", "close", "stop"]);
    expect(logs).toContain("Claude Code closed the connection; stopping.");
  });

  it("still frees the bridge when closing the adapter throws", async () => {
    const { command, events, close } = setup(async () => {
      throw new Error("adapter close failed");
    });
    const run = command.run();
    close();
    await expect(run).rejects.toThrow("adapter close failed");
    expect(events).toEqual(["start", "connect", "close", "stop"]);
  });
});
