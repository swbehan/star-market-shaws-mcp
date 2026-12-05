import { describe, expect, it } from "vitest";
import { scrub } from "../../scripts/scrub.js";

describe("scrub", () => {
  it("replaces emails anywhere in strings", () => {
    expect(scrub({ a: "x@y.com", b: "contact me at jane.doe@example.org today" })).toEqual({
      a: "<email>",
      b: "contact me at <email> today",
    });
  });

  it("redacts values under sensitive keys, case-insensitively", () => {
    const keys = [
      "email",
      "firstName",
      "lastName",
      "phone",
      "address",
      "addressLine1",
      "street",
      "zip",
      "postalCode",
      "customerId",
      "householdId",
      "clubCard",
      "loyaltyNumber",
      "token",
      "accessToken",
      "refreshToken",
      "authorization",
      "cookie",
      "uuid",
      "memberId",
      "hhid",
      "userId",
      "visitorId",
      "zipCode",
      "requestedZipcode",
      "deliveryZipCode",
    ];
    for (const key of keys) {
      expect(scrub({ [key]: "secret" }), key).toEqual({ [key]: "<redacted>" });
      expect(scrub({ [key.toUpperCase()]: 42 }), key).toEqual({
        [key.toUpperCase()]: "<redacted>",
      });
    }
  });

  it("replaces UUIDs inside strings", () => {
    expect(scrub({ path: "/customers/335a3e82-812f-4599-805d-a6fa8e9fea46/stores" })).toEqual({
      path: "/customers/<uuid>/stores",
    });
  });

  it("replaces extra literal values the caller names, such as the recorder's ZIP code", () => {
    expect(scrub({ note: "near 02215", count: 2215 }, ["02215"])).toEqual({
      note: "near <redacted>",
      count: 2215,
    });
  });

  it("keeps product data", () => {
    const product = { name: "Bananas", price: 0.29, upc: "000000004011" };
    expect(scrub(product)).toEqual(product);
  });

  it("walks arrays and nested objects", () => {
    expect(scrub({ list: [{ inner: { email: "a@b.co" } }, "z@z.io", 3] })).toEqual({
      list: [{ inner: { email: "<redacted>" } }, "<email>", 3],
    });
  });

  it("does not mutate its input", () => {
    const input = { email: "a@b.co", nested: { phone: "555" } };
    const copy = structuredClone(input);
    scrub(input);
    expect(input).toEqual(copy);
  });
});
