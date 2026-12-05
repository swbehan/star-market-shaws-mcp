import { z } from "zod";
import type { ExtensionBridge } from "../bridge/ExtensionBridge";
import type { AddedItemsStore } from "../config/AddedItemsStore";
import { productIdInput, quantityInput } from "./cartInputs";
import { changeText, inCart, markWhoAdded, readCart } from "./cartResult";
import type { Tool } from "./Tool";
import type { ToolResult } from "./ToolResult";

const Input = z.object({ product_id: productIdInput, quantity: quantityInput.default(1) });
type Input = z.infer<typeof Input>;

export class AddToCartTool implements Tool<Input> {
  readonly name = "add_to_cart";
  readonly writes = true;
  readonly description =
    "Add a product that isn't in the cart yet. Show the user the proposed items and cost first, and add only after they say yes. A product already in the cart is refused; use update_cart_item. Never checks out.";
  readonly input = Input;

  constructor(private readonly added: AddedItemsStore) {}

  async execute(input: Input, bridge: ExtensionBridge): Promise<ToolResult> {
    const params = { productId: input.product_id, quantity: input.quantity };
    const reply = readCart(await bridge.call("cart-add", params), this.added);
    if (!inCart(reply, input.product_id)) {
      const text = changeText(`The store didn't add ${input.product_id}.`, reply, input.product_id);
      return { text, data: reply };
    }
    this.added.add(reply.banner, input.product_id);
    const cart = markWhoAdded(reply, this.added);
    const summary = `Added ${input.product_id} × ${input.quantity}.`;
    return { text: changeText(summary, cart, input.product_id, input.quantity), data: cart };
  }
}
