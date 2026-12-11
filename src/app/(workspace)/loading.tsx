/**
 * Route-level loading. The header and dashboard sidebar come from layouts and stay on
 * screen; this only marks the content area as busy with a slim progress line, instead of
 * a full-page skeleton. Pages stream their own sections as data arrives.
 */
export default function Loading() {
  return (
    <div aria-busy="true" aria-live="polite" className="min-h-[50vh]">
      <span className="sr-only">Loading</span>
      <div className="h-0.5 w-full overflow-hidden rounded-full bg-mist">
        <div className="h-full w-1/3 animate-[loading-bar_1s_ease-in-out_infinite] rounded-full bg-amalfi/70" />
      </div>
    </div>
  );
}
