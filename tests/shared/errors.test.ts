import { describe, expect, it } from "vitest";
import {
  ApiChangedError,
  BlockedRequestError,
  BridgeBusyError,
  CartRejectedError,
  InvalidInputError,
  ReadOnlyModeError,
  NotConnectedError,
  NoStoreTabError,
  NotLoggedInError,
  StoreMcpError,
  StoreTimeoutError,
  TabNotReadyError,
  errorFromWire,
} from "@smsmcp/shared";

const cases: [StoreMcpError, string][] = [
  [
    new NotConnectedError(),
    "The Star Market extension isn't connected. Open Chrome with the extension installed. Help: https://github.com/swbehan/star-market-shaws-mcp/blob/main/docs/SETUP.md#troubleshooting",
  ],
  [
    new BridgeBusyError(),
    "Another Claude Code session is using the Star Market extension right now. Close it or use that session.",
  ],
  [
    new NotLoggedInError("https://www.starmarket.com/"),
    "You're not logged in to Star Market. Log in at https://www.starmarket.com/ in Chrome, then try again.",
  ],
  [
    new ApiChangedError("search"),
    "Star Market's website changed (search). Update the package or report it at https://github.com/swbehan/star-market-shaws-mcp/issues.",
  ],
  [new BlockedRequestError("/checkout"), "Blocked: this tool never calls /checkout."],
  [new CartRejectedError("Item not available"), "The store didn't accept that: Item not available"],
  [new InvalidInputError("query is empty"), "Invalid input: query is empty"],
  [
    new ReadOnlyModeError(),
    "Read-only mode is on (STORE_MCP_READ_ONLY=1), so Claude can't change the cart or clip coupons. Ask the user to turn it off if they want Claude to do that.",
  ],
  [new TabNotReadyError(), "Reload your Star Market tab in Chrome, then try again."],
  [new StoreTimeoutError(), "Star Market didn't answer in time. Try again."],
  [
    new NoStoreTabError(["https://www.starmarket.com/"]),
    "No Star Market tab is open in Chrome. Open https://www.starmarket.com/, log in, then try again. This version supports Star Market only.",
  ],
];

describe("StoreMcpError subclasses", () => {
  it.each(cases)("%o renders its user message", (error, message) => {
    expect(error.userMessage("Star Market")).toBe(message);
  });

  it("use the banner name they are given", () => {
    expect(new ApiChangedError("cart").userMessage("Shaw's")).toContain("Shaw's website changed");
  });

  it.each(cases)("%o survives a trip over the bridge", (error) => {
    const back = errorFromWire(JSON.parse(JSON.stringify(error.toWire())));
    expect(back).toBeInstanceOf(error.constructor);
    expect(back.userMessage("Star Market")).toBe(error.userMessage("Star Market"));
  });

  it("turns an unknown wire code into an ApiChangedError", () => {
    expect(errorFromWire({ code: "nope" })).toBeInstanceOf(ApiChangedError);
  });
});
