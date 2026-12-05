import { type ObservedPage, SearchResponseObserver } from "./SearchResponseObserver";

new SearchResponseObserver(window as unknown as ObservedPage).install();
