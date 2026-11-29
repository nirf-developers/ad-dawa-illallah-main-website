"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { EyeOff, MessageSquareText, Pencil, Star, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { cn } from "@/lib/utils";
import { useAuthStore } from "@/store/auth-store";
import type { CourseReview, MyReviewState, ReviewSummary } from "@/lib/api/engagement";
import { useMyReview, useReviewMutations, useReviewSummary, useReviews } from "@/lib/queries/engagement";
import { useConfirm } from "@/components/providers/confirm-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ListSkeleton, PersonAvatar, useActionError, useRelativeTime } from "./shared";

function Stars({ value, className }: { value: number; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-0.5", className)} aria-hidden>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          className={cn("size-4", i <= Math.round(value) ? "fill-warning text-warning" : "text-muted-foreground/40")}
        />
      ))}
    </span>
  );
}

function RatingInput({ value, onChange, label }: { value: number; onChange: (v: number) => void; label: string }) {
  const t = useTranslations("engagement.reviews");
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((i) => (
        <button
          key={i}
          type="button"
          role="radio"
          aria-checked={value === i}
          aria-label={t("stars", { count: i })}
          onClick={() => onChange(i)}
          className="rounded-sm p-0.5 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring"
        >
          <Star
            className={cn("size-6 transition-colors", i <= value ? "fill-warning text-warning" : "text-muted-foreground/40")}
          />
        </button>
      ))}
    </div>
  );
}

export function CourseReviews({ courseId }: { courseId: number }) {
  const t = useTranslations("engagement.reviews");
  const tc = useTranslations("engagement.common");
  const isAuthenticated = useAuthStore((s) => !!s.user);

  const [page, setPage] = useState(1);
  const [rating, setRating] = useState<number | undefined>(undefined);

  const summary = useReviewSummary(courseId);
  const list = useReviews(courseId, page, rating);
  const mine = useMyReview(courseId, isAuthenticated);

  if (summary.isPending) return <ListSkeleton rows={2} />;
  if (summary.isError) {
    return (
      <div className="rounded-xl border p-6 text-center text-sm text-muted-foreground">
        <p>{tc("load_error")}</p>
        <Button variant="outline" size="sm" className="mt-3" onClick={() => summary.refetch()}>
          {tc("retry")}
        </Button>
      </div>
    );
  }

  const s = summary.data;
  const reviews = list.data?.results ?? [];
  const totalPages = list.data?.total_pages ?? 1;

  return (
    <section aria-labelledby="reviews-title" className="space-y-5">
      <h2 id="reviews-title" className="text-xl font-semibold tracking-tight">
        {t("title")}
      </h2>

      <div className="grid gap-5 rounded-xl border bg-card p-4 sm:grid-cols-[auto_1fr] sm:p-5">
        <SummaryBlock s={s} />
        <Distribution s={s} active={rating} onPick={(r) => { setRating(r === rating ? undefined : r); setPage(1); }} />
      </div>

      {isAuthenticated && mine.data && <MyReviewPanel courseId={courseId} state={mine.data} />}

      {list.isPending ? (
        <ListSkeleton rows={3} />
      ) : reviews.length === 0 ? (
        <div className="flex flex-col items-center rounded-xl border border-dashed px-6 py-10 text-center">
          <span className="mb-3 flex size-10 items-center justify-center rounded-full bg-accent text-accent-foreground">
            <MessageSquareText className="size-5" aria-hidden />
          </span>
          <p className="text-sm font-medium">{t("no_reviews_title")}</p>
          <p className="mt-1 text-sm text-muted-foreground">{t("no_reviews_body")}</p>
        </div>
      ) : (
        <ul className={cn("space-y-3", list.isPlaceholderData && "opacity-60 transition-opacity")}>
          {reviews.map((r) => (
            <ReviewItem key={r.id} review={r} courseId={courseId} canModerate={mine.data?.can_moderate ?? false} />
          ))}
        </ul>
      )}

      {totalPages > 1 && (
        <nav className="flex items-center justify-between gap-2" aria-label={t("title")}>
          <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
            ←
          </Button>
          <span className="text-sm text-muted-foreground tabular-nums">
            {page} / {totalPages}
          </span>
          <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
            →
          </Button>
        </nav>
      )}
    </section>
  );
}

function SummaryBlock({ s }: { s: ReviewSummary }) {
  const t = useTranslations("engagement.reviews");
  return (
    <div className="flex flex-col items-start justify-center sm:items-center sm:px-4">
      <p className="text-4xl font-semibold tabular-nums" aria-label={t("average_label", { value: s.average ?? 0 })}>
        {s.average !== null ? s.average.toFixed(1) : "–"}
      </p>
      <Stars value={s.average ?? 0} className="mt-1" />
      <p className="mt-1 text-xs text-muted-foreground tabular-nums">{t("count", { count: s.count })}</p>
    </div>
  );
}

