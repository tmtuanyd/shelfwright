"use client";

import { useEffect } from "react";
import { primaryButton } from "@/ui/buttons";
import { MessagePage } from "@/ui/Message";

export default function ErrorPage({ error, reset }: { error: Error; reset: () => void }) {
  useEffect(() => console.error(error), [error]);
  return (
    <MessagePage
      title="Something broke on this page"
      action={
        <button type="button" className={primaryButton} onClick={reset}>
          Load it again
        </button>
      }
    >
      <p>Your design is saved in the address bar, and your cart on this device. Nothing was ordered.</p>
    </MessagePage>
  );
}
