export type PopupStatus = { connectedToClaude: boolean; storeTabOpen: boolean };

/** Renders the extension's status as a short checklist. */
export class PopupView {
  constructor(private readonly list: HTMLElement) {}

  render(status: PopupStatus): void {
    const lines = [
      status.connectedToClaude
        ? "✅ Connected to Claude Code"
        : "⚪ Not connected to Claude Code (is it running?)",
      status.storeTabOpen ? "✅ Store tab open" : "⚪ No store tab open (one opens when needed)",
      "🔒 Can add to your cart. Can never check out.",
    ];
    this.list.replaceChildren(
      ...lines.map((text) => {
        const item = document.createElement("li");
        item.textContent = text;
        return item;
      }),
    );
  }
}
