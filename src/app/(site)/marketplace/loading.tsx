import { MarketplaceHeader } from "@/components/marketplace/marketplace-shell";

/** The real page heading renders at once; only the results area waits. */
export default function Loading() {
  return (
    <div className="container-page pt-12 pb-24 sm:pt-16" aria-busy="true">
      <MarketplaceHeader />
      <p className="text-sm text-muted">Loading projects…</p>
    </div>
  );
}
