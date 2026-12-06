import { AlbertsonsBanner } from "./AlbertsonsBanner";

export class ShawsBanner extends AlbertsonsBanner {
  readonly id = "shaws";
  readonly displayName = "Shaw's";
  readonly host = "www.shaws.com";
  readonly enabled = false;
}
