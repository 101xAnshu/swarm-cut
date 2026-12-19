import { Icon } from "@/components/icons";

export function MediaSlate({ title, detail, compact = false }: { title: string; detail?: string; compact?: boolean }) {
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[repeating-linear-gradient(135deg,#0d0f14_0px,#0d0f14_14px,#10131a_14px,#10131a_28px)] p-4 text-center">
      <Icon name="film" className={compact ? "size-5 text-neutral-600" : "size-8 text-neutral-600"} />
      <p className={`font-mono uppercase tracking-[0.25em] text-neutral-500 ${compact ? "text-[9px]" : "text-[11px]"}`}>{title}</p>
      {detail && !compact ? <p className="max-w-[90%] truncate font-mono text-[10px] text-neutral-600">{detail}</p> : null}
    </div>
  );
}
