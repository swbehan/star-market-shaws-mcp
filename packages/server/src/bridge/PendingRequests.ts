import { type BridgeResponse, errorFromWire, StoreTimeoutError } from "@smsmcp/shared";

type Waiter = {
  resolve: (data: unknown) => void;
  reject: (error: Error) => void;
  timer: NodeJS.Timeout;
};

/** Matches replies to the calls waiting for them, and gives up on calls that wait too long. */
export class PendingRequests {
  private readonly waiting = new Map<string, Waiter>();
  private nextId = 1;

  /** `timeoutMs` is how long this one call may wait for its reply. */
  open(timeoutMs: number): { id: string; result: Promise<unknown> } {
    const id = String(this.nextId++);
    const result = new Promise<unknown>((resolve, reject) => {
      const timer = setTimeout(() => this.fail(id, new StoreTimeoutError()), timeoutMs);
      this.waiting.set(id, { resolve, reject, timer });
    });
    return { id, result };
  }

  settle(reply: BridgeResponse): void {
    const waiter = this.take(reply.id);
    if (!waiter) return;
    if (reply.ok) waiter.resolve(reply.data);
    else waiter.reject(errorFromWire(reply.error));
  }

  fail(id: string, error: Error): void {
    this.take(id)?.reject(error);
  }

  failAll(error: Error): void {
    [...this.waiting.keys()].forEach((id) => this.fail(id, error));
  }

  private take(id: string): Waiter | undefined {
    const waiter = this.waiting.get(id);
    if (!waiter) return undefined;
    clearTimeout(waiter.timer);
    this.waiting.delete(id);
    return waiter;
  }
}
