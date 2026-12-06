import { BRIDGE_PORT, supportedBanners } from "@smsmcp/shared";
import { BridgeConnection, type SocketLike } from "./BridgeConnection";
import { ChromeTabsApi } from "./ChromeTabsApi";
import { RequestDispatcher } from "./RequestDispatcher";
import { SearchPageRequests } from "./SearchPageRequests";
import { SearchTab } from "./SearchTab";
import { StoreTabLocator } from "./StoreTabLocator";

const banners = supportedBanners();
const tabs = new ChromeTabsApi(banners.all().map((banner) => `https://${banner.host}/*`));
const searchTab = new SearchTab(tabs);
const searchPages = new SearchPageRequests(searchTab, banners);
const dispatcher = new RequestDispatcher(
  new StoreTabLocator(tabs, banners, () => searchTab.id()),
  tabs,
);
const connection = new BridgeConnection(
  `ws://127.0.0.1:${BRIDGE_PORT}`,
  dispatcher,
  (url) => new WebSocket(url) as unknown as SocketLike,
);

connection.ensureConnected();
chrome.alarms.create("bridge-reconnect", { periodInMinutes: 0.5 });
chrome.alarms.onAlarm.addListener(() => connection.ensureConnected());

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.kind === "search-reply" && sender.tab?.id !== undefined) {
    searchTab.deliver(sender.tab.id, message.query, message.body);
    return false;
  }
  if (message?.kind === "load-search-page") {
    void searchPages.handle(message).then(sendResponse);
    return true;
  }
  if (message?.kind === "status") {
    sendResponse({ connectedToClaude: connection.isConnected() });
  }
  return false;
});
