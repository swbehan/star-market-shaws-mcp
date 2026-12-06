import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { homedir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { BRIDGE_PORT, EXTENSION_ORIGIN } from "@smsmcp/shared";
import { BridgeServer } from "./bridge/BridgeServer";
import type { Command } from "./cli/Command";
import { AddedItemsStore } from "./config/AddedItemsStore";
import { configDir } from "./config/configDir";
import { packageVersion } from "./config/packageVersion";
import { readOnlyFromEnv } from "./config/readOnlyFromEnv";
import { replaceFolder } from "./config/replaceFolder";
import { CommandRouter } from "./cli/CommandRouter";
import { ExtensionPathCommand } from "./cli/ExtensionPathCommand";
import { HelpCommand } from "./cli/HelpCommand";
import { ServeCommand } from "./cli/ServeCommand";
import { VersionCommand } from "./cli/VersionCommand";
import { McpServerAdapter } from "./mcp/McpServerAdapter";
import { PlanMyOrderPrompt } from "./prompts/PlanMyOrderPrompt";
import { createToolRegistry } from "./tools/createToolRegistry";

const VERSION = packageVersion(new URL("../package.json", import.meta.url));
const out = (line: string) => process.stdout.write(`${line}\n`);
const log = (line: string) => process.stderr.write(`[star-market-shaws-mcp] ${line}\n`);

const bridge = new BridgeServer({ port: BRIDGE_PORT, allowedOrigin: EXTENSION_ORIGIN });
const readOnly = readOnlyFromEnv(process.env.STORE_MCP_READ_ONLY, log);
if (readOnly) log("Read-only mode: cart changes and coupon clipping are off.");
const config = configDir(process.env, homedir());
const added = new AddedItemsStore(join(config, "added-items.json"), log);
const adapter = new McpServerAdapter(
  createToolRegistry({ readOnly, added }),
  bridge,
  { name: "star-market-shaws-mcp", version: VERSION },
  [new PlanMyOrderPrompt(readOnly)],
);
const bundledExtension = fileURLToPath(new URL("./extension/", import.meta.url));

const commands: Command[] = [
  new ServeCommand(bridge, adapter, log, {
    transport: () => new StdioServerTransport(),
    closed: new Promise<void>((resolve) => {
      process.stdin.once("end", resolve);
      process.stdin.once("close", resolve);
    }),
  }),
  new ExtensionPathCommand(bundledExtension, join(config, "extension"), replaceFolder, out),
  new VersionCommand(VERSION, out),
];
const help = new HelpCommand(() => commands, out);
const code = await new CommandRouter(commands, help, "serve").run(process.argv.slice(2));
if (code !== 0) process.exitCode = code;
