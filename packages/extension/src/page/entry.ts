import { CouponClientResponder, type ResponderPage } from "./CouponClientResponder";
import { type ObservedPage, SearchResponseObserver } from "./SearchResponseObserver";

new SearchResponseObserver(window as unknown as ObservedPage).install();
new CouponClientResponder(window as unknown as ResponderPage).install();
