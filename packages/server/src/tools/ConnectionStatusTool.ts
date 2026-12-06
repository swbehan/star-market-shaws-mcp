import { z } from "zod";
import {
  type BannerRegistry,
  BridgeBusyError,
  ConnectionInfoSchema,
  NotConnectedError,
  NotLoggedInError,
} from "@smsmcp/shared";
import type { ExtensionBridge } from "../bridge/ExtensionBridge";
import type { Tool } from "./Tool";
import type { ToolResult } from "./ToolResult";
import { STORE_NAME } from "./ToolRegistry";

const READ_ONLY_NOTE =
  "Read-only mode is on (STORE_MCP_READ_ONLY=1): Claude can search, read the cart, list coupons and estimate an order, but can't change the cart or clip coupons.";

export class ConnectionStatusTool implements Tool<Record<string, never>> {
  readonly name = "connection_status";
  readonly writes = false;
  readonly description =
    "Check that the Chrome extension is connected and the user is logged in to Star Market or Shaw's. Call this first if another tool reports a connection problem.";
  readonly input = z.object({});

  constructor(
    private readonly banners: BannerRegistry,
    private readonly readOnly = false,
  ) {}

  async execute(_input: Record<string, never>, bridge: ExtensionBridge): Promise<ToolResult> {
    if (bridge.state() === "port-taken")
      return { text: new BridgeBusyError().userMessage(STORE_NAME) };
    if (!bridge.isConnected()) return { text: new NotConnectedError().userMessage(STORE_NAME) };
    const info = ConnectionInfoSchema.parse(await bridge.call("connection", {}));
    const store = info.storeName ?? STORE_NAME;
    if (!info.loggedIn) {
      const [fallback] = this.banners.all();
      const home = (info.banner ? this.banners.get(info.banner) : fallback)?.homeUrl ?? "";
      return { text: new NotLoggedInError(home).userMessage(store), data: info };
    }
    const town = info.storeTown ? ` (${info.storeTown} store)` : "";
    const mode = this.readOnly ? ` ${READ_ONLY_NOTE}` : "";
    return { text: `Connected to ${store}${town}. You're logged in.${mode}`, data: info };
  }
}
