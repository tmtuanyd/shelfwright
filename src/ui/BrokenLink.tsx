import Link from "next/link";
import { primaryButton } from "./buttons";
import { MessagePage } from "./Message";

export function BrokenLink({ reason }: { reason: string }) {
  return (
    <MessagePage title="This link does not hold a design" action={<Link href="/" className={primaryButton}>Start a new design</Link>}>
      <p>{reason} Part of it may have been lost when it was copied. Ask for the link again, or start fresh.</p>
    </MessagePage>
  );
}
