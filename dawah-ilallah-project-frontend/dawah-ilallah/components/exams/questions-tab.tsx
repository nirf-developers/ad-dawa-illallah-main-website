"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { useQueryClient } from "@tanstack/react-query";
import { Eye, FileQuestion, Layers, Library, Loader2, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { StateView } from "@/components/app-shell/state-view";
import { useConfirm } from "@/components/providers/confirm-provider";
import {
  apiErrorMessage,
  createQuestion,
  createSection,
  deleteQuestion,
  deleteSection,
  duplicateQuestion,
  reorderExam,
  updateSection,
  type ExamDetail,
  type ExamSection,
  type Question,
} from "@/lib/api/exams";
import { examKeys } from "@/lib/queries/exams";
import { CopyToBankDialog, ExamPreviewDialog, ImportFromBankDialog } from "./bank-dialogs";
import { QuestionCard } from "./question-card";
import { marksText } from "./shared";

interface Group {
  section: ExamSection | null;
  questions: Question[];
}

function buildGroups(exam: ExamDetail): Group[] {
  const bySection = new Map<number | null, Question[]>();
  for (const q of [...exam.questions].sort((a, b) => a.order - b.order || a.id - b.id)) {
    const key = q.section ?? null;
    bySection.set(key, [...(bySection.get(key) ?? []), q]);
  }
  const groups: Group[] = [];
  const loose = bySection.get(null) ?? [];
  if (loose.length || exam.sections.length === 0) groups.push({ section: null, questions: loose });
  for (const s of [...exam.sections].sort((a, b) => a.order - b.order || a.id - b.id)) {
    groups.push({ section: s, questions: bySection.get(s.id) ?? [] });
  }
  return groups;
}

export function QuestionsTab({ exam, readOnlyReason }: { exam: ExamDetail; readOnlyReason?: string }) {
  const t = useTranslations("exams");
  const qc = useQueryClient();
  const confirm = useConfirm();
  const [openId, setOpenId] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [bankFor, setBankFor] = useState<Question | null>(null);

  const readOnly = !!readOnlyReason;
  const groups = buildGroups(exam);
  const refresh = () => qc.invalidateQueries({ queryKey: examKeys.all });

  async function run<T>(fn: () => Promise<T>, errorKey = "builder.save_failed"): Promise<T | undefined> {
    setBusy(true);
    try {
      const out = await fn();
      await refresh();
      return out;
    } catch (e) {
      toast.error(apiErrorMessage(e, t(errorKey)));
    } finally {
      setBusy(false);
    }
  }

  async function addQuestion(section: number | null) {
    const created = await run(() =>
      createQuestion({
        exam: exam.id,
        section,
        type: "mcq",
        prompt: "",
        marks: 1,
        required: true,
        options: [
          { text: "", is_correct: false },
          { text: "", is_correct: false },
        ],
      })
    );
    if (created) setOpenId(created.id);
  }

  async function addSection() {
    await run(() => createSection({ exam: exam.id, title: t("builder.new_section_title", { n: exam.sections.length + 1 }) }));
  }

  async function move(group: Group, qid: number, dir: -1 | 1) {
    if (busy) return;
    const list = [...group.questions];
    const i = list.findIndex((q) => q.id === qid);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    const rows: { id: number; section: number | null }[] = [];
    for (const g of groups) {
      const items = g === group ? list : g.questions;
      for (const q of items) rows.push({ id: q.id, section: g.section?.id ?? null });
    }
    await run(() => reorderExam(exam.id, { sections: exam.sections.map((s) => s.id), questions: rows }));
  }

  async function moveSection(sectionId: number, dir: -1 | 1) {
    if (busy) return;
    const ids = exam.sections.map((s) => s.id);
    const i = ids.indexOf(sectionId);
    const j = i + dir;
    if (j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    const rows: { id: number; section: number | null }[] = [];
    const ordered = [groups.find((g) => !g.section), ...ids.map((id) => groups.find((g) => g.section?.id === id))];
    for (const g of ordered) {
      if (!g) continue;
      for (const q of g.questions) rows.push({ id: q.id, section: g.section?.id ?? null });
    }
    await run(() => reorderExam(exam.id, { sections: ids, questions: rows }));
  }

  async function remove(q: Question) {
    const ok = await confirm({
      title: t("builder.delete_question_title"),
      description: t("builder.delete_question_body"),
      destructive: true,
      confirmLabel: t("builder.delete"),
    });
    if (!ok) return;
    if (openId === q.id) setOpenId(null);
    await run(() => deleteQuestion(q.id), "builder.delete_failed");
  }

  async function removeSection(s: ExamSection) {
    const ok = await confirm({
      title: t("builder.delete_section_title"),
      description: t("builder.delete_section_body"),
      destructive: true,
      confirmLabel: t("builder.delete"),
    });
    if (ok) await run(() => deleteSection(s.id), "builder.delete_failed");
  }

  const problemCount = exam.questions.filter(
    (q) =>
      !q.prompt.trim() ||
      (["mcq", "checkbox", "dropdown", "true_false"].includes(q.type) &&
        (q.options.filter((o) => o.text.trim()).length < 2 || !q.options.some((o) => o.is_correct)))
  ).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground tabular-nums">
          {t("builder.summary", { count: exam.questions.length, marks: marksText(exam.total_marks) })}
          {problemCount ? (
            <span className="ms-2 font-medium text-warning">{t("builder.need_attention", { count: problemCount })}</span>
          ) : null}
        </p>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => setPreviewOpen(true)} disabled={!exam.questions.length}>
            <Eye aria-hidden /> {t("builder.preview")}
          </Button>
          {!readOnly ? (
            <>
              <Button variant="outline" size="sm" onClick={() => setImportOpen(true)}>
                <Library aria-hidden /> {t("builder.import_bank")}
              </Button>
              <Button variant="outline" size="sm" onClick={addSection} disabled={busy}>
                <Layers aria-hidden /> {t("builder.add_section")}
              </Button>
            </>
          ) : null}
        </div>
      </div>

      {readOnly ? (
        <p className="rounded-lg bg-info-soft px-4 py-2.5 text-sm text-info">{readOnlyReason}</p>
      ) : null}

      {exam.questions.length === 0 && exam.sections.length === 0 ? (
        <StateView
          icon={FileQuestion}
          title={t("builder.empty_title")}
          description={t("builder.empty_body")}
          className="rounded-xl border border-dashed py-12 md:py-12"
          actions={
            !readOnly ? (
              <>
                <Button onClick={() => addQuestion(null)} disabled={busy}>
                  {busy ? <Loader2 className="animate-spin" aria-hidden /> : <Plus aria-hidden />}
                  {t("builder.add_question")}
                </Button>
                <Button variant="outline" onClick={() => setImportOpen(true)}>
                  <Library aria-hidden /> {t("builder.import_bank")}
                </Button>
              </>
            ) : undefined
          }
        />
      ) : (
        groups.map((group) => {
          let numberBase = 0;
          for (const g of groups) {
            if (g === group) break;
            numberBase += g.questions.length;
          }
          return (
            <section
              key={group.section?.id ?? "loose"}
              aria-label={group.section?.title || t("builder.questions")}
              className="space-y-3"
            >
              {group.section ? (
                <SectionHeader
                  section={group.section}
                  index={exam.sections.findIndex((s) => s.id === group.section!.id)}
                  count={exam.sections.length}
                  readOnly={readOnly}
                  onRename={(patch) => run(() => updateSection(group.section!.id, patch))}
                  onDelete={() => removeSection(group.section!)}
                  onMove={(dir) => moveSection(group.section!.id, dir)}
                />
              ) : null}
              {group.questions.map((q, i) => (
                <QuestionCard
                  key={q.id}
                  question={q}
                  index={numberBase + i}
                  isFirst={i === 0}
                  isLast={i === group.questions.length - 1}
                  open={openId === q.id}
                  sections={exam.sections}
                  readOnly={readOnly}
                  busy={busy}
                  onOpen={() => setOpenId(q.id)}
                  onClose={() => setOpenId(null)}
                  onChanged={refresh}
                  onMove={(dir) => move(group, q.id, dir)}
                  onDuplicate={() => run(() => duplicateQuestion(q.id))}
                  onDelete={() => remove(q)}
                  onCopyToBank={() => setBankFor(q)}
                />
              ))}
              {!readOnly ? (
                <Button
                  variant="outline"
                  className="w-full border-dashed"
                  onClick={() => addQuestion(group.section?.id ?? null)}
                  disabled={busy}
                >
                  <Plus aria-hidden /> {t("builder.add_question")}
                </Button>
              ) : null}
            </section>
          );
        })
      )}

      <ImportFromBankDialog
        open={importOpen}
        onOpenChange={setImportOpen}
        examId={exam.id}
        sections={exam.sections}
        onImported={refresh}
      />
      <CopyToBankDialog question={bankFor} onClose={() => setBankFor(null)} />
      <ExamPreviewDialog open={previewOpen} onOpenChange={setPreviewOpen} exam={exam} />
    </div>
  );
}

