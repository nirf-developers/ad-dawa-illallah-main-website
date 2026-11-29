import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Full-region message for empty / error / not-found / forbidden states.
 * Explains what happened and offers the next step - never just "nothing here".
 */
export function StateView({
  icon: Icon,
  title,
  description,
  actions,
  tone = "neutral",
  className,
  children,
}: {
  icon: LucideIcon;
  title: string;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  tone?: "neutral" | "danger";
  className?: string;
  children?: React.ReactNode;
}) {
  return (
    <div
      className={cn("mx-auto flex max-w-md flex-col items-center px-6 py-16 text-center md:py-24", className)}
      role={tone === "danger" ? "alert" : undefined}
    >
      <span
        className={cn(
          "mb-5 flex size-12 items-center justify-center rounded-full",
          tone === "danger" ? "bg-destructive-soft text-destructive" : "bg-accent text-accent-foreground"
        )}
      >
        <Icon className="size-6" aria-hidden />
      </span>
      <h1 className="text-lg font-semibold text-foreground">{title}</h1>
      {description ? <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{description}</p> : null}
      {children}
      {actions ? <div className="mt-6 flex flex-wrap items-center justify-center gap-2">{actions}</div> : null}
    </div>
  );
}

/**
 * Standard page header for app screens: fixed rem scale, one family.
 */
export function PageHeader({
  title,
  description,
  actions,
  className,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between", className)}>
      <div className="min-w-0">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">{title}</h1>
        {description ? <p className="mt-1 max-w-[70ch] text-sm text-muted-foreground">{description}</p> : null}
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}
