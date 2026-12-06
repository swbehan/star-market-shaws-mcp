import { ApiChangedError } from "./ApiChangedError";
import { BlockedRequestError } from "./BlockedRequestError";
import { BridgeBusyError } from "./BridgeBusyError";
import { CartRejectedError } from "./CartRejectedError";
import { InvalidInputError } from "./InvalidInputError";
import { NoStoreTabError } from "./NoStoreTabError";
import { NotConnectedError } from "./NotConnectedError";
import { NotLoggedInError } from "./NotLoggedInError";
import { ReadOnlyModeError } from "./ReadOnlyModeError";
import type { StoreMcpError, WireError } from "./StoreMcpError";
import { StoreTimeoutError } from "./StoreTimeoutError";
import { TabNotReadyError } from "./TabNotReadyError";

const FACTORIES: Record<string, (detail: string) => StoreMcpError> = {
  "not-connected": () => new NotConnectedError(),
  "bridge-busy": () => new BridgeBusyError(),
  "not-logged-in": (detail) => new NotLoggedInError(detail),
  "api-changed": (detail) => new ApiChangedError(detail),
  "blocked-request": (detail) => new BlockedRequestError(detail),
  "invalid-input": (detail) => new InvalidInputError(detail),
  "tab-not-ready": () => new TabNotReadyError(),
  "store-timeout": () => new StoreTimeoutError(),
  "no-store-tab": (detail) => new NoStoreTabError(detail.split(" ").filter(Boolean)),
  "cart-rejected": (detail) => new CartRejectedError(detail),
  "read-only": () => new ReadOnlyModeError(),
};

/** Rebuilds an error sent by the extension. Unknown codes count as a changed site. */
export function errorFromWire(wire: WireError): StoreMcpError {
  const factory = FACTORIES[wire.code];
  return factory ? factory(wire.detail ?? "") : new ApiChangedError("unknown reply");
}
