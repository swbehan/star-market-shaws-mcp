import { describe, expect, it } from "vitest";
import type { BridgeRequest, BridgeResponse } from "@smsmcp/shared";
import {
  BridgeConnection,
  type SocketLike,
} from "../../packages/extension/src/background/BridgeConnection";

class FakeSocket implements SocketLike {
  readyState = 0;
  sent: string[] = [];
  onopen: (() => void) | null = null;
  onmessage: ((event: { data: unknown }) => void) | null = null;
  onclose: (() => void) | null = null;
  onerror: (() => void) | null = null;
  send(data: string) {
    this.sent.push(data);
  }
  close() {
    this.readyState = 3;
    this.onclose?.();
  }
  open() {
    this.readyState = 1;
    this.onopen?.();
  }
}

const dispatcher = {
  handle: async (request: BridgeRequest): Promise<BridgeResponse> => ({
    id: request.id,
    ok: true,
    data: "pong",
  }),
};

describe("BridgeConnection", () => {
  it("answers each valid request on the socket", async () => {
    const sockets: FakeSocket[] = [];
    const connection = new BridgeConnection("ws://127.0.0.1:1", dispatcher, () => {
      const socket = new FakeSocket();
      sockets.push(socket);
      return socket;
    });
    connection.ensureConnected();
    sockets[0]!.open();
    expect(connection.isConnected()).toBe(true);
    sockets[0]!.onmessage?.({
      data: JSON.stringify({ id: "9", operation: "connection", params: {} }),
    });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(sockets[0]!.sent.map((s) => JSON.parse(s))).toEqual([
      { id: "9", ok: true, data: "pong" },
    ]);
  });

  it("ignores messages that aren't bridge requests", async () => {
    const socket = new FakeSocket();
    const connection = new BridgeConnection("ws://x", dispatcher, () => socket);
    connection.ensureConnected();
    socket.open();
    socket.onmessage?.({ data: "{not json" });
    socket.onmessage?.({ data: JSON.stringify({ id: "1", operation: "checkout", params: {} }) });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(socket.sent).toEqual([]);
  });

  it("doesn't open a second socket while one is open, and reconnects after a close", () => {
    let created = 0;
    const sockets: FakeSocket[] = [];
    const connection = new BridgeConnection("ws://x", dispatcher, () => {
      created++;
      const socket = new FakeSocket();
      sockets.push(socket);
      return socket;
    });
    connection.ensureConnected();
    sockets[0]!.open();
    connection.ensureConnected();
    expect(created).toBe(1);
    sockets[0]!.close();
    expect(connection.isConnected()).toBe(false);
    connection.ensureConnected();
    expect(created).toBe(2);
  });
});
