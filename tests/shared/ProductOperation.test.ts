import { describe, expect, it } from "vitest";
import {
  ApiChangedError,
  InvalidInputError,
  NotLoggedInError,
  ProductOperation,
  RequestGuard,
} from "@smsmcp/shared";
import { FAKE_SECRETS, starMarketContext } from "../fakes/accountContext";
import { FakeRuntime } from "../fakes/FakeRuntime";
import { fixture } from "../fakes/fixtures";

const operation = new ProductOperation(new RequestGuard());

describe("ProductOperation", () => {
  it("returns the product from a details reply", async () => {
    const runtime = new FakeRuntime({ status: 200, body: fixture("product").response });
    const product = await operation.run(starMarketContext(), { productId: "970004172" }, runtime);
    expect(product).toMatchObject({
      id: "970004172",
      price: 7.49,
      aisle: "Meat & Seafood",
      maxQuantity: 20,
    });
  });

  it("asks the store's own host and never puts account details in the URL", async () => {
    const runtime = new FakeRuntime({ status: 200, body: fixture("product").response });
    await operation.run(starMarketContext(), { productId: "970004172" }, runtime);
    const url = runtime.fetched[0]!.url;
    expect(url.host).toBe("www.starmarket.com");
    expect(url.searchParams.get("bpn")).toBe("970004172");
    expect(url.searchParams.get("storeId")).toBe("9001");
    for (const secret of Object.values(FAKE_SECRETS)) expect(url.toString()).not.toContain(secret);
  });

  it("reports a logged-out session", async () => {
    const runtime = new FakeRuntime({ status: 401, body: {} });
    await expect(operation.run(starMarketContext(), { productId: "1" }, runtime)).rejects.toThrow(
      NotLoggedInError,
    );
  });

  it("reports server errors as a changed site", async () => {
    const runtime = new FakeRuntime({ status: 500, body: {} });
    await expect(operation.run(starMarketContext(), { productId: "1" }, runtime)).rejects.toThrow(
      ApiChangedError,
    );
  });

  it("says so when no product has that id", async () => {
    const runtime = new FakeRuntime({
      status: 200,
      body: { catalog: { response: { numFound: 0, docs: [] } } },
    });
    await expect(operation.run(starMarketContext(), { productId: "1" }, runtime)).rejects.toThrow(
      InvalidInputError,
    );
  });

  it("only accepts numeric product ids", () => {
    expect(operation.paramsSchema.safeParse({ productId: "abc" }).success).toBe(false);
  });
});
