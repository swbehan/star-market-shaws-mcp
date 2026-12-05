import { z } from "zod";

export const ConnectionInfoSchema = z.strictObject({
  connected: z.boolean(),
  banner: z.enum(["starmarket", "shaws"]).nullable(),
  storeName: z.string().nullable(),
  storeTown: z.string().nullable(),
  loggedIn: z.boolean(),
});

export type ConnectionInfo = z.infer<typeof ConnectionInfoSchema>;
