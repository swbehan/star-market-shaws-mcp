import { InvalidInputError } from "../errors/InvalidInputError";
import type { Banner } from "./Banner";

export class BannerRegistry {
  constructor(private readonly banners: readonly Banner[]) {}

  get(id: string): Banner {
    const banner = this.banners.find((candidate) => candidate.id === id);
    if (!banner) throw new InvalidInputError(`unknown store "${id}"`);
    return banner;
  }

  forHost(host: string): Banner | null {
    return this.banners.find((candidate) => candidate.host === host) ?? null;
  }

  all(): readonly Banner[] {
    return this.banners;
  }
}
