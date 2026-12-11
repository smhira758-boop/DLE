/** A slim busy state; the header and footer stay on screen while the listing loads. */
export default function Loading() {
  return (
    <div className="container-page min-h-[60vh] pt-12 pb-24" aria-busy="true">
      <span className="sr-only">Loading project</span>
      <div className="h-0.5 w-full overflow-hidden rounded-full bg-mist">
        <div className="h-full w-1/3 animate-[loading-bar_1s_ease-in-out_infinite] rounded-full bg-amalfi/70" />
      </div>
    </div>
  );
}
