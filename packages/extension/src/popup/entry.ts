import { PopupView } from "./PopupView";

const STORE_TABS = ["https://www.starmarket.com/*", "https://www.shaws.com/*"];

async function status() {
  const fromBackground = (await chrome.runtime.sendMessage({ kind: "status" })) as {
    connectedToClaude: boolean;
  };
  const storeTabs = await chrome.tabs.query({ url: STORE_TABS });
  return {
    connectedToClaude: fromBackground.connectedToClaude,
    storeTabOpen: storeTabs.length > 0,
  };
}

void status().then((value) => new PopupView(document.getElementById("status")!).render(value));
