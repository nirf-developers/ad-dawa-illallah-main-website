"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowLeft, Library, Loader2, Pencil, Plus, Search, Trash2 } from "lucide-react";

import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PageHeader, StateView } from "@/components/app-shell/state-view";
import { Forbidden } from "@/components/auth/forbidden";
import { useConfirm } from "@/components/providers/confirm-provider";
import { cn } from "@/lib/utils";
import {
  apiErrorMessage,
  createBank,
  createQuestion,
  deleteBank,
  deleteQuestion,
  duplicateQuestion,
  updateBank,
  updateQuestion,
  type QuestionBank,
} from "@/lib/api/exams";
import { examKeys, useBankQuestions, useBanks, useCourseOptions } from "@/lib/queries/exams";
import { QuestionCard } from "./question-card";
import { LoadError, PageSkeleton, useExamPermissions } from "./staff-shared";

export function BanksPage() {
  const t = useTranslations("exams");
  const { canAuthor, loading } = useExamPermissions();
  const { data, isLoading, isError, refetch } = useBanks(canAuthor);
  const [selected, setSelected] = useState<number | null>(null);
  const [editing, setEditing] = useState<QuestionBank | "new" | null>(null);
  const [search, setSearch] = useState("");
  const confirm = useConfirm();
  const qc = useQueryClient();

  const banks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (data ?? []).filter((b) => !q || b.name.toLowerCase().includes(q) || b.course_title.toLowerCase().includes(q));
  }, [data, search]);
  const current = (data ?? []).find((b) => b.id === selected) ?? null;

  if (loading) return <PageSkeleton />;
  if (!canAuthor) return <Forbidden />;

  const remove = async (bank: QuestionBank) => {
    const ok = await confirm({
      title: t("banks.delete_title"),
      description: t("banks.delete_body", { name: bank.name, count: bank.question_count }),
      confirmLabel: t("builder.delete"),
      destructive: true,
    });
    if (!ok) return;
    try {
      await deleteBank(bank.id);
      if (selected === bank.id) setSelected(null);
      await qc.invalidateQueries({ queryKey: examKeys.banks });
      toast.success(t("banks.deleted"));
    } catch (err) {
      toast.error(apiErrorMessage(err, t("staff.action_failed")));
    }
  };

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <Link href="/exam-builder" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" aria-hidden /> {t("editor.back")}
        </Link>
        <PageHeader
          title={t("banks.title")}
          description={t("banks.subtitle")}
          actions={
            <Button onClick={() => setEditing("new")}>
              <Plus aria-hidden /> {t("banks.new")}
            </Button>
          }
        />
      </div>

      {isLoading ? (
        <PageSkeleton rows={3} />
      ) : isError ? (
        <LoadError onRetry={() => refetch()} />
      ) : (data ?? []).length === 0 ? (
        <StateView
          icon={Library}
          title={t("banks.empty_title")}
          description={t("banks.empty_body")}
          className="rounded-xl border border-dashed"
          actions={
            <Button onClick={() => setEditing("new")}>
              <Plus aria-hidden /> {t("banks.new")}
            </Button>
          }
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-[18rem_minmax(0,1fr)]">
          <div className="space-y-3">
            <div className="relative">
              <Search className="pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <Input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t("banks.search")}
                aria-label={t("banks.search")}
                className="ps-8"
              />
            </div>
            <ul className="space-y-1.5" aria-label={t("banks.title")}>
              {banks.map((b) => (
                <li key={b.id}>
                  <button
                    type="button"
                    onClick={() => setSelected(b.id)}
                    aria-current={selected === b.id ? "true" : undefined}
                    className={cn(
                      "w-full rounded-lg border px-3 py-2.5 text-start transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
                      selected === b.id ? "border-primary bg-accent" : "bg-card hover:bg-accent/60"
                    )}
                  >
                    <span className="block truncate font-medium">{b.name}</span>
                    <span className="block truncate text-xs text-muted-foreground tabular-nums">
                      {b.course_title || t("banks.no_course")} · {t("banks.question_count", { count: b.question_count })}
                    </span>
                  </button>
                </li>
              ))}
              {banks.length === 0 ? <li className="px-1 text-sm text-muted-foreground">{t("staff.no_match")}</li> : null}
            </ul>
          </div>

          {current ? (
            <BankDetail bank={current} onEdit={() => setEditing(current)} onDelete={() => remove(current)} />
          ) : (
            <StateView
              icon={Library}
              title={t("banks.pick_title")}
              description={t("banks.pick_body")}
              className="rounded-xl border border-dashed py-12 md:py-16"
            />
          )}
        </div>
      )}

      <BankDialog
        bank={editing}
        onClose={() => setEditing(null)}
        onSaved={(b) => {
          setSelected(b.id);
          setEditing(null);
        }}
      />
    </div>
  );
}

