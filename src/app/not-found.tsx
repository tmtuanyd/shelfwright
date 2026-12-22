import Link from "next/link";
import { primaryButton } from "@/ui/buttons";
import { MessagePage } from "@/ui/Message";

export default function NotFound() {
  return (
    <MessagePage title="There is no page here" action={<Link href="/" className={primaryButton}>Design some shelving</Link>}>
      <p>The address may be mistyped, or the page has moved.</p>
    </MessagePage>
  );
}
