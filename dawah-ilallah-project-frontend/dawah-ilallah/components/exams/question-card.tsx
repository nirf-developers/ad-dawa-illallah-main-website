"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  GripVertical,
  Library,
  Loader2,
  MoreVertical,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import {
  CHOICE_TYPES,
  QUESTION_TYPES,
  apiErrorMessage,
  updateQuestion,
  type ExamSection,
  type Question,
  type QuestionConfig,
  type QuestionOption,
  type QuestionType,
} from "@/lib/api/exams";
import { marksText, toNumber } from "./shared";

/* ─── Validation shown on cards and before publishing ────────────────────── */

export function questionProblems(q: Question): string[] {
  const out: string[] = [];
  if (!q.prompt.trim()) out.push("no_prompt");
  if (CHOICE_TYPES.includes(q.type)) {
    const filled = q.options.filter((o) => o.text.trim());
    if (filled.length < 2) out.push("few_options");
    if (!filled.some((o) => o.is_correct)) out.push("no_correct");
  }
  if (q.type === "short" && !(q.config.accepted_answers ?? []).some((a) => a.trim())) out.push("no_accepted");
  return out;
}

/* ─── Draft handling ─────────────────────────────────────────────────────── */

interface Draft {
  type: QuestionType;
  prompt: string;
  help_text: string;
  required: boolean;
  marks: string;
  negative_marks: string;
  partial_credit: boolean;
  explanation: string;
  section: number | null;
  options: QuestionOption[];
  config: QuestionConfig;
}

function toDraft(q: Question): Draft {
  return {
    type: q.type,
    prompt: q.prompt,
    help_text: q.help_text,
    required: q.required,
    marks: marksText(q.marks),
    negative_marks: marksText(q.negative_marks),
    partial_credit: q.partial_credit,
    explanation: q.explanation,
    section: q.section,
    options: q.options.map((o) => ({ ...o })),
    config: { ...q.config },
  };
}

