export default function Loading() {
  return (
    <div className="container-page pt-12 pb-24" aria-busy="true" aria-label="Loading project">
      <div className="skeleton h-3 w-40" />
      <div className="mt-8 space-y-4 border-b border-line pb-10">
        <div className="skeleton h-6 w-64" />
        <div className="skeleton h-14 w-2/3" />
        <div className="skeleton h-5 w-1/2" />
      </div>
      <div className="mt-10 grid gap-12 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          <div className="skeleton aspect-[16/10]" />
          <div className="skeleton h-4 w-full" />
          <div className="skeleton h-4 w-5/6" />
        </div>
        <div className="skeleton h-80" />
      </div>
    </div>
  );
}
