import type { TabInfo } from "./TabsApi";

const SEARCH_PAGE = "/shop/search-results.html";

/** The extension's own search tabs are pinned search-results pages, so they can be found again after a restart. */
export function isSearchTab(tab: TabInfo): boolean {
  if (!tab.pinned || !URL.canParse(tab.url)) return false;
  return new URL(tab.url).pathname === SEARCH_PAGE;
}
