import type { z } from "zod";
import type { OperationName } from "../bridge/messages";
import type { AccountContext } from "./AccountContext";
import type { OperationRuntime } from "./OperationRuntime";

/** One thing Claude can ask the store to do, such as search or read a product. */
export interface Operation<P, R> {
  readonly name: OperationName;
  readonly paramsSchema: z.ZodType<P>;
  run(ctx: AccountContext, params: P, runtime: OperationRuntime): Promise<R>;
}
