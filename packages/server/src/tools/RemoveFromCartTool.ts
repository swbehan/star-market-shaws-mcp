import { z } from "zod";
import type { ExtensionBridge } from "../bridge/ExtensionBridge";
import type { AddedItemsStore } from "../config/AddedItemsStore";
import { productIdInput, userAskedInput } from "./cartInputs";
import { cartWriteCheck } from "./cartWriteCheck";
import { changeText, inCart, readCart } from "./cartResult";
import type { Tool } from "./Tool";
import type { ToolResult } from "./ToolResult";

const Input = z.object({ product_id: productIdInput, user_asked: userAskedInput });
type Input = z.infer<typeof Input>;

export class RemoveFromCartTool implements Tool<Input> {
  readonly name = "remove_from_cart";
  readonly writes = true;
  readonly description =
    "Remove a product from the cart. Items the user added need user_asked: true, and only when the user asked.";
  readonly input = Input;

  constructor(private readonly added: AddedItemsStore) {}

  async execute(input: Input, bridge: ExtensionBridge): Promise<ToolResult> {
    const current = readCart(await bridge.call("cart", {}), this.added);
    const refusal = cartWriteCheck(current, input.product_id, input.user_asked, this.added);
    if (refusal) return { text: refusal };
    const raw = await bridge.call("cart-remove", { productId: input.product_id });
    const cart = readCart(raw, this.added);
    const stillThere = inCart(cart, input.product_id);
    if (!stillThere) this.added.remove(cart.banner, input.product_id);
    const summary = stillThere
      ? `${input.product_id} is still in your cart.`
      : `Removed ${input.product_id}.`;
    return { text: changeText(summary, cart, input.product_id), data: cart };
  }
}
