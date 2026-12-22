import Link from "next/link";
import { primaryButton, QuietButton } from "@/ui/buttons";
import { MessagePage } from "@/ui/Message";
import type { RequestError } from "./api";

export function OrderError({ error, onRetry }: { error: RequestError; onRetry: () => void }) {
  const isMissing = error.code === "order_not_found";
  return (
    <MessagePage
      title={isMissing ? "This order is not here" : "The order did not load"}
      action={
        <>
          {!isMissing && <QuietButton onClick={onRetry}>Try again</QuietButton>}
          <Link href="/" className={primaryButton}>
            Design some shelving
          </Link>
        </>
      }
    >
      <p>{isMissing ? "The address may be incomplete. Demo orders also disappear when the server restarts, unless a database is connected." : error.message}</p>
    </MessagePage>
  );
}
