# Adding a store

How to add a new store, and how to turn on a store that is in the code but switched off,
such as Shaw's.

Star Market and Shaw's are both Albertsons "banners": the same website platform under
different names and hosts. Other Albertsons banners (Safeway, Acme, Jewel-Osco, …) will
likely work the same way. A store on a different platform is a much bigger job and isn't
covered here.

## Adding a store

1. **Check the site.** Log in, then confirm that search, product pages and the cart make
   the same requests listed in [api-notes.md](api-notes.md), with `banner=<id>`. Note any
   differences there.
2. **Add the banner** in `packages/shared/src/banners/`, switched off:
   ```ts
   export class AcmeBanner extends AlbertsonsBanner {
     readonly id = "acmemarkets";
     readonly displayName = "Acme";
     readonly host = "www.acmemarkets.com";
     readonly enabled = false;
   }
   ```
   Export it from `packages/shared/src/index.ts`, add it to `allBanners()` in
   `supportedBanners.ts`, and add the id to `BannerId` in `Banner.ts` and to the `banner`
   enum in `packages/shared/src/domain/ConnectionInfo.ts`.
3. **Test.** Add the banner to `tests/shared/BannerRegistry.test.ts` (host matching, home
   URL, possessive name), and record at least one search fixture for it.
4. **Turn it on** when it works, as below.

## Turning a store on

1. **Live-check it first.** On the real site, check that reading the cart, adding,
   changing and removing an item, listing coupons and clipping one all work.
2. **Set `enabled = true`** on its banner class. `supportedBanners()` then includes it.
3. **Let the extension in.** In `packages/extension/manifest.json`, add
   `https://<host>/*` to `host_permissions` and to both `content_scripts` `matches` lists.
   `tests/extension/manifest.test.ts` fails until the manifest's hosts match the enabled
   stores. Also add it to `STORE_TABS` in `packages/extension/src/popup/entry.ts`, so the
   popup sees its tabs.
4. **Names and docs.** Update the text that names only Star Market: the extension's name
   and description in the manifest (and the name the manifest test expects), the popup's
   title, and tool descriptions and messages (search the code for "Star Market"). Then the `README.md` (intro, quick start and known
   limitations), `docs/SETUP.md` and `docs/PRIVACY.md` (extension permissions).

Whatever store you add, keep the rule: the extension only ever talks to that store's own
host, from the user's own tab.
