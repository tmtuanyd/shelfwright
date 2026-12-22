import "server-only";
import { randomUUID } from "node:crypto";
import type { z } from "zod";
import { ERROR_STATUS, type ErrorCode } from "@/contracts/api";
import { ApiError } from "./errors";
import { createLogger, type Logger } from "./log";

const MAX_BODY_BYTES = 32_768;

type Handler<Context> = (request: Request, context: Context, log: Logger) => Promise<Response>;

/** Gives a route handler a request id, one log line per request, and the shared error format. */
export function route<Context>(name: string, handler: Handler<Context>) {
  return async (request: Request, context: Context): Promise<Response> => {
    const requestId = requestIdFrom(request);
    const log = createLogger({ requestId, route: name });
    const startedAt = performance.now();
    const response = await handler(request, context, log).catch((error: unknown) => toErrorResponse(error, requestId, log));
    response.headers.set("x-request-id", requestId);
    response.headers.set("cache-control", "no-store");
    log.info("request", { method: request.method, status: response.status, ms: Math.round(performance.now() - startedAt) });
    return response;
  };
}

/** Keeps an id set by a proxy so logs can be joined, unless it could break the log line. */
function requestIdFrom(request: Request): string {
  const given = request.headers.get("x-request-id");
  return given && /^[\w-]{8,64}$/.test(given) ? given : randomUUID();
}

function toErrorResponse(error: unknown, requestId: string, log: Logger): Response {
  if (error instanceof ApiError) {
    if (error.cause) log.error("request_failed", error.cause, { code: error.code });
    return errorResponse(error.code, error.message, requestId);
  }
  log.error("unhandled_error", error);
  return errorResponse("internal", "Something broke on our side. Nothing was charged. Try again in a moment.", requestId);
}

function errorResponse(code: ErrorCode, message: string, requestId: string): Response {
  const headers = code === "rate_limited" ? { "retry-after": "60" } : undefined;
  return Response.json({ error: { code, message, requestId } }, { status: ERROR_STATUS[code], headers });
}

export async function readText(request: Request): Promise<string> {
  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > MAX_BODY_BYTES) throw new ApiError("request_too_large", "The request is too large.");
  const text = await request.text();
  if (text.length > MAX_BODY_BYTES) throw new ApiError("request_too_large", "The request is too large.");
  return text;
}

export async function readJson<Schema extends z.ZodType>(request: Request, schema: Schema): Promise<z.infer<Schema>> {
  const text = await readText(request);
  const parsed = schema.safeParse(parseJson(text));
  if (parsed.success) return parsed.data;
  const [issue] = parsed.error.issues;
  const where = issue?.path.join(".") || "body";
  throw new ApiError("invalid_request", `${where}: ${issue?.message ?? "not valid"}`);
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    throw new ApiError("invalid_request", "The request body is not valid JSON.");
  }
}
