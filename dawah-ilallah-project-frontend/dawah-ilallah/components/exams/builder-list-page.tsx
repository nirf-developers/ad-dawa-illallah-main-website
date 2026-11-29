"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import {
  ClipboardList,
  Copy,
  FileQuestion,
  Inbox,
  Library,
  Loader2,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";

import { Link, useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PageHeader, StateView } from "@/components/app-shell/state-view";
import { Forbidden } from "@/components/auth/forbidden";
import { useConfirm } from "@/components/providers/confirm-provider";
import { cn } from "@/lib/utils";
import { apiErrorMessage, runExamAction, type Exam, type ExamStatus } from "@/lib/api/exams";
import { useCreateExam, useDeleteExam, useExamList, useInvalidateExams, useOfferingOptions } from "@/lib/queries/exams";
import { ExamStatusPill, marksText, useDateText } from "./shared";
import { LoadError, PageSkeleton, useExamPermissions } from "./staff-shared";

const STATUS_FILTERS: ("all" | ExamStatus)[] = ["all", "draft", "published", "closed"];

export function ExamBuilderListPage() {
  const t = useTranslations("exams");
  const { canAuthor, canGrade, loading } = useExamPermissions();
  const [status, setStatus] = useState<"all" | ExamStatus>("all");
  const [offering, setOffering] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [createOpen, setCreateOpen] = useState(false);

  const params = useMemo(() => {
    const p: Record<string, unknown> = {};
    if (offering !== "all") p.course_offering = offering;
    return p;
  }, [offering]);
  const { data, isLoading, isError, refetch } = useExamList(params, canGrade);
  const offerings = useOfferingOptions(canGrade);

  const all = useMemo(() => data ?? [], [data]);
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return all.filter(
      (e) =>
        (status === "all" || e.status === status) &&
        (!q || e.title.toLowerCase().includes(q) || e.course_title.toLowerCase().includes(q))
    );
  }, [all, status, search]);

  const groups = useMemo(() => {
    const map = new Map<number, { label: string; exams: Exam[] }>();
    for (const e of filtered) {
      const g = map.get(e.course_offering) ?? { label: e.offering_label || e.course_title, exams: [] };
      g.exams.push(e);
      map.set(e.course_offering, g);
    }
    return [...map.entries()].sort((a, b) => a[1].label.localeCompare(b[1].label));
  }, [filtered]);

  const countBy = (s: "all" | ExamStatus) => (s === "all" ? all.length : all.filter((e) => e.status === s).length);

  if (loading) return <PageSkeleton />;
  if (!canGrade) return <Forbidden />;

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("staff.title")}
        description={t("staff.subtitle")}
        actions={
          canAuthor ? (
            <>
              <Button variant="outline" asChild>
                <Link href="/exam-builder/banks">
                  <Library aria-hidden /> {t("banks.title")}
                </Link>
              </Button>
              <Button onClick={() => setCreateOpen(true)}>
                <Plus aria-hidden /> {t("staff.new_exam")}
              </Button>
            </>
          ) : null
        }
      />

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div role="group" aria-label={t("staff.filter_status")} className="flex flex-wrap gap-1.5">
          {STATUS_FILTERS.map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={status === s}
              onClick={() => setStatus(s)}
              className={cn(
                "inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
                status === s
                  ? "border-primary bg-primary text-primary-foreground"
                  : "bg-background text-muted-foreground hover:bg-accent hover:text-accent-foreground"
              )}
            >
              {s === "all" ? t("staff.all") : t(`status.${s}`)}
              <span className="tabular-nums opacity-80">{countBy(s)}</span>
            </button>
          ))}
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative">
            <Search className="pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t("staff.search")}
              aria-label={t("staff.search")}
              className="ps-8 sm:w-64"
            />
          </div>
          <Select value={offering} onValueChange={setOffering}>
            <SelectTrigger className="sm:w-64" aria-label={t("staff.filter_offering")}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t("staff.all_offerings")}</SelectItem>
              {(offerings.data ?? []).map((o) => (
                <SelectItem key={o.id} value={String(o.id)}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {isLoading ? (
        <PageSkeleton rows={5} />
      ) : isError ? (
        <LoadError onRetry={() => refetch()} />
      ) : all.length === 0 ? (
        <StateView
          icon={ClipboardList}
          title={t("staff.empty_title")}
          description={t("staff.empty_body")}
          className="rounded-xl border border-dashed"
          actions={
            canAuthor ? (
              <Button onClick={() => setCreateOpen(true)}>
                <Plus aria-hidden /> {t("staff.new_exam")}
              </Button>
            ) : undefined
          }
        />
      ) : groups.length === 0 ? (
        <p className="rounded-lg border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
          {t("staff.no_match")}
        </p>
      ) : (
        groups.map(([id, g]) => (
          <section key={id} aria-label={g.label} className="space-y-2">
            <h2 className="text-sm font-semibold text-muted-foreground">{g.label}</h2>
            <ul className="divide-y rounded-lg border bg-card">
              {g.exams.map((e) => (
                <ExamRow key={e.id} exam={e} canAuthor={canAuthor} />
              ))}
            </ul>
          </section>
        ))
      )}

      {canAuthor ? <CreateExamDialog open={createOpen} onOpenChange={setCreateOpen} /> : null}
    </div>
  );
}

function ExamRow({ exam, canAuthor }: { exam: Exam; canAuthor: boolean }) {
  const t = useTranslations("exams");
  const d = useDateText();
  const router = useRouter();
  const confirm = useConfirm();
  const del = useDeleteExam();
  const invalidate = useInvalidateExams();
  const [busy, setBusy] = useState(false);
  const review = exam.counts?.needs_review ?? 0;
  const submitted = (exam.counts?.submitted ?? 0) + (exam.counts?.graded ?? 0);

  const duplicate = async () => {
    setBusy(true);
    try {
      const clone = await runExamAction(exam.id, "duplicate");
      await invalidate();
      toast.success(t("staff.duplicated"));
      router.push(`/exam-builder/${clone.id}`);
    } catch (err) {
      toast.error(apiErrorMessage(err, t("staff.action_failed")));
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    const ok = await confirm({
      title: t("staff.delete_title"),
      description: t("staff.delete_body", { title: exam.title }),
      confirmLabel: t("builder.delete"),
      destructive: true,
    });
    if (!ok) return;
    try {
      await del.mutateAsync(exam.id);
      toast.success(t("staff.deleted"));
    } catch (err) {
      toast.error(apiErrorMessage(err, t("staff.action_failed")));
    }
  };

  return (
    <li className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <Link href={`/exam-builder/${exam.id}`} className="truncate font-medium hover:underline">
            {exam.title || t("staff.untitled")}
          </Link>
          <ExamStatusPill status={exam.status} />
          {review > 0 ? (
            <Link
              href={`/exam-builder/${exam.id}/responses`}
              className="rounded-full bg-warning-soft px-2 py-0.5 text-xs font-medium text-warning hover:underline"
            >
              {t("staff.to_review", { count: review })}
            </Link>
          ) : null}
        </div>
        <p className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground tabular-nums">
          <span>{t("staff.questions_marks", { count: exam.question_count, marks: marksText(exam.total_marks) })}</span>
          {exam.opens_at || exam.closes_at ? (
            <span>
              {d.dateTime(exam.opens_at)} – {d.dateTime(exam.closes_at)}
            </span>
          ) : (
            <span>{t("staff.no_window")}</span>
          )}
          {exam.status !== "draft" ? <span>{t("staff.submissions", { count: submitted })}</span> : null}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {exam.status !== "draft" ? (
          <Button variant="outline" size="sm" asChild>
            <Link href={`/exam-builder/${exam.id}/responses`}>
              <Inbox aria-hidden /> {t("tabs.responses")}
            </Link>
          </Button>
        ) : null}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" aria-label={t("builder.more_actions")} disabled={busy}>
              {busy ? <Loader2 className="animate-spin" aria-hidden /> : <MoreHorizontal aria-hidden />}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem asChild>
              <Link href={`/exam-builder/${exam.id}`}>
                <Pencil aria-hidden /> {t("staff.open")}
              </Link>
            </DropdownMenuItem>
            {canAuthor && exam.can_manage ? (
              <>
                <DropdownMenuItem onSelect={duplicate}>
                  <Copy aria-hidden /> {t("builder.duplicate")}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem variant="destructive" onSelect={remove}>
                  <Trash2 aria-hidden /> {t("builder.delete")}
                </DropdownMenuItem>
              </>
            ) : null}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </li>
  );
}

function CreateExamDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const t = useTranslations("exams");
  const router = useRouter();
  const offerings = useOfferingOptions();
  const create = useCreateExam();
  const [title, setTitle] = useState("");
  const [offering, setOffering] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !offering) return;
    try {
      const exam = await create.mutateAsync({ title: title.trim(), course_offering: Number(offering) });
      toast.success(t("staff.created"));
      onOpenChange(false);
      setTitle("");
      router.push(`/exam-builder/${exam.id}`);
    } catch (err) {
      toast.error(apiErrorMessage(err, t("staff.action_failed")));
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <form onSubmit={submit} className="space-y-4">
          <DialogHeader>
            <DialogTitle>{t("staff.new_exam")}</DialogTitle>
            <DialogDescription>{t("staff.create_body")}</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="new-exam-title">{t("settings.title")}</Label>
            <Input
              id="new-exam-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t("staff.title_placeholder")}
              required
              autoFocus
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="new-exam-offering">{t("fields.course")}</Label>
            <Select value={offering} onValueChange={setOffering}>
              <SelectTrigger id="new-exam-offering" className="w-full">
                <SelectValue placeholder={t("staff.choose_offering")} />
              </SelectTrigger>
              <SelectContent>
                {(offerings.data ?? []).map((o) => (
                  <SelectItem key={o.id} value={String(o.id)}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {offerings.data && offerings.data.length === 0 ? (
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <FileQuestion className="size-3.5" aria-hidden /> {t("staff.no_offerings")}
              </p>
            ) : null}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" disabled={!title.trim() || !offering || create.isPending}>
              {create.isPending ? <Loader2 className="animate-spin" aria-hidden /> : null}
              {t("staff.create")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
