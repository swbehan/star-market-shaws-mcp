export type BannerId = "starmarket" | "shaws";

/** One store brand on the Albertsons platform, and the only host it may talk to. */
export interface Banner {
  readonly id: BannerId;
  readonly displayName: string;
  readonly host: string;
  readonly homeUrl: string;
  /** Off means the banner is built but never offered, requested or granted a host permission. */
  readonly enabled: boolean;
  ownsUrl(url: URL): boolean;
}
