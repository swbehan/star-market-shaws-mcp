import { z } from "zod";
import type { ExtensionBridge } from "../bridge/ExtensionBridge";
import type { AddedItemsStore } from "../config/AddedItemsStore";
import { productIdInput, userAskedInput } from "./cartInputs";
import { changeText, readCart, userItemRefusal } from "./cartResult";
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
    const refusal = userItemRefusal(this.added, input.product_id, input.user_asked);
    if (refusal) return { text: refusal };
    const raw = await bridge.call("cart-remove", { productId: input.product_id });
    const cart = readCart(raw, this.added);
    this.added.remove(cart.banner, input.product_id);
    return { text: changeText(`Removed ${input.product_id}.`, cart, input.product_id), data: cart };
  }
}