export function QuestionCard(props: {
  question: Question;
  index: number;
  isFirst: boolean;
  isLast: boolean;
  open: boolean;
  sections?: ExamSection[];
  readOnly?: boolean;
  /** A mutation/refetch is in flight; actions would act on stale data. */
  busy?: boolean;
  onOpen: () => void;
  onClose: () => void;
  onChanged: () => void;
  onMove: (dir: -1 | 1) => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onCopyToBank?: () => void;
}) {
  const { question: q, open } = props;
  const t = useTranslations("exams");
  const problems = questionProblems(q);

  if (open && !props.readOnly) return <QuestionEditor {...props} />;

  return (
    <div
      className={cn(
        "group rounded-xl border bg-card transition-colors",
        problems.length ? "border-warning/50" : "hover:border-primary/40"
      )}
    >
      <div className="flex items-start gap-2 p-3 sm:p-4">
        <GripVertical className="mt-1 hidden size-4 shrink-0 text-muted-foreground/60 sm:block" aria-hidden />
        <button
          type="button"
          onClick={props.onOpen}
          disabled={props.readOnly}
          className="min-w-0 flex-1 space-y-2 rounded-md text-start focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          aria-label={t("builder.edit_question", { n: props.index + 1 })}
        >
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
            <span className="font-semibold tabular-nums text-foreground">{props.index + 1}.</span>
            <span>{t(`qtype.${q.type}`)}</span>
            <span aria-hidden>·</span>
            <span className="tabular-nums">{t("builder.marks_short", { marks: marksText(q.marks) })}</span>
            {toNumber(q.negative_marks) > 0 ? (
              <span className="tabular-nums text-destructive">−{marksText(q.negative_marks)}</span>
            ) : null}
            {q.required ? <span className="text-destructive">{t("builder.required_flag")}</span> : null}
            {problems.length ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-warning-soft px-2 py-0.5 font-medium text-warning">
                <AlertCircle className="size-3" aria-hidden /> {t(`problem.${problems[0]}`)}
              </span>
            ) : null}
          </div>
          <p className={cn("whitespace-pre-wrap text-sm leading-relaxed", !q.prompt && "italic text-muted-foreground")}>
            {q.prompt || t("builder.untitled_question")}
          </p>
          {CHOICE_TYPES.includes(q.type) && q.options.length ? (
            <ul className="space-y-1">
              {q.options.map((o, i) => (
                <li key={o.id ?? i} className="flex items-center gap-2 text-sm text-muted-foreground">
                  {o.is_correct ? (
                    <Check className="size-4 shrink-0 text-success" aria-label={t("builder.correct")} />
                  ) : (
                    <span
                      className={cn(
                        "size-3.5 shrink-0 border",
                        q.type === "checkbox" ? "rounded-[3px]" : "rounded-full"
                      )}
                      aria-hidden
                    />
                  )}
                  <span className={cn(o.is_correct && "font-medium text-foreground")}>{o.text || "…"}</span>
                </li>
              ))}
            </ul>
          ) : q.type === "short" && q.config.accepted_answers?.length ? (
            <p className="text-sm text-muted-foreground">
              {t("builder.accepted")}: {q.config.accepted_answers.join(" / ")}
            </p>
          ) : null}
        </button>

        {!props.readOnly ? (
          <div className="flex shrink-0 items-center">
            <Button
              variant="ghost"
              size="icon"
              className="size-8"
              onClick={() => props.onMove(-1)}
              disabled={props.isFirst || props.busy}
              aria-label={t("builder.move_up")}
            >
              <ArrowUp aria-hidden />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="size-8"
              onClick={() => props.onMove(1)}
              disabled={props.isLast || props.busy}
              aria-label={t("builder.move_down")}
            >
              <ArrowDown aria-hidden />
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="size-8" disabled={props.busy} aria-label={t("builder.more_actions")}>
                  <MoreVertical aria-hidden />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onSelect={props.onDuplicate}>
                  <Copy aria-hidden /> {t("builder.duplicate")}
                </DropdownMenuItem>
                {props.onCopyToBank ? (
                  <DropdownMenuItem onSelect={props.onCopyToBank}>
                    <Library aria-hidden /> {t("builder.copy_to_bank")}
                  </DropdownMenuItem>
                ) : null}
                <DropdownMenuItem variant="destructive" onSelect={props.onDelete}>
                  <Trash2 aria-hidden /> {t("builder.delete")}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        ) : null}
      </div>
    </div>
  );
}

/* ─── Inline editor ──────────────────────────────────────────────────────── */

