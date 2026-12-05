export type BannerId = "starmarket" | "shaws";

/** One store brand on the Albertsons platform, and the only host it may talk to. */
export interface Banner {
  readonly id: BannerId;
  readonly displayName: string;
  readonly host: string;
  readonly homeUrl: string;
  ownsUrl(url: URL): boolean;
}
