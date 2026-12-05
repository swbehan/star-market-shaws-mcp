import { fileURLToPath } from "node:url";
import { BRIDGE_PORT, EXTENSION_ORIGIN } from "@smsmcp/shared";
import { BridgeServer } from "./bridge/BridgeServer";
import type { Command } from "./cli/Command";
import { CommandRouter } from "./cli/CommandRouter";
import { ExtensionPathCommand } from "./cli/ExtensionPathCommand";
import { HelpCommand } from "./cli/HelpCommand";
import { ServeCommand } from "./cli/ServeCommand";
import { McpServerAdapter } from "./mcp/McpServerAdapter";
import { createToolRegistry } from "./tools/createToolRegistry";

const VERSION = "0.1.0";
const out = (line: string) => process.stdout.write(`${line}\n`);
const log = (line: string) => process.stderr.write(`[star-market-shaws-mcp] ${line}\n`);

const bridge = new BridgeServer({ port: BRIDGE_PORT, allowedOrigin: EXTENSION_ORIGIN });
const adapter = new McpServerAdapter(createToolRegistry(), bridge, {
  name: "star-market-shaws-mcp",
  version: VERSION,
});
const extensionFolder = fileURLToPath(new URL("./extension/", import.meta.url));

const commands: Command[] = [
  new ServeCommand(bridge, adapter, log),
  new ExtensionPathCommand(extensionFolder, out),
];
const help = new HelpCommand(() => commands, out);
const code = await new CommandRouter(commands, help, "serve").run(process.argv.slice(2));
if (code !== 0) process.exitCode = code;
