import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { supportedBanners } from "@smsmcp/shared";

describe("extension manifest", () => {
  it("asks for exactly the enabled stores' hosts", () => {
    const manifest = JSON.parse(readFileSync("packages/extension/manifest.json", "utf8"));
    const hosts = supportedBanners()
      .all()
      .map((b) => `https://${b.host}/*`);
    expect(manifest.host_permissions).toEqual(hosts);
    for (const script of manifest.content_scripts) expect(script.matches).toEqual(hosts);
    expect(manifest.name).toBe("Star Market for Claude");
  });

  it("leaves the version as a placeholder; the build stamps the package version", () => {
    const manifest = JSON.parse(readFileSync("packages/extension/manifest.json", "utf8"));
    expect(manifest.version).toBe("0.0.0");
  });
});
