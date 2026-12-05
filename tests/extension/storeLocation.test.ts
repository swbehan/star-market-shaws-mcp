import { describe, expect, it } from "vitest";
import { storeLocation } from "../../packages/extension/src/content/storeLocation";

const storage = (value: string | null) => ({ getItem: () => value });

describe("storeLocation", () => {
  it("reads only the town of the account's store", () => {
    const saved = JSON.stringify({
      storeId: "9001",
      storeAddress: "1 Example St",
      storeCity: "Exampletown",
      storeZipcode: "00000",
    });
    expect(storeLocation(storage(saved))).toEqual({ town: "Exampletown" });
  });

  it("returns null when nothing usable is saved", () => {
    expect(storeLocation(storage(null))).toBeNull();
    expect(storeLocation(storage("{broken"))).toBeNull();
    expect(storeLocation(storage(JSON.stringify({ storeId: "9001" })))).toBeNull();
  });
});