function QuestionEditor({
  question: q,
  index,
  sections,
  onClose,
  onChanged,
  onDuplicate,
  onDelete,
}: Parameters<typeof QuestionCard>[0]) {
  const t = useTranslations("exams");
  const [draft, setDraft] = useState<Draft>(() => toDraft(q));
  const [saving, setSaving] = useState(false);
  const [bulk, setBulk] = useState(false);
  const [bulkText, setBulkText] = useState("");
  const isChoice = CHOICE_TYPES.includes(draft.type);
  const single = draft.type === "mcq" || draft.type === "dropdown" || draft.type === "true_false";

  useEffect(() => {
    setDraft(toDraft(q));
    // Reset only when switching to a different question.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q.id]);

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((d) => ({ ...d, [key]: value }));
  const setConfig = (patch: QuestionConfig) => setDraft((d) => ({ ...d, config: { ...d.config, ...patch } }));

  function changeType(next: QuestionType) {
    setDraft((d) => {
      let options = d.options;
      if (next === "true_false") {
        options = [
          { text: t("builder.true_label"), is_correct: false },
          { text: t("builder.false_label"), is_correct: false },
        ];
      } else if (CHOICE_TYPES.includes(next)) {
        if (!CHOICE_TYPES.includes(d.type) || d.type === "true_false") {
          options = [
            { text: "", is_correct: false },
            { text: "", is_correct: false },
          ];
        } else if (next !== "checkbox") {
          let seen = false;
          options = options.map((o) => {
            if (o.is_correct && seen) return { ...o, is_correct: false };
            if (o.is_correct) seen = true;
            return o;
          });
        }
      } else {
        options = [];
      }
      const config = next === "scale" ? { min: 1, max: 5, ...d.config } : d.config;
      return { ...d, type: next, options, config };
    });
  }

  function setOption(i: number, patch: Partial<QuestionOption>) {
    setDraft((d) => ({ ...d, options: d.options.map((o, idx) => (idx === i ? { ...o, ...patch } : o)) }));
  }

  function toggleCorrect(i: number) {
    setDraft((d) => ({
      ...d,
      options: d.options.map((o, idx) =>
        single ? { ...o, is_correct: idx === i } : idx === i ? { ...o, is_correct: !o.is_correct } : o
      ),
    }));
  }

  function applyBulk() {
    const lines = bulkText
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length) {
      setDraft((d) => ({
        ...d,
        options: [...d.options.filter((o) => o.text.trim()), ...lines.map((text) => ({ text, is_correct: false }))],
      }));
    }
    setBulk(false);
    setBulkText("");
  }

  async function save() {
    const marks = Number(draft.marks);
    const neg = Number(draft.negative_marks || 0);
    if (!Number.isFinite(marks) || marks < 0) return toast.error(t("builder.err_marks"));
    if (!Number.isFinite(neg) || neg < 0) return toast.error(t("builder.err_negative"));
    setSaving(true);
    try {
      const config: QuestionConfig = { ...draft.config };
      if (draft.type === "short") {
        config.accepted_answers = (config.accepted_answers ?? []).map((a) => a.trim()).filter(Boolean);
      }
      await updateQuestion(q.id, {
        type: draft.type,
        prompt: draft.prompt,
        help_text: draft.help_text,
        required: draft.required,
        marks,
        negative_marks: neg,
        partial_credit: draft.type === "checkbox" ? draft.partial_credit : false,
        explanation: draft.explanation,
        section: q.exam ? draft.section : null,
        config,
        ...(isChoice
          ? {
              options: draft.options
                .filter((o) => o.text.trim())
                .map((o, order) => ({ id: o.id, text: o.text.trim(), is_correct: o.is_correct, order })),
            }
          : {}),
      });
      onChanged();
      onClose();
    } catch (e) {
      toast.error(apiErrorMessage(e, t("builder.save_failed")));
    } finally {
      setSaving(false);
    }
  }

  const idBase = `q-${q.id}`;

  return (
    <div className="space-y-4 rounded-xl border-2 border-primary/50 bg-card p-4 shadow-sm sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold tabular-nums">{t("builder.question_n", { n: index + 1 })}</h3>
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon" className="size-8" onClick={onDuplicate} aria-label={t("builder.duplicate")}>
            <Copy aria-hidden />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="size-8 text-destructive hover:text-destructive"
            onClick={onDelete}
            aria-label={t("builder.delete")}
          >
            <Trash2 aria-hidden />
          </Button>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-[1fr_14rem]">
        <div className="space-y-1.5">
          <Label htmlFor={`${idBase}-prompt`}>{t("builder.prompt")}</Label>
          <Textarea
            id={`${idBase}-prompt`}
            value={draft.prompt}
            onChange={(e) => set("prompt", e.target.value)}
            rows={2}
            placeholder={t("builder.prompt_placeholder")}
            autoFocus
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`${idBase}-type`}>{t("builder.type")}</Label>
          <Select value={draft.type} onValueChange={(v) => changeType(v as QuestionType)}>
            <SelectTrigger id={`${idBase}-type`} className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {QUESTION_TYPES.map((type) => (
                <SelectItem key={type} value={type}>
                  {t(`qtype.${type}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor={`${idBase}-help`} className="text-muted-foreground">
          {t("builder.help_text")}
        </Label>
        <Input id={`${idBase}-help`} value={draft.help_text} onChange={(e) => set("help_text", e.target.value)} />
      </div>

      {isChoice ? (
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium">
            {t("builder.options")}
            <span className="ms-2 text-xs font-normal text-muted-foreground">
              {single ? t("builder.pick_one_correct") : t("builder.pick_many_correct")}
            </span>
          </legend>
          <ul className="space-y-2">
            {draft.options.map((o, i) => (
              <li key={o.id ?? `new-${i}`} className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => toggleCorrect(i)}
                  aria-pressed={o.is_correct}
                  aria-label={t("builder.mark_correct", { n: i + 1 })}
                  className={cn(
                    "flex size-8 shrink-0 items-center justify-center border transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
                    single ? "rounded-full" : "rounded-md",
                    o.is_correct
                      ? "border-transparent bg-success text-success-foreground"
                      : "bg-background text-muted-foreground hover:bg-accent"
                  )}
                >
                  <Check className="size-4" aria-hidden />
                </button>
                <Input
                  value={o.text}
                  onChange={(e) => setOption(i, { text: e.target.value })}
                  placeholder={t("builder.option_n", { n: i + 1 })}
                  aria-label={t("builder.option_n", { n: i + 1 })}
                  readOnly={draft.type === "true_false"}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && draft.type !== "true_false") {
                      e.preventDefault();
                      set("options", [...draft.options.slice(0, i + 1), { text: "", is_correct: false }, ...draft.options.slice(i + 1)]);
                    }
                  }}
                />
                {draft.type !== "true_false" ? (
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-8 shrink-0"
                    disabled={draft.options.length <= 2}
                    onClick={() => set("options", draft.options.filter((_, idx) => idx !== i))}
                    aria-label={t("builder.remove_option", { n: i + 1 })}
                  >
                    <X aria-hidden />
                  </Button>
                ) : null}
              </li>
            ))}
          </ul>
          {draft.type !== "true_false" ? (
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => set("options", [...draft.options, { text: "", is_correct: false }])}
              >
                <Plus aria-hidden /> {t("builder.add_option")}
              </Button>
              <Button type="button" variant="ghost" size="sm" onClick={() => setBulk((v) => !v)}>
                {t("builder.paste_options")}
              </Button>
            </div>
          ) : null}
          {bulk ? (
            <div className="space-y-2 rounded-lg border bg-muted/40 p-3">
              <Label htmlFor={`${idBase}-bulk`}>{t("builder.paste_hint")}</Label>
              <Textarea id={`${idBase}-bulk`} rows={4} value={bulkText} onChange={(e) => setBulkText(e.target.value)} />
              <Button type="button" size="sm" onClick={applyBulk}>
                {t("builder.add_lines")}
              </Button>
            </div>
          ) : null}
        </fieldset>
      ) : null}

      {draft.type === "short" ? (
        <div className="space-y-3 rounded-lg border bg-muted/30 p-3">
          <div className="space-y-1.5">
            <Label htmlFor={`${idBase}-accepted`}>{t("builder.accepted_answers")}</Label>
            <Textarea
              id={`${idBase}-accepted`}
              rows={3}
              value={(draft.config.accepted_answers ?? []).join("\n")}
              onChange={(e) => setConfig({ accepted_answers: e.target.value.split("\n") })}
            />
            <p className="text-xs text-muted-foreground">{t("builder.accepted_hint")}</p>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <Switch
              checked={!!draft.config.case_sensitive}
              onCheckedChange={(v) => setConfig({ case_sensitive: v })}
            />
            {t("builder.case_sensitive")}
          </label>
        </div>
      ) : null}

      {draft.type === "paragraph" || draft.type === "file" ? (
        <p className="rounded-lg bg-info-soft px-3 py-2 text-sm text-info">{t("builder.manual_note")}</p>
      ) : null}

      {draft.type === "scale" ? (
        <div className="grid gap-3 rounded-lg border bg-muted/30 p-3 sm:grid-cols-4">
          <div className="space-y-1.5">
            <Label htmlFor={`${idBase}-min`}>{t("builder.scale_min")}</Label>
            <Select value={String(draft.config.min ?? 1)} onValueChange={(v) => setConfig({ min: Number(v) })}>
              <SelectTrigger id={`${idBase}-min`} className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {[0, 1].map((n) => (
                  <SelectItem key={n} value={String(n)}>
                    {n}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`${idBase}-max`}>{t("builder.scale_max")}</Label>
            <Select value={String(draft.config.max ?? 5)} onValueChange={(v) => setConfig({ max: Number(v) })}>
              <SelectTrigger id={`${idBase}-max`} className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {[2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                  <SelectItem key={n} value={String(n)}>
                    {n}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`${idBase}-minl`}>{t("builder.scale_min_label")}</Label>
            <Input
              id={`${idBase}-minl`}
              value={draft.config.min_label ?? ""}
              onChange={(e) => setConfig({ min_label: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`${idBase}-maxl`}>{t("builder.scale_max_label")}</Label>
            <Input
              id={`${idBase}-maxl`}
              value={draft.config.max_label ?? ""}
              onChange={(e) => setConfig({ max_label: e.target.value })}
            />
          </div>
        </div>
      ) : null}

      {draft.type === "file" ? (
        <div className="max-w-40 space-y-1.5">
          <Label htmlFor={`${idBase}-files`}>{t("builder.max_files")}</Label>
          <Input
            id={`${idBase}-files`}
            type="number"
            min={1}
            max={5}
            value={draft.config.max_files ?? 1}
            onChange={(e) => setConfig({ max_files: Math.max(1, Math.min(5, Number(e.target.value) || 1)) })}
          />
        </div>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="space-y-1.5">
          <Label htmlFor={`${idBase}-marks`}>{t("builder.marks")}</Label>
          <Input
            id={`${idBase}-marks`}
            type="number"
            min={0}
            step="0.25"
            inputMode="decimal"
            value={draft.marks}
            onChange={(e) => set("marks", e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`${idBase}-neg`}>{t("builder.negative")}</Label>
          <Input
            id={`${idBase}-neg`}
            type="number"
            min={0}
            step="0.25"
            inputMode="decimal"
            value={draft.negative_marks}
            onChange={(e) => set("negative_marks", e.target.value)}
            disabled={!isChoice && draft.type !== "short"}
          />
        </div>
        {q.exam && sections && sections.length ? (
          <div className="space-y-1.5">
            <Label htmlFor={`${idBase}-section`}>{t("builder.section")}</Label>
            <Select
              value={draft.section === null ? "none" : String(draft.section)}
              onValueChange={(v) => set("section", v === "none" ? null : Number(v))}
            >
              <SelectTrigger id={`${idBase}-section`} className="w-full">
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

      <div className="flex flex-wrap gap-x-6 gap-y-2">
        <label className="flex items-center gap-2 text-sm">
          <Switch checked={draft.required} onCheckedChange={(v) => set("required", v)} />
          {t("builder.required")}
        </label>
        {draft.type === "checkbox" ? (
          <label className="flex items-center gap-2 text-sm">
            <Switch checked={draft.partial_credit} onCheckedChange={(v) => set("partial_credit", v)} />
            {t("builder.partial_credit")}
          </label>
        ) : null}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor={`${idBase}-expl`} className="text-muted-foreground">
          {t("builder.explanation")}
        </Label>
        <Textarea
          id={`${idBase}-expl`}
          rows={2}
          value={draft.explanation}
          onChange={(e) => set("explanation", e.target.value)}
          placeholder={t("builder.explanation_hint")}
        />
      </div>

      <div className="flex flex-wrap justify-end gap-2 border-t pt-3">
        <Button variant="ghost" onClick={onClose} disabled={saving}>
          {t("common.cancel")}
        </Button>
        <Button onClick={save} disabled={saving}>
          {saving ? <Loader2 className="animate-spin" aria-hidden /> : <Check aria-hidden />}
          {t("builder.done")}
        </Button>
      </div>
    </div>
  );
}
