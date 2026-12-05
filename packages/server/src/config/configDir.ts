import { join } from "node:path";

/** Where the server keeps its one small file. Follows XDG, defaulting to ~/.config. */
export function configDir(env: NodeJS.ProcessEnv, home: string): string {
  const base = env.XDG_CONFIG_HOME || join(home, ".config");
  return join(base, "star-market-shaws-mcp");
}
