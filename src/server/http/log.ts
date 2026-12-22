import "server-only";

type Fields = Record<string, string | number | boolean | null | undefined>;

/** One JSON object per line, which log services index without configuration. */
export type Logger = { info: (event: string, fields?: Fields) => void; error: (event: string, cause: unknown, fields?: Fields) => void };

export function createLogger(context: Fields): Logger {
  const write = (level: "info" | "error", event: string, fields: Fields) => {
    const line = JSON.stringify({ time: new Date().toISOString(), level, event, ...context, ...fields });
    if (level === "error") console.error(line);
    else console.log(line);
  };
  return {
    info: (event, fields = {}) => write("info", event, fields),
    error: (event, cause, fields = {}) => {
      const error = cause instanceof Error ? { error: cause.message, stack: cause.stack } : { error: String(cause) };
      write("error", event, { ...fields, ...error });
    },
  };
}
