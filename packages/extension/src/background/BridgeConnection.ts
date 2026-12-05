import { type BridgeRequest, BridgeRequestSchema, type BridgeResponse } from "@smsmcp/shared";

export type SocketLike = {
  readyState: number;
  send(data: string): void;
  close(): void;
  onopen: (() => void) | null;
  onmessage: ((event: { data: unknown }) => void) | null;
  onclose: (() => void) | null;
  onerror: (() => void) | null;
};

export type Dispatcher = { handle(request: BridgeRequest): Promise<BridgeResponse> };

const OPEN = 1;
const CLOSED = 3;

/** The extension's side of the local WebSocket to the MCP server. Call `ensureConnected` often. */
export class BridgeConnection {
  private socket: SocketLike | null = null;

  constructor(
    private readonly url: string,
    private readonly dispatcher: Dispatcher,
    private readonly socketFactory: (url: string) => SocketLike,
  ) {}

  isConnected(): boolean {
    return this.socket?.readyState === OPEN;
  }

  ensureConnected(): void {
    if (this.socket && this.socket.readyState !== CLOSED) return;
    const socket = this.socketFactory(this.url);
    socket.onmessage = (event) => void this.answer(socket, event.data);
    socket.onclose = () => this.forget(socket);
    socket.onerror = () => this.forget(socket);
    this.socket = socket;
  }

  private forget(socket: SocketLike): void {
    if (this.socket === socket) this.socket = null;
  }

  private async answer(socket: SocketLike, data: unknown): Promise<void> {
    const request = BridgeRequestSchema.safeParse(this.parse(data));
    if (!request.success) return;
    const reply = await this.dispatcher.handle(request.data);
    if (socket.readyState === OPEN) socket.send(JSON.stringify(reply));
  }

  private parse(data: unknown): unknown {
    try {
      return JSON.parse(String(data));
    } catch {
      return null;
    }
  }
}