function BankDetail({ bank, onEdit, onDelete }: { bank: QuestionBank; onEdit: () => void; onDelete: () => void }) {
  const t = useTranslations("exams");
  const qc = useQueryClient();
  const confirm = useConfirm();
  const { data, isLoading, isError, refetch } = useBankQuestions(bank.id);
  const [openId, setOpenId] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const questions = useMemo(() => [...(data ?? [])].sort((a, b) => a.order - b.order || a.id - b.id), [data]);

  const reload = async () => {
    await refetch();
    qc.invalidateQueries({ queryKey: examKeys.banks });
  };

  const add = async () => {
    setBusy(true);
    try {
      const q = await createQuestion({
        bank: bank.id,
        type: "mcq",
        prompt: "",
        marks: 1,
        order: questions.length,
        options: [
          { text: "", is_correct: false },
          { text: "", is_correct: false },
        ],
      });
      await reload();
      setOpenId(q.id);
    } catch (err) {
      toast.error(apiErrorMessage(err, t("builder.save_failed")));
    } finally {
      setBusy(false);
    }
  };

  const move = async (index: number, dir: -1 | 1) => {
    const a = questions[index];
    const b = questions[index + dir];
    if (!a || !b) return;
    try {
      await Promise.all([updateQuestion(a.id, { order: index + dir }), updateQuestion(b.id, { order: index })]);
      await refetch();
    } catch (err) {
      toast.error(apiErrorMessage(err, t("builder.save_failed")));
    }
  };

  const dup = async (id: number) => {
    try {
      const q = await duplicateQuestion(id);
      await reload();
      setOpenId(q.id);
    } catch (err) {
      toast.error(apiErrorMessage(err, t("builder.save_failed")));
    }
  };

  const del = async (id: number) => {
    const ok = await confirm({
      title: t("builder.delete_question_title"),
      description: t("builder.delete_question_body"),
      confirmLabel: t("builder.delete"),
      destructive: true,
    });
    if (!ok) return;
    try {
      await deleteQuestion(id);
      if (openId === id) setOpenId(null);
      await reload();
    } catch (err) {
      toast.error(apiErrorMessage(err, t("builder.save_failed")));
    }
  };

  return (
    <section className="min-w-0 space-y-4" aria-labelledby="bank-h">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h2 id="bank-h" className="text-lg font-semibold">
            {bank.name}
          </h2>
          <p className="text-sm text-muted-foreground">
            {bank.course_title || t("banks.no_course")}
            {bank.description ? ` · ${bank.description}` : ""}
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={onEdit}>
            <Pencil aria-hidden /> {t("banks.edit")}
          </Button>
          <Button size="sm" variant="ghost" onClick={onDelete} className="text-destructive hover:text-destructive">
            <Trash2 aria-hidden /> {t("builder.delete")}
          </Button>
        </div>
      </div>

      {isLoading ? (
        <PageSkeleton rows={3} />
      ) : isError ? (
        <LoadError onRetry={() => refetch()} />
      ) : (
        <ol className="space-y-3">
          {questions.map((q, i) => (
            <li key={q.id}>
              <QuestionCard
                question={q}
                index={i}
                isFirst={i === 0}
                isLast={i === questions.length - 1}
                open={openId === q.id}
                onOpen={() => setOpenId(q.id)}
                onClose={() => setOpenId(null)}
                onChanged={reload}
                onMove={(dir) => move(i, dir)}
                onDuplicate={() => dup(q.id)}
                onDelete={() => del(q.id)}
              />
            </li>
          ))}
          {questions.length === 0 ? (
            <li className="rounded-lg border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
              {t("bank.no_questions")}
            </li>
          ) : null}
        </ol>
      )}
      <Button variant="outline" onClick={add} disabled={busy}>
        {busy ? <Loader2 className="animate-spin" aria-hidden /> : <Plus aria-hidden />} {t("builder.add_question")}
      </Button>
    </section>
  );
}

function BankDialog({
  bank,
  onClose,
  onSaved,
}: {
  bank: QuestionBank | "new" | null;
  onClose: () => void;
  onSaved: (b: QuestionBank) => void;
}) {
  const open = bank !== null;
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>{open ? <BankForm key={bank === "new" ? "new" : bank.id} bank={bank} onClose={onClose} onSaved={onSaved} /> : null}</DialogContent>
    </Dialog>
  );
}

function BankForm({
  bank,
  onClose,
  onSaved,
}: {
  bank: QuestionBank | "new";
  onClose: () => void;
  onSaved: (b: QuestionBank) => void;
}) {
  const t = useTranslations("exams");
  const qc = useQueryClient();
  const courses = useCourseOptions();
  const existing = bank === "new" ? null : bank;
  const [name, setName] = useState(existing?.name ?? "");
  const [description, setDescription] = useState(existing?.description ?? "");
  const [course, setCourse] = useState(existing?.course ? String(existing.course) : "none");
  const [saving, setSaving] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    const payload = { name: name.trim(), description, course: course === "none" ? null : Number(course) };
    try {
      const saved = existing ? await updateBank(existing.id, payload) : await createBank(payload);
      await qc.invalidateQueries({ queryKey: examKeys.banks });
      toast.success(t("banks.saved"));
      onSaved(saved);
    } catch (err) {
      toast.error(apiErrorMessage(err, t("builder.save_failed")));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <DialogHeader>
        <DialogTitle>{existing ? t("banks.edit") : t("banks.new")}</DialogTitle>
        <DialogDescription>{t("banks.form_body")}</DialogDescription>
      </DialogHeader>
      <div className="space-y-2">
        <Label htmlFor="bank-name">{t("banks.name")}</Label>
        <Input id="bank-name" value={name} onChange={(e) => setName(e.target.value)} required autoFocus />
      </div>
      <div className="space-y-2">
        <Label htmlFor="bank-course">{t("banks.course")}</Label>
        <Select value={course} onValueChange={setCourse}>
          <SelectTrigger id="bank-course" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="none">{t("banks.no_course")}</SelectItem>
            {(courses.data ?? []).map((c) => (
              <SelectItem key={c.id} value={String(c.id)}>
                {c.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-2">
        <Label htmlFor="bank-desc">{t("settings.description")}</Label>
        <Textarea id="bank-desc" rows={2} value={description} onChange={(e) => setDescription(e.target.value)} />
      </div>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          {t("common.cancel")}
        </Button>
        <Button type="submit" disabled={!name.trim() || saving}>
          {saving ? <Loader2 className="animate-spin" aria-hidden /> : null}
          {t("settings.save")}
        </Button>
      </DialogFooter>
    </form>
  );
}
