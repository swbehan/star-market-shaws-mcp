import { z } from "zod";
import type { ExtensionBridge } from "../bridge/ExtensionBridge";
import type { AddedItemsStore } from "../config/AddedItemsStore";
import { productIdInput, quantityInput, userAskedInput } from "./cartInputs";
import { cartWriteCheck } from "./cartWriteCheck";
import { changeText, readCart } from "./cartResult";
import type { Tool } from "./Tool";
import type { ToolResult } from "./ToolResult";

const Input = z.object({
  product_id: productIdInput,
  quantity: quantityInput,
  user_asked: userAskedInput,
});
type Input = z.infer<typeof Input>;

export class UpdateCartItemTool implements Tool<Input> {
  readonly name = "update_cart_item";
  readonly writes = true;
  readonly description =
    "Set the quantity of a product already in the cart. To remove it, use remove_from_cart. Items the user added need user_asked: true, and only when the user asked.";
  readonly input = Input;

  constructor(private readonly added: AddedItemsStore) {}

  async execute(input: Input, bridge: ExtensionBridge): Promise<ToolResult> {
    const current = readCart(await bridge.call("cart", {}), this.added);
    const refusal = cartWriteCheck(current, input.product_id, input.user_asked, this.added);
    if (refusal) return { text: refusal };
    const params = { productId: input.product_id, quantity: input.quantity };
    const cart = readCart(await bridge.call("cart-update", params), this.added);
    const summary = `Set ${input.product_id} to ${input.quantity}.`;
    return { text: changeText(summary, cart, input.product_id, input.quantity), data: cart };
  }
}
