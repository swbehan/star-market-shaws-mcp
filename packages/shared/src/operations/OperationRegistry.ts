import type { OperationName } from "../bridge/messages";
import { InvalidInputError } from "../errors/InvalidInputError";
import type { Operation } from "./Operation";

export class OperationRegistry {
  constructor(private readonly operations: readonly Operation<unknown, unknown>[]) {}

  get(name: OperationName): Operation<unknown, unknown> {
    const operation = this.operations.find((candidate) => candidate.name === name);
    if (!operation) throw new InvalidInputError(`unknown operation "${name}"`);
    return operation;
  }
}
