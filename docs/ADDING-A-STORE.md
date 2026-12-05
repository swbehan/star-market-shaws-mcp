# Adding a store

Star Market and Shaw's are both Albertsons "banners": the same website platform under
different names and hosts. Other Albertsons banners (Safeway, Acme, Jewel-Osco, …) will
likely work the same way. A store on a different platform is a much bigger job and isn't
covered here.

## Steps

1. **Check the site.** Log in, then confirm that search, product pages and the cart make
   the same requests listed in `docs/api-notes.md`, with `banner=<id>`. Note any
   differences there.
2. **Add the banner** in `packages/shared/src/banners/`:
   ```ts
   export class AcmeBanner extends AlbertsonsBanner {
     readonly id = "acmemarkets";
     readonly displayName = "Acme";
     readonly host = "www.acmemarkets.com";
   }
   ```
   Export it from `packages/shared/src/index.ts`, add it to `supportedBanners()`, and add
   the id to the `banner` enum in `packages/shared/src/domain/ConnectionInfo.ts`.
3. **Let the extension in.** In `packages/extension/manifest.json`, add the host to
   `host_permissions` and to both `content_scripts` `matches` lists. In
   `packages/extension/src/background/ChromeTabsApi.ts`, add it to `STORE_TAB_PATTERNS`.
4. **Test.** Add the banner to `tests/shared/BannerRegistry.test.ts` (host matching, home
   URL, possessive name), and record at least one search fixture for it.
5. **Docs.** Add the store to `README.md` and the extension's description.

Whatever store you add, keep the rule: the extension only ever talks to that store's own
host, from the user's own tab.
