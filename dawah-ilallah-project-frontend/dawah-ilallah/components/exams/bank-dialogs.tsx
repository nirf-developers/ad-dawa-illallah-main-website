"use client";

import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { useQuery } from "@tanstack/react-query";
import { Library, Loader2 } from "lucide-react";
import { toast } from "sonner";

import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  apiErrorMessage,
  copyQuestionToBank,
  importQuestions,
  listBankQuestions,
  type ExamDetail,
  type ExamSection,
  type KeyedQuestion,
  type Question,
} from "@/lib/api/exams";
import { useBanks } from "@/lib/queries/exams";
import { EMPTY_ANSWER, TakeQuestionInput, type LocalAnswer } from "./take-question";
import { marksText } from "./shared";

/* ─── Import from bank ───────────────────────────────────────────────────── */

export function ImportFromBankDialog({
  open,
  onOpenChange,
  examId,
  sections,
  onImported,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  examId: number;
  sections: ExamSection[];
  onImported: () => void;
}) {
  const t = useTranslations("exams");
  const { data: banks, isLoading: loadingBanks } = useBanks();
  const [bankId, setBankId] = useState<string>("");
  const [search, setSearch] = useState("");
  const [picked, setPicked] = useState<Set<number>>(new Set());
  const [sectionId, setSectionId] = useState<string>("none");
  const [busy, setBusy] = useState(false);

  const { data: questions, isFetching } = useQuery({
    queryKey: ["exams", "bank-questions", bankId, search],
    queryFn: () => listBankQuestions(Number(bankId), search || undefined),
    enabled: open && !!bankId,
  });

  useEffect(() => {
    if (!open) {
      setPicked(new Set());
      setSearch("");
    }
  }, [open]);

  const list = questions ?? [];
  const allPicked = list.length > 0 && list.every((q) => picked.has(q.id));

  async function submit() {
    setBusy(true);
    try {
      const created = await importQuestions(examId, {
        question_ids: [...picked],
        section: sectionId === "none" ? null : Number(sectionId),
      });
      toast.success(t("bank.imported", { count: created.length }));
      onImported();
      onOpenChange(false);
    } catch (e) {
      toast.error(apiErrorMessage(e, t("bank.import_failed")));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{t("bank.import_title")}</DialogTitle>
          <DialogDescription>{t("bank.import_body")}</DialogDescription>
        </DialogHeader>

        {!loadingBanks && !(banks ?? []).length ? (
          <div className="space-y-3 rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
            <Library className="mx-auto size-6" aria-hidden />
            <p>{t("bank.none_yet")}</p>
            <Button asChild variant="outline" size="sm">
              <Link href="/exam-builder/banks">{t("bank.manage")}</Link>
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="import-bank">{t("bank.choose")}</Label>
                <Select
                  value={bankId}
                  onValueChange={(v) => {
                    setBankId(v);
                    setPicked(new Set());
                  }}
                >
                  <SelectTrigger id="import-bank" className="w-full">
                    <SelectValue placeholder={t("bank.choose_placeholder")} />
                  </SelectTrigger>
                  <SelectContent>
                    {(banks ?? []).map((b) => (
                      <SelectItem key={b.id} value={String(b.id)}>
                        {b.name} ({b.question_count})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              {sections.length ? (
                <div className="space-y-1.5">
                  <Label htmlFor="import-section">{t("bank.into_section")}</Label>
                  <Select value={sectionId} onValueChange={setSectionId}>
                    <SelectTrigger id="import-section" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">{t("builder.no_section")}</SelectItem>
                      {sections.map((s) => (
                        <SelectItem key={s.id} value={String(s.id)}>
                          {s.title || t("builder.untitled_section")}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              ) : null}
            </div>

            {bankId ? (
              <>
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={t("bank.search")}
                  aria-label={t("bank.search")}
                />
                <div className="rounded-lg border">
                  <label className="flex items-center gap-3 border-b bg-muted/40 px-3 py-2 text-sm font-medium">
                    <Checkbox
                      checked={allPicked}
                      onCheckedChange={(v) => setPicked(v ? new Set(list.map((q) => q.id)) : new Set())}
                    />
                    {t("bank.select_all", { count: list.length })}
                    {isFetching ? <Loader2 className="ms-auto size-4 animate-spin" aria-hidden /> : null}
                  </label>
                  <ul className="max-h-72 divide-y overflow-y-auto">
                    {list.map((q) => (
                      <li key={q.id}>
                        <label className="flex cursor-pointer items-start gap-3 px-3 py-2.5 text-sm hover:bg-accent/40">
                          <Checkbox
                            className="mt-0.5"
                            checked={picked.has(q.id)}
                            onCheckedChange={(v) => {
                              const next = new Set(picked);
                              if (v) next.add(q.id);
                              else next.delete(q.id);
                              setPicked(next);
                            }}
                          />
                          <span className="min-w-0 flex-1">
                            <span className="block break-words">{q.prompt || t("builder.untitled_question")}</span>
                            <span className="text-xs text-muted-foreground">
                              {t(`qtype.${q.type}`)} · {t("builder.marks_short", { marks: marksText(q.marks) })}
                            </span>
                          </span>
                        </label>
                      </li>
                    ))}
                    {!list.length && !isFetching ? (
                      <li className="px-3 py-6 text-center text-sm text-muted-foreground">{t("bank.no_questions")}</li>
                    ) : null}
                  </ul>
                </div>
              </>
            ) : null}
          </div>
        )}

        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            {t("common.cancel")}
          </Button>
          <Button onClick={submit} disabled={!picked.size || busy}>
            {busy ? <Loader2 className="animate-spin" aria-hidden /> : null}
            {t("bank.import_n", { count: picked.size })}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ─── Copy a question into a bank ────────────────────────────────────────── */

export function CopyToBankDialog({ question, onClose }: { question: Question | null; onClose: () => void }) {
  const t = useTranslations("exams");
  const { data: banks } = useBanks();
  const [bankId, setBankId] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (!question || !bankId) return;
    setBusy(true);
    try {
      await copyQuestionToBank(question.id, Number(bankId));
      toast.success(t("bank.copied"));
      onClose();
    } catch (e) {
      toast.error(apiErrorMessage(e, t("bank.copy_failed")));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={!!question} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("bank.copy_title")}</DialogTitle>
          <DialogDescription>{t("bank.copy_body")}</DialogDescription>
        </DialogHeader>
        {(banks ?? []).length ? (
          <div className="space-y-1.5">
            <Label htmlFor="copy-bank">{t("bank.choose")}</Label>
            <Select value={bankId} onValueChange={setBankId}>
              <SelectTrigger id="copy-bank" className="w-full">
                <SelectValue placeholder={t("bank.choose_placeholder")} />
              </SelectTrigger>
              <SelectContent>
                {(banks ?? []).map((b) => (
                  <SelectItem key={b.id} value={String(b.id)}>
                    {b.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            {t("bank.none_yet")}{" "}
            <Link href="/exam-builder/banks" className="text-primary underline underline-offset-4">
              {t("bank.manage")}
            </Link>
          </p>
        )}
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button onClick={submit} disabled={!bankId || busy}>
            {busy ? <Loader2 className="animate-spin" aria-hidden /> : null}
            {t("bank.copy")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ─── Student-eye preview (nothing is saved) ─────────────────────────────── */

function asKeyed(q: Question): KeyedQuestion {
  return {
    id: q.id,
    section: q.section,
    type: q.type,
    prompt: q.prompt,
    help_text: q.help_text,
    required: q.required,
    marks: q.marks,
    negative_marks: q.negative_marks,
    config: q.config,
    options: q.options.map((o) => ({ id: o.id as number, text: o.text })),
  };
}

export function ExamPreviewDialog({
  open,
  onOpenChange,
  exam,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  exam: ExamDetail;
}) {
  const t = useTranslations("exams");
  const [answers, setAnswers] = useState<Record<number, LocalAnswer>>({});
  const questions = useMemo(
    () => [...exam.questions].sort((a, b) => a.order - b.order || a.id - b.id),
    [exam.questions]
  );

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        onOpenChange(o);
        if (!o) setAnswers({});
      }}
    >
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{t("builder.preview_title")}</DialogTitle>
          <DialogDescription>{t("builder.preview_body")}</DialogDescription>
        </DialogHeader>
        <h3 className="text-lg font-semibold">{exam.title}</h3>
        {exam.instructions ? (
          <p className="whitespace-pre-wrap text-sm text-muted-foreground">{exam.instructions}</p>
        ) : null}
        <ol className="space-y-4">
          {questions.map((q, i) => (
            <li key={q.id} className="space-y-3 rounded-xl border bg-card p-4">
              <p className="text-xs text-muted-foreground tabular-nums">
                {i + 1}. {t("builder.marks_short", { marks: marksText(q.marks) })}
                {q.required ? <span className="text-destructive"> *</span> : null}
              </p>
              <p className="whitespace-pre-wrap text-sm font-medium">{q.prompt || t("builder.untitled_question")}</p>
              {q.help_text ? <p className="text-sm text-muted-foreground">{q.help_text}</p> : null}
              <TakeQuestionInput
                question={asKeyed(q)}
                answer={answers[q.id] ?? EMPTY_ANSWER}
                attemptId={0}
                disabled={q.type === "file"}
                onChange={(next) => setAnswers((a) => ({ ...a, [q.id]: next }))}
              />
            </li>
          ))}
        </ol>
      </DialogContent>
    </Dialog>
  );
}
