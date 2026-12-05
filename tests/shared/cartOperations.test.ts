import { describe, expect, it } from "vitest";
import {
  AddToCartOperation,
  CartRejectedError,
  GetCartOperation,
  InvalidInputError,
  NotLoggedInError,
  RemoveFromCartOperation,
  RequestGuard,
  UpdateCartItemOperation,
} from "@smsmcp/shared";
import { FAKE_SECRETS, starMarketContext } from "../fakes/accountContext";
import { FakeRuntime } from "../fakes/FakeRuntime";
import { fixture } from "../fakes/fixtures";

const guard = new RequestGuard();
const ok = (name: string) => ({ status: 200, body: fixture(name).response });
const CART_PATH = "/abs/pub/erums/cartservice/api/v2/cart";
const ctx = starMarketContext();
const noSecrets = (value: unknown) => {
  for (const secret of Object.values(FAKE_SECRETS))
    expect(JSON.stringify(value)).not.toContain(secret);
};
type Body = { cartItemsList: Record<string, unknown>[]; preferenceList: unknown };

describe("GetCartOperation", () => {
  const operation = new GetCartOperation(guard);

  it("reads the cart with the account's store, login token and the cart key", async () => {
    const runtime = new FakeRuntime(ok("cart-get"));
    const cart = await operation.run(ctx, {}, runtime);
    expect(cart.lines).toHaveLength(2);
    const [request] = runtime.fetched;
    expect(request!.method).toBe("POST");
    expect(request!.url.host).toBe("www.starmarket.com");
    expect(request!.url.pathname).toBe(`${CART_PATH}/customer/${FAKE_SECRETS.customerId}`);
    expect(Object.fromEntries(request!.url.searchParams)).toEqual({
      storeId: "9001",
      serviceType: "DELIVERY",
      zipCode: FAKE_SECRETS.zipCode,
      cartCategoryList: "1P,3P_MARKETPLACE,1P_Wine",
    });
    expect(request!.headers).toEqual({
      Authorization: `Bearer ${FAKE_SECRETS.shopToken}`,
      "ocp-apim-subscription-key": "ce4dc2965ed34e6288cdad05f2ef2ed2",
    });
    expect(request!.body).toEqual({ preferenceList: [{ cartCategory: "1P_WINE" }] });
    noSecrets(cart);
  });

  it("reports a logged-out session", async () => {
    await expect(
      operation.run(ctx, {}, new FakeRuntime({ status: 401, body: {} })),
    ).rejects.toThrow(NotLoggedInError);
  });
});

describe("AddToCartOperation", () => {
  const operation = new AddToCartOperation(guard);

  it("reads the cart, then adds the product", async () => {
    const runtime = new FakeRuntime([ok("cart-get-empty"), ok("cart-add")]);
    const cart = await operation.run(ctx, { productId: "970004172", quantity: 1 }, runtime);
    expect(runtime.fetched).toHaveLength(2);
    const write = runtime.fetched[1]!;
    expect(write.method).toBe("POST");
    expect(write.url.pathname).toBe(`${CART_PATH}/items`);
    expect(write.body).toEqual({
      preferenceList: [{ cartCategory: "1P_WINE" }],
      cartItemsList: [{ itemId: "970004172", qty: 1, comments: "", isSnsSub: false }],
      cartCategory: "abs",
    });
    expect(cart.lines[0]).toMatchObject({ productId: "970004172", quantity: 1 });
    noSecrets(cart);
  });

  it("refuses a product already in the cart and changes nothing", async () => {
    const runtime = new FakeRuntime([ok("cart-add")]);
    await expect(
      operation.run(ctx, { productId: "970004172", quantity: 2 }, runtime),
    ).rejects.toThrow(
      new InvalidInputError(
        "970004172 is already in your cart (quantity 1); use update_cart_item to change it",
      ),
    );
    expect(runtime.fetched).toHaveLength(1);
  });

  it("passes on the store's refusal", async () => {
    const refused = {
      status: 200,
      body: {
        ...(fixture("cart-get-empty").response as object),
        errors: [{ message: "Item not available" }],
      },
    };
    const runtime = new FakeRuntime([ok("cart-get-empty"), refused]);
    await expect(
      operation.run(ctx, { productId: "970004172", quantity: 1 }, runtime),
    ).rejects.toThrow(CartRejectedError);
  });

  it("passes on a refusal sent with an error status", async () => {
    const refused = { status: 400, body: { errors: [{ message: "Item not available" }] } };
    const runtime = new FakeRuntime([ok("cart-get-empty"), refused]);
    await expect(
      operation.run(ctx, { productId: "970004172", quantity: 1 }, runtime),
    ).rejects.toThrow(new CartRejectedError("Item not available"));
  });

  it.each([
    [{ productId: "970004172", quantity: 0 }],
    [{ productId: "abc", quantity: 1 }],
    [{ productId: "970004172", quantity: 100 }],
  ])("rejects params %o", (params) => {
    expect(operation.paramsSchema.safeParse(params).success).toBe(false);
  });
});

describe("UpdateCartItemOperation", () => {
  const operation = new UpdateCartItemOperation(guard);

  it("sends the new quantity with the line's entry id", async () => {
    const runtime = new FakeRuntime([ok("cart-add"), ok("cart-update")]);
    const cart = await operation.run(ctx, { productId: "970004172", quantity: 2 }, runtime);
    const body = runtime.fetched[1]!.body as Body;
    expect(runtime.fetched[1]!.method).toBe("POST");
    expect(body.cartItemsList).toEqual([
      { itemId: "970004172", qty: 2, comments: "", entryId: 1, isSnsSub: false },
    ]);
    expect(cart.lines[0]!.quantity).toBe(2);
  });

  it("says when the product isn't in the cart and changes nothing", async () => {
    const runtime = new FakeRuntime([ok("cart-add")]);
    await expect(operation.run(ctx, { productId: "123", quantity: 2 }, runtime)).rejects.toThrow(
      new InvalidInputError("123 isn't in your cart"),
    );
    expect(runtime.fetched).toHaveLength(1);
  });
});

describe("RemoveFromCartOperation", () => {
  const operation = new RemoveFromCartOperation(guard);

  it("deletes the line by its entry id", async () => {
    const runtime = new FakeRuntime([ok("cart-add"), ok("cart-remove")]);
    const cart = await operation.run(ctx, { productId: "970004172" }, runtime);
    const write = runtime.fetched[1]!;
    expect(write.method).toBe("DELETE");
    expect(write.url.pathname).toBe(`${CART_PATH}/items`);
    expect((write.body as Body).cartItemsList).toEqual([{ itemId: "970004172", entryId: 1 }]);
    expect(cart.lines).toEqual([]);
  });

  it("says when the product isn't in the cart and changes nothing", async () => {
    const runtime = new FakeRuntime([ok("cart-add")]);
    await expect(operation.run(ctx, { productId: "123" }, runtime)).rejects.toThrow(
      new InvalidInputError("123 isn't in your cart"),
    );
    expect(runtime.fetched).toHaveLength(1);
  });
});
