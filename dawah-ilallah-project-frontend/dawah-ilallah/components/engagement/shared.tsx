"use client";

import {
  Award, Bell, BookOpenCheck, CalendarClock, ClipboardCheck, GraduationCap, Megaphone, MessageCircleReply,
  Wallet, type LucideIcon,
} from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { toast } from "sonner";

import { cn, safeImageSrc } from "@/lib/utils";
import { apiErrorMessage, type UserMini } from "@/lib/api/engagement";

const KIND_ICONS: Record<string, LucideIcon> = {
  exam_published: ClipboardCheck,
  exam_graded: ClipboardCheck,
  exam_due: CalendarClock,
  assignment_published: BookOpenCheck,
  assignment_graded: BookOpenCheck,
  assignment_due: CalendarClock,
  enrollment_approved: GraduationCap,
  enrollment_rejected: GraduationCap,
  payment_recorded: Wallet,
  announcement: Megaphone,
  qa_reply: MessageCircleReply,
  result_published: GraduationCap,
  certificate_issued: Award,
  system: Bell,
};

export function kindIcon(kind: string): LucideIcon {
  return KIND_ICONS[kind] ?? Bell;
}

export const KNOWN_KINDS = Object.keys(KIND_ICONS);

/** "5 minutes ago" style label in the active locale. */
export function useRelativeTime() {
  const format = useFormatter();
  return (iso: string) => format.relativeTime(new Date(iso), new Date());
}

export function useActionError() {
  const t = useTranslations("engagement.common");
  return (err: unknown) => toast.error(apiErrorMessage(err) ?? t("action_error"));
}

export function initials(name: string) {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? "")
      .join("") || "?"
  );
}

export function PersonAvatar({ user, className }: { user: UserMini | null; className?: string }) {
  const name = user?.full_name ?? "";
  return (
    <span
      aria-hidden
      className={cn(
        "flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-accent text-xs font-semibold text-accent-foreground",
        className
      )}
    >
      {safeImageSrc(user?.profile_photo) ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={safeImageSrc(user?.profile_photo)} alt="" className="size-full object-cover" />
      ) : (
        initials(name)
      )}
    </span>
  );
}

export function ListSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="space-y-3" aria-hidden>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-16 animate-pulse rounded-lg bg-muted" />
      ))}
    </div>
  );
}
