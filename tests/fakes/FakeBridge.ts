import type { OperationName } from "@smsmcp/shared";
import type {
  BridgeState,
  ExtensionBridge,
} from "../../packages/server/src/bridge/ExtensionBridge";

/** A bridge whose replies are scripted per operation. Records every call. */
export class FakeBridge implements ExtensionBridge {
  readonly calls: { operation: OperationName; params: unknown }[] = [];
  connected = true;
  bridgeState: BridgeState = "listening";

  constructor(
    private readonly replies: Partial<Record<OperationName, () => Promise<unknown>>> = {},
  ) {}

  async call(operation: OperationName, params: unknown): Promise<unknown> {
    this.calls.push({ operation, params });
    const reply = this.replies[operation];
    if (!reply) throw new Error(`no scripted reply for ${operation}`);
    return reply();
  }

  isConnected(): boolean {
    return this.connected;
  }

  state(): BridgeState {
    return this.bridgeState;
  }
}
