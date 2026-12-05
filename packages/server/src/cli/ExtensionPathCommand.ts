import type { Command } from "./Command";

/** Prints where the bundled Chrome extension lives, so users can "Load unpacked" it. */
export class ExtensionPathCommand implements Command {
  readonly name = "extension-path";
  readonly summary = "Show the folder to load in Chrome";

  constructor(
    private readonly folder: string,
    private readonly out: (line: string) => void,
  ) {}

  async run(): Promise<number> {
    this.out(this.folder);
    this.out("");
    this.out("In Chrome: open chrome://extensions, turn on Developer mode,");
    this.out("click Load unpacked, and choose the folder above.");
    return 0;
  }
}
