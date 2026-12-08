"use client";

import { useEffect } from "react";
import { Button, LinkButton } from "@/components/ui/button";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main id="main" className="container-page flex min-h-[60vh] flex-col items-start justify-center py-20">
      <p className="font-mono text-sm text-muted">Something went wrong</p>
      <h1 className="mt-3 text-[36px] leading-tight font-semibold tracking-tight text-ink">We could not load this page.</h1>
      <p className="mt-3 max-w-lg text-[15px] leading-relaxed text-muted">
        This is usually temporary. Try again, and if it keeps happening, contact us{error.digest ? ` with reference ${error.digest}` : ""}.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Button onClick={reset}>Try again</Button>
        <LinkButton href="/" variant="secondary">
          Back to home
        </LinkButton>
      </div>
    </main>
  );
}
