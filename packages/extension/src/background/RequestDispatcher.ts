import {
  ApiChangedError,
  type BridgeRequest,
  type BridgeResponse,
  BridgeResponseSchema,
  TabNotReadyError,
} from "@smsmcp/shared";
import type { StoreTabLocator } from "./StoreTabLocator";
import type { TabsApi } from "./TabsApi";

export type BridgeTabMessage = { kind: "bridge"; request: BridgeRequest };

/** Hands each request from Claude Code to a store tab's content script and checks what comes back. */
export class RequestDispatcher {
  constructor(
    private readonly locator: StoreTabLocator,
    private readonly tabs: TabsApi,
  ) {}

  async handle(request: BridgeRequest): Promise<BridgeResponse> {
    const tabId = await this.locator.find();
    const message: BridgeTabMessage = { kind: "bridge", request };
    let raw: unknown;
    try {
      raw = await this.tabs.send(tabId, message);
    } catch {
      return { id: request.id, ok: false, error: new TabNotReadyError().toWire() };
    }
    const reply = BridgeResponseSchema.safeParse(raw);
    if (reply.success) return reply.data;
    return { id: request.id, ok: false, error: new ApiChangedError(request.operation).toWire() };
  }
}
