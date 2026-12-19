import { Icon } from "@/components/icons";

export function MediaSlate({ title, detail, compact = false }: { title: string; detail?: string; compact?: boolean }) {
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#E9E9E9] bg-[repeating-linear-gradient(135deg,transparent_0px,transparent_10px,rgba(17,17,17,0.04)_10px,rgba(17,17,17,0.04)_11px)] p-4 text-center">
      <Icon name="film" className={compact ? "size-4 text-ink-3" : "size-6 text-ink-3"} />
      <p className={`font-mono text-ink-2 ${compact ? "text-[10px]" : "text-[12px]"}`}>{title}</p>
      {detail && !compact ? <p className="max-w-[90%] truncate font-mono text-[11px] text-ink-3">{detail}</p> : null}
    </div>
  );
}
