import { z } from "zod";
import {
  BridgeBusyError,
  ConnectionInfoSchema,
  NotConnectedError,
  NotLoggedInError,
} from "@smsmcp/shared";
import type { ExtensionBridge } from "../bridge/ExtensionBridge";
import type { Tool } from "./Tool";
import type { ToolResult } from "./ToolResult";
import { STORE_NAME } from "./ToolRegistry";

const HOME_URLS = {
  starmarket: "https://www.starmarket.com/",
  shaws: "https://www.shaws.com/",
} as const;

export class ConnectionStatusTool implements Tool<Record<string, never>> {
  readonly name = "connection_status";
  readonly description =
    "Check that the Chrome extension is connected and the user is logged in to Star Market or Shaw's. Call this first if another tool reports a connection problem.";
  readonly input = z.object({});

  async execute(_input: Record<string, never>, bridge: ExtensionBridge): Promise<ToolResult> {
    if (bridge.state() === "port-taken")
      return { text: new BridgeBusyError().userMessage(STORE_NAME) };
    if (!bridge.isConnected()) return { text: new NotConnectedError().userMessage(STORE_NAME) };
    const info = ConnectionInfoSchema.parse(await bridge.call("connection", {}));
    const store = info.storeName ?? STORE_NAME;
    if (!info.loggedIn) {
      const home = info.banner ? HOME_URLS[info.banner] : HOME_URLS.starmarket;
      return { text: new NotLoggedInError(home).userMessage(store), data: info };
    }
    const town = info.storeTown ? ` (${info.storeTown} store)` : "";
    return { text: `Connected to ${store}${town}. You're logged in.`, data: info };
  }
}
