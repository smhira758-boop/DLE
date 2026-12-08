import { LinkButton } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main id="main" className="container-page flex min-h-[60vh] flex-col items-start justify-center py-20">
      <p className="font-mono text-sm text-muted">404</p>
      <h1 className="mt-3 text-[40px] leading-tight font-semibold tracking-tight text-ink">This page could not be found.</h1>
      <p className="mt-3 max-w-lg text-[15px] leading-relaxed text-muted">
        The link may be out of date, or the listing may no longer be public.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <LinkButton href="/marketplace">Explore projects</LinkButton>
        <LinkButton href="/" variant="secondary">
          Back to home
        </LinkButton>
      </div>
    </main>
  );
}