function SectionHeader({
  section,
  index,
  count,
  readOnly,
  onRename,
  onDelete,
  onMove,
}: {
  section: ExamSection;
  index: number;
  count: number;
  readOnly: boolean;
  onRename: (patch: { title?: string; description?: string }) => void;
  onDelete: () => void;
  onMove: (dir: -1 | 1) => void;
}) {
  const t = useTranslations("exams");
  const [title, setTitle] = useState(section.title);
  const [description, setDescription] = useState(section.description);
  return (
    <div className="space-y-2 rounded-xl border bg-accent/50 p-3 sm:p-4">
      <div className="flex items-center gap-2">
        <Layers className="size-4 shrink-0 text-accent-foreground" aria-hidden />
        <Input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onBlur={() => title !== section.title && onRename({ title })}
          aria-label={t("builder.section_title")}
          placeholder={t("builder.section_title")}
          readOnly={readOnly}
          className="h-9 border-transparent bg-transparent text-base font-semibold shadow-none focus-visible:border-input focus-visible:bg-background"
        />
        {!readOnly ? (
          <div className="flex shrink-0 gap-1">
            <Button variant="ghost" size="sm" disabled={index === 0} onClick={() => onMove(-1)}>
              {t("builder.section_up")}
            </Button>
            <Button variant="ghost" size="sm" disabled={index === count - 1} onClick={() => onMove(1)}>
              {t("builder.section_down")}
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="size-8 text-destructive hover:text-destructive"
              onClick={onDelete}
              aria-label={t("builder.delete_section_title")}
            >
              <Trash2 aria-hidden />
            </Button>
          </div>
        ) : null}
      </div>
      <Input
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        onBlur={() => description !== section.description && onRename({ description })}
        aria-label={t("builder.section_description")}
        placeholder={t("builder.section_description")}
        readOnly={readOnly}
        className="h-8 border-transparent bg-transparent text-sm shadow-none focus-visible:border-input focus-visible:bg-background"
      />
    </div>
  );
}
