import { z } from "zod";
import type { ExtensionBridge } from "../bridge/ExtensionBridge";
import type { AddedItemsStore } from "../config/AddedItemsStore";
import { readCart } from "./cartResult";
import { formatCart } from "./formatCart";
import type { Tool } from "./Tool";
import type { ToolResult } from "./ToolResult";

export class GetCartTool implements Tool<Record<string, never>> {
  readonly name = "get_cart";
  readonly writes = false;
  readonly description =
    "Read the user's whole cart: every line with quantity, price and line total, whether Claude or the user added it, and the store's totals (regular, savings, estimated, with fees). Read it before adding, to avoid duplicates.";
  readonly input = z.object({});

  constructor(private readonly added: AddedItemsStore) {}

  async execute(_input: Record<string, never>, bridge: ExtensionBridge): Promise<ToolResult> {
    const cart = readCart(await bridge.call("cart", {}), this.added);
    this.added.keepOnly(
      cart.banner,
      cart.lines.map((line) => line.productId),
    );
    return { text: formatCart(cart), data: cart };
  }
}
