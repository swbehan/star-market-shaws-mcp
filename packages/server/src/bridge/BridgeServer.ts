import type { AddressInfo } from "node:net";
import { type WebSocket, WebSocketServer } from "ws";
import {
  ApiChangedError,
  BridgeBusyError,
  BridgeResponseSchema,
  NotConnectedError,
  type OperationName,
} from "@smsmcp/shared";
import type { BridgeState, ExtensionBridge } from "./ExtensionBridge";
import { PendingRequests } from "./PendingRequests";

export type BridgeServerOptions = {
  port: number;
  allowedOrigin: string;
  timeoutMs?: number;
  heartbeatMs?: number;
  retryMs?: number;
};

/**
 * The server's end of the local connection. Listens on 127.0.0.1 only and accepts only the
 * extension's own origin; any web page or other extension is refused.
 */
export class BridgeServer implements ExtensionBridge {
  private server: WebSocketServer | null = null;
  private socket: WebSocket | null = null;
  private heartbeat: NodeJS.Timeout | null = null;
  private retry: NodeJS.Timeout | null = null;
  private currentState: BridgeState = "listening";
  private readonly pending: PendingRequests;

  constructor(private readonly options: BridgeServerOptions) {
    this.pending = new PendingRequests(options.timeoutMs ?? 20_000);
  }

  /** Resolves once the port is ours or known to be taken. A taken port is retried until it frees up. */
  start(): Promise<void> {
    return new Promise((resolve) => {
      const server = new WebSocketServer({
        host: "127.0.0.1",
        port: this.options.port,
        verifyClient: (info: { origin: string }) => info.origin === this.options.allowedOrigin,
      });
      server.once("listening", () => {
        server.removeAllListeners("error");
        server.on("error", () => undefined);
        this.server = server;
        this.currentState = "listening";
        this.startHeartbeat();
        resolve();
      });
      server.once("error", () => {
        server.close();
        this.currentState = "port-taken";
        this.scheduleRetry();
        resolve();
      });
      server.on("connection", (socket) => this.adopt(socket));
    });
  }

  async stop(): Promise<void> {
    if (this.heartbeat) clearInterval(this.heartbeat);
    if (this.retry) clearTimeout(this.retry);
    this.socket?.terminate();
    await new Promise<void>((resolve) =>
      this.server ? this.server.close(() => resolve()) : resolve(),
    );
  }

  port(): number {
    return (this.server?.address() as AddressInfo | null)?.port ?? this.options.port;
  }

  state(): BridgeState {
    return this.currentState;
  }

  isConnected(): boolean {
    return this.socket?.readyState === 1;
  }

  call(operation: OperationName, params: unknown): Promise<unknown> {
    if (this.currentState === "port-taken") return Promise.reject(new BridgeBusyError());
    if (!this.isConnected()) return Promise.reject(new NotConnectedError());
    const { id, result } = this.pending.open();
    this.socket!.send(JSON.stringify({ id, operation, params }));
    return result;
  }

  private adopt(socket: WebSocket): void {
    this.socket?.close();
    this.socket = socket;
    socket.on("message", (data) => this.receive(String(data)));
    socket.on("close", () => {
      if (this.socket !== socket) return;
      this.socket = null;
      this.pending.failAll(new NotConnectedError());
    });
  }

  private receive(text: string): void {
    const parsed = this.parse(text);
    const reply = BridgeResponseSchema.safeParse(parsed);
    if (reply.success) return this.pending.settle(reply.data);
    const id = (parsed as { id?: unknown } | null)?.id;
    if (typeof id === "string") this.pending.fail(id, new ApiChangedError("extension reply"));
  }

  private parse(text: string): unknown {
    try {
      return JSON.parse(text);
    } catch {
      return null;
    }
  }

  private startHeartbeat(): void {
    const everyMs = this.options.heartbeatMs ?? 20_000;
    this.heartbeat = setInterval(
      () => this.socket?.send(JSON.stringify({ kind: "heartbeat" })),
      everyMs,
    );
    this.heartbeat.unref();
  }

  private scheduleRetry(): void {
    this.retry = setTimeout(() => void this.start(), this.options.retryMs ?? 5_000);
    this.retry.unref();
  }
}
