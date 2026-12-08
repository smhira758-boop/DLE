import { ProjectCardSkeleton } from "@/components/marketplace/project-card";

export default function Loading() {
  return (
    <div className="container-page pt-12 pb-24 sm:pt-16" aria-busy="true" aria-label="Loading projects">
      <div className="max-w-3xl space-y-4 pb-10">
        <div className="skeleton h-3 w-24" />
        <div className="skeleton h-12 w-3/4" />
        <div className="skeleton h-4 w-2/3" />
      </div>
      <div className="grid gap-10 lg:grid-cols-[260px_1fr]">
        <div className="hidden space-y-3 lg:block">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="skeleton h-9" />
          ))}
        </div>
        <div>
          <div className="skeleton h-12 rounded-full" />
          <div className="mt-11 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 6 }, (_, i) => (
              <ProjectCardSkeleton key={i} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