function Distribution({
  s,
  active,
  onPick,
}: {
  s: ReviewSummary;
  active: number | undefined;
  onPick: (r: number) => void;
}) {
  const t = useTranslations("engagement.reviews");
  return (
    <ul className="space-y-1.5" aria-label={t("filter_all")}>
      {([5, 4, 3, 2, 1] as const).map((r) => {
        const n = s.distribution[String(r) as "1"] ?? 0;
        const pct = s.count ? (n / s.count) * 100 : 0;
        return (
          <li key={r}>
            <button
              type="button"
              onClick={() => onPick(r)}
              aria-pressed={active === r}
              className={cn(
                "flex w-full items-center gap-3 rounded-md px-1.5 py-0.5 text-xs hover:bg-accent/60 focus-visible:outline-2 focus-visible:outline-ring",
                active === r && "bg-accent"
              )}
            >
              <span className="w-14 shrink-0 text-start text-muted-foreground">{t("stars", { count: r })}</span>
              <span className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                <span className="block h-full rounded-full bg-warning" style={{ width: `${pct}%` }} />
              </span>
              <span className="w-8 shrink-0 text-end tabular-nums text-muted-foreground">{n}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function ReviewItem({ review, courseId, canModerate }: { review: CourseReview; courseId: number; canModerate: boolean }) {
  const t = useTranslations("engagement.reviews");
  const tc = useTranslations("engagement.common");
  const relative = useRelativeTime();
  const confirm = useConfirm();
  const onError = useActionError();
  const { hide, remove } = useReviewMutations(courseId);

  async function onDelete() {
    const ok = await confirm({
      title: t("delete_title"),
      description: t("delete_body"),
      confirmLabel: tc("delete"),
      destructive: true,
    });
    if (ok) remove.mutate(review.id, { onSuccess: () => toast.success(t("deleted")), onError });
  }

  return (
    <li className={cn("rounded-xl border bg-card p-4", review.is_hidden && "opacity-70")}>
      <div className="flex items-start gap-3">
        <PersonAvatar user={review.student} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="text-sm font-medium">{review.student.full_name}</span>
            {review.is_mine && <Badge variant="secondary">{tc("you")}</Badge>}
            {review.is_hidden && (
              <Badge className="gap-1 border-transparent bg-warning-soft text-warning">
                <EyeOff aria-hidden /> {tc("hidden")}
              </Badge>
            )}
          </div>
          <div className="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground">
            <Stars value={review.rating} />
            <span className="sr-only">{t("stars", { count: review.rating })}</span>
            <span>{relative(review.created_at)}</span>
          </div>
        </div>
        {(canModerate || review.is_mine) && (
          <div className="flex shrink-0 items-center">
            {canModerate && (
              <Button
                variant="ghost"
                size="sm"
                className="h-8 px-2 text-xs"
                disabled={hide.isPending}
                onClick={() => hide.mutate({ id: review.id, hidden: !review.is_hidden }, { onError })}
              >
                {review.is_hidden ? tc("unhide") : tc("hide")}
              </Button>
            )}
            {(canModerate || review.is_mine) && (
              <Button
                variant="ghost"
                size="icon"
                className="size-8 text-muted-foreground hover:text-destructive"
                aria-label={tc("delete")}
                onClick={onDelete}
              >
                <Trash2 className="size-4" aria-hidden />
              </Button>
            )}
          </div>
        )}
      </div>
      {review.text && <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed">{review.text}</p>}
    </li>
  );
}

function MyReviewPanel({ courseId, state }: { courseId: number; state: MyReviewState }) {
  const t = useTranslations("engagement.reviews");
  const tc = useTranslations("engagement.common");
  const onError = useActionError();
  const { create, update } = useReviewMutations(courseId);
  const [editing, setEditing] = useState(false);
  const [rating, setRating] = useState(state.review?.rating ?? 0);
  const [text, setText] = useState(state.review?.text ?? "");
  const [error, setError] = useState<string | null>(null);

  if (!state.can_review && !state.review) {
    return <p className="rounded-lg border bg-muted/40 px-4 py-3 text-sm text-muted-foreground">{t("enrolled_only")}</p>;
  }

  if (state.review && !editing) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-lg border bg-accent/40 px-4 py-3">
        <div className="min-w-0">
          <p className="text-sm font-medium">{t("your_review")}</p>
          <Stars value={state.review.rating} />
        </div>
        <Button
          variant="outline"
          size="sm"
          className="gap-1.5"
          onClick={() => {
            setRating(state.review!.rating);
            setText(state.review!.text);
            setEditing(true);
          }}
        >
          <Pencil className="size-3.5" aria-hidden />
          {t("edit_mine")}
        </Button>
      </div>
    );
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (rating < 1) {
      setError(t("rating_required"));
      return;
    }
    setError(null);
    const done = () => {
      toast.success(t("saved"));
      setEditing(false);
    };
    if (state.review) update.mutate({ id: state.review.id, rating, text: text.trim() }, { onSuccess: done, onError });
    else create.mutate({ rating, text: text.trim() }, { onSuccess: done, onError });
  }

  const pending = create.isPending || update.isPending;

  return (
    <form onSubmit={submit} noValidate className="space-y-3 rounded-xl border bg-card p-4 sm:p-5">
      <h3 className="text-sm font-semibold">{state.review ? t("edit_mine") : t("write")}</h3>
      <div className="space-y-1.5">
        <Label>{t("rating_label")}</Label>
        <RatingInput value={rating} onChange={setRating} label={t("rating_label")} />
        {error && (
          <p role="alert" className="text-xs text-destructive">
            {error}
          </p>
        )}
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`review-text-${courseId}`}>{t("text_label")}</Label>
        <Textarea
          id={`review-text-${courseId}`}
          rows={4}
          value={text}
          placeholder={t("text_placeholder")}
          onChange={(e) => setText(e.target.value)}
        />
      </div>
      <div className="flex justify-end gap-2">
        {state.review && (
          <Button type="button" variant="outline" onClick={() => setEditing(false)}>
            {tc("cancel")}
          </Button>
        )}
        <Button type="submit" disabled={pending}>
          {pending ? tc("saving") : state.review ? t("update") : t("submit")}
        </Button>
      </div>
    </form>
  );
}
