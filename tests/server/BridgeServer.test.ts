import { afterEach, describe, expect, it } from "vitest";
import WebSocket from "ws";
import {
  ApiChangedError,
  BridgeBusyError,
  NotConnectedError,
  StoreTimeoutError,
  NotLoggedInError,
} from "@smsmcp/shared";
import { BridgeServer } from "../../packages/server/src/bridge/BridgeServer";

const ORIGIN = "chrome-extension://abcdefghijklmnopabcdefghijklmnop";
const servers: BridgeServer[] = [];
const sockets: WebSocket[] = [];

afterEach(async () => {
  sockets.splice(0).forEach((socket) => socket.close());
  await Promise.all(servers.splice(0).map((server) => server.stop()));
});

async function startServer(port = 0, timeoutMs = 2000, heartbeatMs = 20_000) {
  const server = new BridgeServer({ port, allowedOrigin: ORIGIN, timeoutMs, heartbeatMs });
  servers.push(server);
  await server.start();
  return server;
}

function connect(
  server: BridgeServer,
  origin: string,
  answer?: (request: { id: string; operation: string }) => unknown,
) {
  const socket = new WebSocket(`ws://127.0.0.1:${server.port()}`, { origin });
  sockets.push(socket);
  socket.on("message", (data) => {
    const request = JSON.parse(String(data));
    if (answer && request.id) socket.send(JSON.stringify(answer(request)));
  });
  return new Promise<WebSocket>((resolve, reject) => {
    socket.on("open", () => resolve(socket));
    socket.on("error", reject);
    socket.on("unexpected-response", () => reject(new Error("refused")));
  });
}

const until = async (check: () => boolean) => {
  for (let i = 0; i < 50 && !check(); i++) await new Promise((resolve) => setTimeout(resolve, 10));
};

describe("BridgeServer", () => {
  it("refuses connections from any other origin", async () => {
    const server = await startServer();
    await expect(connect(server, "https://evil.example")).rejects.toThrow();
    expect(server.isConnected()).toBe(false);
  });

  it("sends a call to the extension and resolves with its data", async () => {
    const server = await startServer();
    await connect(server, ORIGIN, (request) => ({
      id: request.id,
      ok: true,
      data: { operation: request.operation },
    }));
    await until(() => server.isConnected());
    await expect(server.call("search", { query: "milk" })).resolves.toEqual({
      operation: "search",
    });
  });

  it("fails fast when the extension isn't connected", async () => {
    const server = await startServer();
    const started = Date.now();
    await expect(server.call("connection", {})).rejects.toThrow(NotConnectedError);
    expect(Date.now() - started).toBeLessThan(100);
  });

  it("rebuilds the extension's error", async () => {
    const server = await startServer();
    await connect(server, ORIGIN, (request) => ({
      id: request.id,
      ok: false,
      error: { code: "not-logged-in", detail: "https://www.starmarket.com/" },
    }));
    await until(() => server.isConnected());
    await expect(server.call("product", { productId: "1" })).rejects.toThrow(NotLoggedInError);
  });

  it("treats a malformed reply as a changed site", async () => {
    const server = await startServer(0, 300);
    await connect(server, ORIGIN, (request) => ({ id: request.id, nonsense: true }));
    await until(() => server.isConnected());
    await expect(server.call("product", { productId: "1" })).rejects.toThrow(ApiChangedError);
  });

  it("times out as a slow store, not a lost connection, when the extension never answers", async () => {
    const server = await startServer(0, 50);
    await connect(server, ORIGIN);
    await until(() => server.isConnected());
    await expect(server.call("search", { query: "milk" })).rejects.toThrow(StoreTimeoutError);
  });

  it("gives a clip its own longer wait, and every other call the normal one", async () => {
    const server = await startServer(0, 100);
    const socket = await connect(server, ORIGIN);
    socket.on("message", (data) => {
      const request = JSON.parse(String(data));
      const reply = { id: request.id, ok: true, data: [] };
      if (request.id) setTimeout(() => socket.send(JSON.stringify(reply)), 250);
    });
    await until(() => server.isConnected());
    await expect(server.call("clip", { couponIds: ["1"] })).resolves.toEqual([]);
    await expect(server.call("coupons", {})).rejects.toThrow(StoreTimeoutError);
  });

  it("reports a busy port instead of crashing when another session owns it", async () => {
    const first = await startServer();
    const second = await startServer(first.port());
    expect(second.state()).toBe("port-taken");
    await expect(second.call("connection", {})).rejects.toThrow(BridgeBusyError);
  });

  it("takes over the port once the other session closes", async () => {
    const first = await startServer();
    const second = new BridgeServer({ port: first.port(), allowedOrigin: ORIGIN, retryMs: 20 });
    servers.push(second);
    await second.start();
    expect(second.state()).toBe("port-taken");
    await first.stop();
    await until(() => second.state() === "listening");
    await connect(second, ORIGIN);
    await until(() => second.isConnected());
  });

  it("fails a waiting call promptly when it stops", async () => {
    const server = new BridgeServer({ port: 0, allowedOrigin: ORIGIN, timeoutMs: 5000 });
    await server.start();
    await connect(server, ORIGIN);
    await until(() => server.isConnected());
    const started = Date.now();
    const call = server.call("search", { query: "milk" });
    await server.stop();
    await expect(call).rejects.toThrow(NotConnectedError);
    expect(Date.now() - started).toBeLessThan(1000);
  });

  it("lets a newer connection with the extension's origin replace the current one", async () => {
    const server = await startServer();
    const first = await connect(server, ORIGIN);
    const closed = new Promise<void>((resolve) => first.on("close", () => resolve()));
    await connect(server, ORIGIN, (request) => ({ id: request.id, ok: true, data: "second" }));
    await closed;
    await until(() => server.isConnected());
    await expect(server.call("search", { query: "milk" })).resolves.toBe("second");
  });

  it("sends heartbeats so the extension's worker stays awake", async () => {
    const server = await startServer(0, 2000, 20);
    const socket = await connect(server, ORIGIN);
    const received: string[] = [];
    socket.on("message", (data) => received.push(String(data)));
    await until(() => received.length > 0);
    expect(JSON.parse(received[0]!)).toEqual({ kind: "heartbeat" });
  });
});
