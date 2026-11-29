"use client";

import { useId, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { FileText, Loader2, Paperclip, X } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { uploadExamAnswerFile, type AttachmentInfo, type KeyedQuestion } from "@/lib/api/exams";

export interface LocalAnswer {
  selected: number[];
  text: string;
  scale: number | null;
  files: AttachmentInfo[];
  flagged: boolean;
}

export const EMPTY_ANSWER: LocalAnswer = { selected: [], text: "", scale: null, files: [], flagged: false };

export function isAnswered(q: KeyedQuestion, a: LocalAnswer | undefined): boolean {
  if (!a) return false;
  switch (q.type) {
    case "mcq":
    case "checkbox":
    case "dropdown":
    case "true_false":
      return a.selected.length > 0;
    case "short":
    case "paragraph":
      return a.text.trim().length > 0;
    case "scale":
      return a.scale !== null;
    case "file":
      return a.files.length > 0;
    default:
      return false;
  }
}

interface Props {
  question: KeyedQuestion;
  answer: LocalAnswer;
  attemptId: number;
  disabled?: boolean;
  onChange: (next: LocalAnswer) => void;
}

export function TakeQuestionInput({ question: q, answer, attemptId, disabled, onChange }: Props) {
  const t = useTranslations("exams");
  const uid = useId();
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  if (q.type === "mcq" || q.type === "true_false") {
    return (
      <RadioGroup
        value={answer.selected[0] ? String(answer.selected[0]) : ""}
        onValueChange={(v) => onChange({ ...answer, selected: [Number(v)] })}
        disabled={disabled}
        aria-label={q.prompt}
        className="gap-2"
      >
        {q.options.map((o) => {
          const id = `${uid}-${o.id}`;
          const checked = answer.selected[0] === o.id;
          return (
            <Label
              key={o.id}
              htmlFor={id}
              className={cn(
                "flex cursor-pointer items-start gap-3 rounded-lg border bg-card p-3 text-sm font-normal leading-relaxed transition-colors hover:bg-accent/50",
                checked && "border-primary bg-accent"
              )}
            >
              <RadioGroupItem id={id} value={String(o.id)} className="mt-0.5" />
              <span className="min-w-0 break-words">{o.text}</span>
            </Label>
          );
        })}
      </RadioGroup>
    );
  }

  if (q.type === "checkbox") {
    return (
      <div role="group" aria-label={q.prompt} className="space-y-2">
        <p className="text-xs text-muted-foreground">{t("take.select_all")}</p>
        {q.options.map((o) => {
          const id = `${uid}-${o.id}`;
          const checked = answer.selected.includes(o.id);
          return (
            <Label
              key={o.id}
              htmlFor={id}
              className={cn(
                "flex cursor-pointer items-start gap-3 rounded-lg border bg-card p-3 text-sm font-normal leading-relaxed transition-colors hover:bg-accent/50",
                checked && "border-primary bg-accent"
              )}
            >
              <Checkbox
                id={id}
                checked={checked}
                disabled={disabled}
                className="mt-0.5"
                onCheckedChange={(v) =>
                  onChange({
                    ...answer,
                    selected: v ? [...answer.selected, o.id] : answer.selected.filter((x) => x !== o.id),
                  })
                }
              />
              <span className="min-w-0 break-words">{o.text}</span>
            </Label>
          );
        })}
      </div>
    );
  }

  if (q.type === "dropdown") {
    return (
      <Select
        value={answer.selected[0] ? String(answer.selected[0]) : ""}
        onValueChange={(v) => onChange({ ...answer, selected: [Number(v)] })}
        disabled={disabled}
      >
        <SelectTrigger className="w-full max-w-md" aria-label={q.prompt}>
          <SelectValue placeholder={t("take.choose")} />
        </SelectTrigger>
        <SelectContent>
          {q.options.map((o) => (
            <SelectItem key={o.id} value={String(o.id)}>
              {o.text}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    );
  }

  if (q.type === "short") {
    return (
      <Input
        value={answer.text}
        onChange={(e) => onChange({ ...answer, text: e.target.value })}
        disabled={disabled}
        maxLength={500}
        aria-label={q.prompt}
        placeholder={t("take.your_answer")}
        className="max-w-xl"
      />
    );
  }

  if (q.type === "paragraph") {
    return (
      <Textarea
        value={answer.text}
        onChange={(e) => onChange({ ...answer, text: e.target.value })}
        disabled={disabled}
        aria-label={q.prompt}
        placeholder={t("take.your_answer")}
        rows={8}
        className="min-h-40"
      />
    );
  }

  if (q.type === "scale") {
    const min = Number(q.config.min ?? 1);
    const max = Number(q.config.max ?? 5);
    const values = Array.from({ length: max - min + 1 }, (_, i) => min + i);
    return (
      <div className="space-y-2">
        <RadioGroup
          value={answer.scale === null ? "" : String(answer.scale)}
          onValueChange={(v) => onChange({ ...answer, scale: Number(v) })}
          disabled={disabled}
          aria-label={q.prompt}
          className="flex flex-wrap gap-2"
        >
          {values.map((v) => {
            const id = `${uid}-s${v}`;
            const checked = answer.scale === v;
            return (
              <Label
                key={v}
                htmlFor={id}
                className={cn(
                  "flex size-11 cursor-pointer flex-col items-center justify-center rounded-lg border bg-card text-sm font-medium tabular-nums transition-colors hover:bg-accent/50",
                  checked && "border-primary bg-primary text-primary-foreground hover:bg-primary"
                )}
              >
                <RadioGroupItem id={id} value={String(v)} className="sr-only" />
                {v}
              </Label>
            );
          })}
        </RadioGroup>
        {q.config.min_label || q.config.max_label ? (
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>{String(q.config.min_label ?? "")}</span>
            <span>{String(q.config.max_label ?? "")}</span>
          </div>
        ) : null}
      </div>
    );
  }

  // file
  const maxFiles = Number(q.config.max_files ?? 1);
  async function pick(files: FileList | null) {
    if (!files || !files.length) return;
    const room = maxFiles - answer.files.length;
    if (room <= 0) {
      toast.error(t("take.file_limit", { count: maxFiles }));
      return;
    }
    setUploading(true);
    try {
      const added: AttachmentInfo[] = [];
      for (const file of Array.from(files).slice(0, room)) {
        added.push(await uploadExamAnswerFile(file, attemptId));
      }
      onChange({ ...answer, files: [...answer.files, ...added] });
    } catch {
      toast.error(t("take.file_failed"));
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  return (
    <div className="space-y-3">
      {answer.files.length ? (
        <ul className="space-y-2">
          {answer.files.map((f) => (
            <li key={f.id} className="flex items-center gap-2 rounded-lg border bg-card px-3 py-2 text-sm">
              <FileText className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              <span className="min-w-0 flex-1 truncate">{f.name}</span>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-7"
                disabled={disabled}
                aria-label={t("take.remove_file", { name: f.name })}
                onClick={() => onChange({ ...answer, files: answer.files.filter((x) => x.id !== f.id) })}
              >
                <X aria-hidden />
              </Button>
            </li>
          ))}
        </ul>
      ) : null}
      <input
        ref={fileRef}
        type="file"
        className="sr-only"
        tabIndex={-1}
        multiple={maxFiles > 1}
        onChange={(e) => pick(e.target.files)}
        aria-hidden
      />
      <Button
        type="button"
        variant="outline"
        disabled={disabled || uploading || answer.files.length >= maxFiles}
        onClick={() => fileRef.current?.click()}
      >
        {uploading ? <Loader2 className="animate-spin" aria-hidden /> : <Paperclip aria-hidden />}
        {uploading ? t("take.uploading") : t("take.attach_file")}
      </Button>
      <p className="text-xs text-muted-foreground">{t("take.file_hint", { count: maxFiles })}</p>
    </div>
  );
}
