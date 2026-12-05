import { existsSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { setTimeout as sleep } from "node:timers/promises";
import { chromium } from "playwright-core";

const SITES: Record<string, string> = {
  starmarket: "https://www.starmarket.com/",
  shaws: "https://www.shaws.com/",
};

const STORE_NON_AUTH_URL =
  /^https:\/\/[^/]*(starmarket|shaws|albertsons|safeway)\.[a-z]+\/(?!.*(okta|login|signin|sign-in|oauth|authorize|token|password))/i;

/** Records the site's traffic to a local HAR, leaving out sign-in requests so passwords are never written. */
async function record(banner: string): Promise<void> {
  const home = SITES[banner];
  if (!home)
    throw new Error(`Unknown banner "${banner}". Use one of: ${Object.keys(SITES).join(", ")}`);

  await mkdir("recon", { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const doneFlag = `recon/${banner}.done`;

  const browser = await chromium.launch({ channel: "chrome", headless: false });
  const context = await browser.newContext({
    recordHar: {
      path: `recon/${banner}-${stamp}.har`,
      urlFilter: STORE_NON_AUTH_URL,
    },
  });
  const page = await context.newPage();
  await page.goto(home);

  console.error(`Recording ${banner}. Create ${doneFlag} to finish.`);
  while (!existsSync(doneFlag) && browser.isConnected()) await sleep(1000);

  await context.storageState({ path: `recon/${banner}-state.json` });
  await context.close();
  await browser.close();
  console.error(`Saved recon/${banner}-${stamp}.har`);
}

await record(process.argv[2] ?? "");
