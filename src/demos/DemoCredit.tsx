import { Code2 } from "lucide-react";

interface DemoCreditProps {
  tone?: "light" | "dark";
  compact?: boolean;
  className?: string;
}

export function DemoCredit({
  tone = "dark",
  compact = false,
  className = "",
}: DemoCreditProps) {
  const isLight = tone === "light";

  return (
    <div
      className={`flex flex-wrap items-center justify-center gap-x-1.5 gap-y-0.5 text-center leading-snug ${
        compact ? "text-[11px]" : "text-xs"
      } ${isLight ? "text-slate-600" : "text-slate-300"} ${className}`}
    >
      <Code2
        className={`h-3.5 w-3.5 shrink-0 ${
          isLight ? "text-sky-600" : "text-cyan-300"
        }`}
        aria-hidden="true"
      />
      <span>Designed &amp; Developed by</span>
      <span
        className={`font-semibold tracking-wide ${
          isLight ? "text-slate-900" : "text-white"
        }`}
      >
        MD SHAHBAZ
      </span>
    </div>
  );
}
