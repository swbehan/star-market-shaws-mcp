import type { Banner, BannerId } from "./Banner";

export abstract class AlbertsonsBanner implements Banner {
  abstract readonly id: BannerId;
  abstract readonly displayName: string;
  abstract readonly host: string;
  abstract readonly enabled: boolean;

  get homeUrl(): string {
    return `https://${this.host}/`;
  }

  ownsUrl(url: URL): boolean {
    return url.protocol === "https:" && url.host === this.host;
  }
}
