export function CoverageBar({ value, max, label }: { value: number; max: number; label: string }) {
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={max}
      className="my-6 h-2 w-full overflow-hidden rounded-full border bg-fd-muted"
    >
      <div className="h-full bg-fd-foreground" style={{ width: `${(value / max) * 100}%` }} />
    </div>
  );
}
