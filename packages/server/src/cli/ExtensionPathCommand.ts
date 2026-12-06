import type { Command } from "./Command";

const STEPS = [
  "",
  "First time: in Chrome, open chrome://extensions, turn on Developer mode, click",
  "Load unpacked, and choose the folder above. It may be a hidden folder: in the picker",
  "press Cmd+Shift+G (macOS) or Ctrl+L (Linux) and paste the path.",
  "",
  "After an update: press the reload button on the extension's card in chrome://extensions.",
];

/**
 * Copies the bundled Chrome extension to a folder that stays put across updates, and prints it
 * so users can "Load unpacked" it once and reload it after each update.
 */
export class ExtensionPathCommand implements Command {
  readonly name = "extension-path";
  readonly summary = "Copy the Chrome extension to its folder and show how to load it";

  constructor(
    private readonly source: string,
    private readonly destination: string,
    private readonly copy: (from: string, to: string) => Promise<void>,
    private readonly out: (line: string) => void,
  ) {}

  async run(): Promise<number> {
    await this.copy(this.source, this.destination);
    this.out(this.destination);
    STEPS.forEach((line) => this.out(line));
    return 0;
  }
}
