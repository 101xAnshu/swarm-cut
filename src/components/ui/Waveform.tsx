export function Waveform({ active, className = "" }: { active: boolean; className?: string }) {
  return (
    <span className={`inline-flex h-4 items-end gap-[2px] ${className}`} aria-hidden="true">
      {[0, 1, 2, 3, 4].map((i) => (
        <span
          key={i}
          className={`w-[3px] origin-bottom rounded-full bg-current ${active ? "animate-wave" : ""}`}
          style={{ height: `${[55, 100, 70, 90, 45][i]}%`, animationDelay: `${i * 0.12}s`, transform: active ? undefined : "scaleY(0.3)" }}
        />
      ))}
    </span>
  );
}
