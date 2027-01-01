const DELAYS = ['0ms', '140ms', '280ms'];

/** Loading indicator: three cartons lifted in turn. */
function Cartons() {
  return (
    <div role="status" className="flex items-end gap-1.5">
      {DELAYS.map((animationDelay) => (
        <span
          key={animationDelay}
          className="loading-carton h-5 w-5 bg-pine"
          style={{ animationDelay }}
        />
      ))}
      <span className="sr-only">Loading</span>
    </div>
  );
}

/** Loading indicator filling the viewport. */
export function FullPageSpinner() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-foam">
      <Cartons />
    </div>
  );
}

/** Loading indicator for content areas. */
export function SectionSpinner() {
  return (
    <div className="shell py-16">
      <Cartons />
    </div>
  );
}
