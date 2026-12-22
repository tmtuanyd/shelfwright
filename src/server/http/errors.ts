import type { ErrorCode } from "@/contracts/api";

/** An expected failure with a message written for the customer. Anything else becomes "internal". */
export class ApiError extends Error {
  constructor(
    readonly code: ErrorCode,
    message: string,
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.name = "ApiError";
  }
}
