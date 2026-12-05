import type { OperationName } from "@smsmcp/shared";

export type BridgeState = "listening" | "port-taken";

/** How tools reach the browser extension. */
export interface ExtensionBridge {
  call(operation: OperationName, params: unknown): Promise<unknown>;
  isConnected(): boolean;
  state(): BridgeState;
}
