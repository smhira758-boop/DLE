import type { Metadata } from "next";
import { CircleAlert, FolderSearch, Store } from "lucide-react";
import { LinkButton } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Pagination } from "@/components/ui/misc";
import { MarketplaceShell } from "@/components/marketplace/marketplace-shell";
import { ProjectCard } from "@/components/marketplace/project-card";
import { searchListings } from "@/lib/queries/marketplace";
import {
  filtersToSearchParams,
  hasActiveFilters,
  parseMarketplaceParams,
} from "@/lib/queries/marketplace-params";

export const metadata: Metadata = {
  title: "Explore projects",
  description: "Browse SaaS products, web applications and tools available to lease and operate.",
  alternates: { canonical: "/marketplace" },
};

export default async function MarketplacePage({ searchParams }: PageProps<"/marketplace">) {
  const filters = parseMarketplaceParams(await searchParams);
  const result = await searchListings(filters);
  const filtered = hasActiveFilters(filters);

  return (
    <div className="container-page pt-12 pb-24 sm:pt-16">
      <header className="max-w-3xl pb-10">
        <p className="eyebrow">Marketplace</p>
        <h1 className="mt-3 text-[36px] leading-[1.05] font-semibold tracking-tight text-ink sm:text-[52px]">
          Explore projects to operate
        </h1>
        <p className="mt-4 max-w-2xl text-[17px] leading-relaxed text-muted">
          Every listing has been reviewed before publication. Figures marked creator reported have not been independently
          checked.
        </p>
      </header>

      <MarketplaceShell filters={filters} total={result.total}>
        {result.error ? (
          <EmptyState
            icon={<CircleAlert />}
            title="Projects could not be loaded"
            description={result.error}
            action={<LinkButton href="/marketplace" variant="secondary">Try again</LinkButton>}
          />
        ) : result.listings.length ? (
          <>
            <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {result.listings.map((listing, i) => (
                <li key={listing.id} className="flex">
                  <ProjectCard listing={listing} priority={i < 3} className="w-full" />
                </li>
              ))}
            </ul>
            <Pagination
              className="mt-12"
              page={filters.page}
              pageCount={result.pageCount}
              hrefFor={(p) => {
                const qs = filtersToSearchParams({ ...filters, page: p }).toString();
                return qs ? `/marketplace?${qs}` : "/marketplace";
              }}
            />
          </>
        ) : filtered ? (
          <EmptyState
            icon={<FolderSearch />}
            title="No projects match these filters"
            description="Try a broader search, a different lease model or remove the price range."
            action={<LinkButton href="/marketplace" variant="secondary">Clear all filters</LinkButton>}
          />
        ) : filters.page > 1 ? (
          <EmptyState
            icon={<FolderSearch />}
            title="This page is empty"
            action={<LinkButton href="/marketplace" variant="secondary">Back to the first page</LinkButton>}
          />
        ) : (
          <EmptyState
            icon={<Store />}
            title="No projects are published yet"
            description="The marketplace opens with a small number of reviewed listings. If you own a working SaaS product, web app or tool, you can submit it for review today."
            action={
              <>
                <LinkButton href="/creator/projects/new">List your project</LinkButton>
                <LinkButton href="/how-it-works" variant="secondary">
                  How it works
                </LinkButton>
              </>
            }
          />
        )}
      </MarketplaceShell>
    </div>
  );
}
