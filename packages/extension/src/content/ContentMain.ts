import {
  ApiChangedError,
  type BridgeRequest,
  type BridgeResponse,
  type ConnectionInfo,
  InvalidInputError,
  NotLoggedInError,
  type OperationRegistry,
  type OperationRuntime,
  StoreMcpError,
} from "@smsmcp/shared";
import type { AccountContextLoader } from "./AccountContextLoader";
import type { RateLimiter } from "./RateLimiter";

export type StoreLocation = () => { town: string } | null;

export type ContentMainDeps = {
  operations: OperationRegistry;
  contexts: AccountContextLoader;
  runtime: OperationRuntime;
  limiter: RateLimiter;
  storeLocation: StoreLocation;
};

/** Answers bridge requests inside a store tab. Replies carry results or an error code, nothing else. */
export class ContentMain {
  constructor(private readonly deps: ContentMainDeps) {}

  async handle(request: BridgeRequest): Promise<BridgeResponse> {
    try {
      const data =
        request.operation === "connection" ? await this.connection() : await this.run(request);
      return { id: request.id, ok: true, data };
    } catch (error) {
      const known = error instanceof StoreMcpError ? error : new ApiChangedError(request.operation);
      return { id: request.id, ok: false, error: known.toWire() };
    }
  }

  private async run(request: BridgeRequest): Promise<unknown> {
    const operation = this.deps.operations.get(request.operation);
    const params = operation.paramsSchema.safeParse(request.params);
    if (!params.success)
      throw new InvalidInputError(params.error.issues[0]?.message ?? "bad input");
    const ctx = await this.deps.contexts.load();
    await this.deps.limiter.wait();
    return operation.run(ctx, params.data, this.deps.runtime);
  }

  private async connection(): Promise<ConnectionInfo> {
    const banner = this.deps.contexts.banner();
    const base = { connected: true, banner: banner.id, storeName: banner.displayName };
    try {
      await this.deps.contexts.load();
      return { ...base, storeTown: this.deps.storeLocation()?.town ?? null, loggedIn: true };
    } catch (error) {
      if (!(error instanceof NotLoggedInError)) throw error;
      return { ...base, storeTown: null, loggedIn: false };
    }
  }
}
