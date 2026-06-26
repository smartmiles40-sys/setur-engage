import { cn } from "@/lib/utils";

/** Wordmark do Setur Engage. `dark` = texto escuro (para fundos claros). */
export function Logo({
  className,
  dark = false,
  compact = false,
}: {
  className?: string;
  dark?: boolean;
  compact?: boolean;
}) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <span className="grid size-8 place-items-center rounded-lg bg-primary text-primary-foreground shadow-sm">
        <span className="text-sm font-bold tracking-tight">SE</span>
      </span>
      {!compact && (
        <span
          className={cn(
            "text-base font-semibold tracking-tight",
            dark ? "text-foreground" : "text-white",
          )}
        >
          Setur <span className="text-primary">Engage</span>
        </span>
      )}
    </span>
  );
}
