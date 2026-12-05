import { z } from "zod";

/** Local port the MCP server listens on and the extension connects to. */
export const BRIDGE_PORT = 47823;

export const OperationNameSchema = z.enum(["connection", "search", "product"]);
export type OperationName = z.infer<typeof OperationNameSchema>;

export const BridgeRequestSchema = z.strictObject({
  id: z.string(),
  operation: OperationNameSchema,
  params: z.unknown(),
});
export type BridgeRequest = z.infer<typeof BridgeRequestSchema>;

export const BridgeResponseSchema = z.discriminatedUnion("ok", [
  z.strictObject({ id: z.string(), ok: z.literal(true), data: z.unknown() }),
  z.strictObject({
    id: z.string(),
    ok: z.literal(false),
    error: z.strictObject({ code: z.string(), detail: z.string().optional() }),
  }),
]);
export type BridgeResponse = z.infer<typeof BridgeResponseSchema>;
