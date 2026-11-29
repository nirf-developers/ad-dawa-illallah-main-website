"use client";

import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { toast } from "sonner";
import {
  ArrowLeft,
  CheckCircle2,
  Copy,
  EyeOff,
  Link2,
  Loader2,
  Lock,
  RotateCcw,
  Send,
  Undo2,
} from "lucide-react";

import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { StateView } from "@/components/app-shell/state-view";
import { Forbidden } from "@/components/auth/forbidden";
import { useConfirm } from "@/components/providers/confirm-provider";
import {
  apiErrorMessage,
  createShareLink,
  type ExamAction,
  type ExamDetail,
  type ExamInput,
  type ResultsVisibility,
} from "@/lib/api/exams";
import { useExam, useExamAction, useOfferingOptions, useUpdateExam } from "@/lib/queries/exams";
import { QuestionsTab } from "./questions-tab";
import { ResponsesPanel } from "./responses-panel";
import { AnalyticsTab } from "./analytics-tab";
import { ExamStatusPill, marksText } from "./shared";
import { LoadError, PageSkeleton, fromLocalInput, toLocalInput, useExamPermissions } from "./staff-shared";

const TABS = ["questions", "settings", "responses", "analytics"] as const;
type Tab = (typeof TABS)[number];

export function ExamEditorPage({ examId }: { examId: number }) {
  const t = useTranslations("exams");
  const { canAuthor, canGrade, loading } = useExamPermissions();
  const { data: exam, isLoading, isError, error, refetch } = useExam(examId);
  const searchParams = useSearchParams();
  const initial = searchParams.get("tab");
  const [tab, setTab] = useState<Tab>(TABS.includes(initial as Tab) ? (initial as Tab) : "questions");

  const changeTab = (value: string) => {
    setTab(value as Tab);
    const url = new URL(window.location.href);
    url.searchParams.set("tab", value);
    window.history.replaceState(null, "", url.toString());
  };

  if (loading || isLoading) return <PageSkeleton />;
  if (!canGrade) return <Forbidden />;
  if (isError || !exam) {
    const notFound = (error as { response?: { status?: number } })?.response?.status === 404;
    return notFound ? (
      <StateView
        icon={Lock}
        title={t("editor.not_found_title")}
        description={t("editor.not_found_body")}
        actions={
          <Button variant="outline" asChild>
            <Link href="/exam-builder">{t("editor.back")}</Link>
          </Button>
        }
      />
    ) : (
      <LoadError onRetry={() => refetch()} />
    );
  }

  const editable = canAuthor && exam.can_manage;
  const started = !!exam.counts && exam.counts.in_progress + exam.counts.submitted + exam.counts.graded > 0;
  const readOnlyReason = !editable ? t("editor.read_only") : started ? t("editor.locked_started") : undefined;

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <Link
          href="/exam-builder"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" aria-hidden /> {t("editor.back")}
        </Link>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-semibold tracking-tight">{exam.title || t("staff.untitled")}</h1>
              <ExamStatusPill status={exam.status} />
              {exam.results_published ? (
                <span className="rounded-full bg-info-soft px-2 py-0.5 text-xs font-medium text-info">
                  {t("settings.results_released")}
                </span>
              ) : null}
            </div>
            <p className="mt-1 text-sm text-muted-foreground tabular-nums">
              {exam.offering_label || exam.course_title} ·{" "}
              {t("staff.questions_marks", { count: exam.question_count ?? exam.questions.length, marks: marksText(exam.total_marks) })}
            </p>
          </div>
        </div>
      </div>

      <Tabs value={tab} onValueChange={changeTab} className="gap-5">
        <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          <TabsList>
            {TABS.map((k) => (
              <TabsTrigger key={k} value={k} className="px-3">
                {t(`tabs.${k}`)}
                {k === "responses" && exam.counts?.needs_review ? (
                  <span className="ms-1 rounded-full bg-warning-soft px-1.5 text-xs text-warning tabular-nums">
                    {exam.counts.needs_review}
                  </span>
                ) : null}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>
        <TabsContent value="questions">
          <QuestionsTab exam={exam} readOnlyReason={readOnlyReason} />
        </TabsContent>
        <TabsContent value="settings">
          <SettingsTab exam={exam} editable={editable} canGrade={canGrade} started={started} />
        </TabsContent>
        <TabsContent value="responses">
          {tab === "responses" ? <ResponsesPanel exam={exam} /> : null}
        </TabsContent>
        <TabsContent value="analytics">{tab === "analytics" ? <AnalyticsTab examId={exam.id} /> : null}</TabsContent>
      </Tabs>
    </div>
  );
}

/* ─── Settings ───────────────────────────────────────────────────────────── */

interface Form {
  title: string;
  description: string;
  instructions: string;
  course_offering: string;
  opens_at: string;
  closes_at: string;
  duration_minutes: string;
  max_attempts: string;
  shuffle_questions: boolean;
  shuffle_options: boolean;
  questions_per_attempt: string;
  pass_marks: string;
  weight_percent: string;
  results_visibility: ResultsVisibility;
  show_correct_answers: boolean;
}

function toForm(e: ExamDetail): Form {
  const s = (v: unknown) => (v === null || v === undefined ? "" : String(v));
  return {
    title: e.title,
    description: e.description,
    instructions: e.instructions,
    course_offering: String(e.course_offering),
    opens_at: toLocalInput(e.opens_at),
    closes_at: toLocalInput(e.closes_at),
    duration_minutes: s(e.duration_minutes),
    max_attempts: s(e.max_attempts),
    shuffle_questions: e.shuffle_questions,
    shuffle_options: e.shuffle_options,
    questions_per_attempt: s(e.questions_per_attempt),
    pass_marks: e.pass_marks === null ? "" : marksText(e.pass_marks),
    weight_percent: e.weight_percent === null ? "" : marksText(e.weight_percent),
    results_visibility: e.results_visibility,
    show_correct_answers: e.show_correct_answers,
  };
}

function toPayload(f: Form): ExamInput {
  const int = (v: string) => (v.trim() === "" ? null : Math.max(0, Math.floor(Number(v))));
  return {
    title: f.title.trim(),
    description: f.description,
    instructions: f.instructions,
    course_offering: Number(f.course_offering),
    opens_at: fromLocalInput(f.opens_at),
    closes_at: fromLocalInput(f.closes_at),
    duration_minutes: int(f.duration_minutes) || null,
    max_attempts: int(f.max_attempts) || 1,
    shuffle_questions: f.shuffle_questions,
    shuffle_options: f.shuffle_options,
    questions_per_attempt: int(f.questions_per_attempt) || null,
    pass_marks: f.pass_marks.trim() === "" ? null : f.pass_marks.trim(),
    weight_percent: f.weight_percent.trim() === "" ? null : f.weight_percent.trim(),
    results_visibility: f.results_visibility,
    show_correct_answers: f.show_correct_answers,
  };
}

function SettingsTab({
  exam,
  editable,
  canGrade,
  started,
}: {
  exam: ExamDetail;
  editable: boolean;
  canGrade: boolean;
  started: boolean;
}) {
  const t = useTranslations("exams");
  const update = useUpdateExam(exam.id);
  const offerings = useOfferingOptions();
  const [form, setForm] = useState<Form>(() => toForm(exam));
  const original = useMemo(() => JSON.stringify(toForm(exam)), [exam]);
  const dirty = JSON.stringify(form) !== original;

  // Re-sync only when the saved values actually change (not on every refetch).
  const [syncedFrom, setSyncedFrom] = useState(original);
  if (syncedFrom !== original) {
    setSyncedFrom(original);
    setForm(JSON.parse(original) as Form);
  }

  const set = <K extends keyof Form>(key: K, value: Form[K]) => setForm((f) => ({ ...f, [key]: value }));

  const errors: string[] = [];
  if (!form.title.trim()) errors.push(t("settings.err_title"));
  if (form.opens_at && form.closes_at && new Date(form.opens_at) >= new Date(form.closes_at))
    errors.push(t("settings.err_window"));
  const draw = Number(form.questions_per_attempt);
  if (form.questions_per_attempt && draw > exam.questions.length)
    errors.push(t("settings.err_draw", { count: exam.questions.length }));
  if (form.pass_marks && Number(form.pass_marks) > Number(exam.total_marks)) errors.push(t("settings.err_pass"));

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (errors.length) return;
    try {
      await update.mutateAsync(toPayload(form));
      toast.success(t("settings.saved"));
    } catch (err) {
      toast.error(apiErrorMessage(err, t("builder.save_failed")));
    }
  };

  const disabled = !editable;
  const field = "space-y-2";

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <form onSubmit={save} className="space-y-6" aria-describedby={errors.length ? "settings-errors" : undefined}>
        <fieldset disabled={disabled} className="space-y-4 rounded-xl border bg-card p-4 sm:p-5">
          <legend className="sr-only">{t("settings.general")}</legend>
          <h2 className="text-base font-semibold">{t("settings.general")}</h2>
          <div className={field}>
            <Label htmlFor="ex-title">{t("settings.title")}</Label>
            <Input id="ex-title" value={form.title} onChange={(e) => set("title", e.target.value)} required />
          </div>
          <div className={field}>
            <Label htmlFor="ex-offering">{t("fields.course")}</Label>
            <Select
              value={form.course_offering}
              onValueChange={(v) => set("course_offering", v)}
              disabled={disabled || started}
            >
              <SelectTrigger id="ex-offering" className="w-full">
                <SelectValue placeholder={exam.offering_label} />
              </SelectTrigger>
              <SelectContent>
                {(offerings.data ?? []).map((o) => (
                  <SelectItem key={o.id} value={String(o.id)}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className={field}>
            <Label htmlFor="ex-desc">{t("settings.description")}</Label>
            <Textarea id="ex-desc" rows={2} value={form.description} onChange={(e) => set("description", e.target.value)} />
          </div>
          <div className={field}>
            <Label htmlFor="ex-instr">{t("intro.instructions")}</Label>
            <Textarea
              id="ex-instr"
              rows={4}
              value={form.instructions}
              onChange={(e) => set("instructions", e.target.value)}
              placeholder={t("settings.instructions_hint")}
            />
          </div>
        </fieldset>

        <fieldset disabled={disabled} className="space-y-4 rounded-xl border bg-card p-4 sm:p-5">
          <legend className="sr-only">{t("settings.timing")}</legend>
          <h2 className="text-base font-semibold">{t("settings.timing")}</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className={field}>
              <Label htmlFor="ex-open">{t("fields.opens_at")}</Label>
              <Input id="ex-open" type="datetime-local" value={form.opens_at} onChange={(e) => set("opens_at", e.target.value)} />
            </div>
            <div className={field}>
              <Label htmlFor="ex-close">{t("fields.closes_at")}</Label>
              <Input id="ex-close" type="datetime-local" value={form.closes_at} onChange={(e) => set("closes_at", e.target.value)} />
            </div>
            <div className={field}>
              <Label htmlFor="ex-dur">{t("settings.duration_minutes")}</Label>
              <Input
                id="ex-dur"
                type="number"
                min={1}
                inputMode="numeric"
                value={form.duration_minutes}
                onChange={(e) => set("duration_minutes", e.target.value)}
                placeholder={t("intro.untimed")}
              />
            </div>
            <div className={field}>
              <Label htmlFor="ex-att">{t("settings.max_attempts")}</Label>
              <Input
                id="ex-att"
                type="number"
                min={1}
                inputMode="numeric"
                value={form.max_attempts}
                onChange={(e) => set("max_attempts", e.target.value)}
              />
            </div>
          </div>
          <p className="text-xs text-muted-foreground">{t("settings.timing_hint")}</p>
        </fieldset>

        <fieldset disabled={disabled} className="space-y-4 rounded-xl border bg-card p-4 sm:p-5">
          <legend className="sr-only">{t("settings.delivery")}</legend>
          <h2 className="text-base font-semibold">{t("settings.delivery")}</h2>
          <SwitchRow
            id="ex-shq"
            label={t("settings.shuffle_questions")}
            checked={form.shuffle_questions}
            onChange={(v) => set("shuffle_questions", v)}
            disabled={disabled}
          />
          <SwitchRow
            id="ex-sho"
            label={t("settings.shuffle_options")}
            checked={form.shuffle_options}
            onChange={(v) => set("shuffle_options", v)}
            disabled={disabled}
          />
          <div className={field}>
            <Label htmlFor="ex-draw">{t("settings.questions_per_attempt")}</Label>
            <Input
              id="ex-draw"
              type="number"
              min={1}
              max={exam.questions.length || undefined}
              inputMode="numeric"
              value={form.questions_per_attempt}
              onChange={(e) => set("questions_per_attempt", e.target.value)}
              placeholder={t("settings.all_questions")}
              className="sm:max-w-48"
            />
            <p className="text-xs text-muted-foreground">{t("settings.draw_hint")}</p>
          </div>
        </fieldset>

        <fieldset disabled={disabled} className="space-y-4 rounded-xl border bg-card p-4 sm:p-5">
          <legend className="sr-only">{t("settings.grading")}</legend>
          <h2 className="text-base font-semibold">{t("settings.grading")}</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className={field}>
              <Label htmlFor="ex-pass">{t("fields.pass_marks")}</Label>
              <Input
                id="ex-pass"
                type="number"
                min={0}
                step="0.01"
                value={form.pass_marks}
                onChange={(e) => set("pass_marks", e.target.value)}
                placeholder={t("intro.none")}
              />
              <p className="text-xs text-muted-foreground tabular-nums">
                {t("settings.out_of", { marks: marksText(exam.total_marks) })}
              </p>
            </div>
            <div className={field}>
              <Label htmlFor="ex-weight">{t("settings.weight")}</Label>
              <Input
                id="ex-weight"
                type="number"
                min={0}
                max={100}
                step="0.01"
                value={form.weight_percent}
                onChange={(e) => set("weight_percent", e.target.value)}
                placeholder="0"
              />
              <p className="text-xs text-muted-foreground">{t("settings.weight_hint")}</p>
            </div>
          </div>
          <div className={field}>
            <Label htmlFor="ex-vis">{t("settings.results_visibility")}</Label>
            <Select
              value={form.results_visibility}
              onValueChange={(v) => set("results_visibility", v as ResultsVisibility)}
              disabled={disabled}
            >
              <SelectTrigger id="ex-vis" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(["immediate", "after_close", "manual"] as ResultsVisibility[]).map((v) => (
                  <SelectItem key={v} value={v}>
                    {t(`visibility.${v}`)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <SwitchRow
            id="ex-keys"
            label={t("settings.show_correct_answers")}
            hint={t("settings.show_correct_hint")}
            checked={form.show_correct_answers}
            onChange={(v) => set("show_correct_answers", v)}
            disabled={disabled}
          />
        </fieldset>

        {editable ? (
          <div className="sticky bottom-0 z-10 -mx-1 flex flex-col gap-2 border-t bg-background/95 px-1 py-3 backdrop-blur sm:flex-row sm:items-center sm:justify-between">
            <div id="settings-errors" aria-live="polite" className="text-sm text-destructive">
              {errors[0] ?? (dirty ? <span className="text-muted-foreground">{t("settings.unsaved")}</span> : null)}
            </div>
            <div className="flex gap-2">
              <Button type="button" variant="outline" disabled={!dirty || update.isPending} onClick={() => setForm(toForm(exam))}>
                {t("settings.discard")}
              </Button>
              <Button type="submit" disabled={!dirty || errors.length > 0 || update.isPending}>
                {update.isPending ? <Loader2 className="animate-spin" aria-hidden /> : null}
                {t("settings.save")}
              </Button>
            </div>
          </div>
        ) : null}
      </form>

      <aside className="space-y-4">
        <LifecycleCard exam={exam} editable={editable} canGrade={canGrade} dirty={dirty} />
        {editable ? <ShareCard exam={exam} /> : null}
      </aside>
    </div>
  );
}

function SwitchRow({
  id,
  label,
  hint,
  checked,
  onChange,
  disabled,
}: {
  id: string;
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div>
        <Label htmlFor={id}>{label}</Label>
        {hint ? <p className="mt-1 text-xs text-muted-foreground">{hint}</p> : null}
      </div>
      <Switch id={id} checked={checked} onCheckedChange={onChange} disabled={disabled} />
    </div>
  );
}

function LifecycleCard({
  exam,
  editable,
  canGrade,
  dirty,
}: {
  exam: ExamDetail;
  editable: boolean;
  canGrade: boolean;
  dirty: boolean;
}) {
  const t = useTranslations("exams");
  const confirm = useConfirm();
  const action = useExamAction(exam.id);
  const [running, setRunning] = useState<ExamAction | null>(null);

  const run = async (a: ExamAction, opts: { title: string; body: string; destructive?: boolean; label: string }) => {
    const ok = await confirm({
      title: opts.title,
      description: opts.body,
      confirmLabel: opts.label,
      destructive: opts.destructive,
    });
    if (!ok) return;
    setRunning(a);
    try {
      await action.mutateAsync(a);
      toast.success(t(`lifecycle.done_${a.replace("-", "_")}`));
    } catch (err) {
      toast.error(apiErrorMessage(err, t("staff.action_failed")));
    } finally {
      setRunning(null);
    }
  };

  const spin = (a: ExamAction) => (running === a ? <Loader2 className="animate-spin" aria-hidden /> : null);

  return (
    <section className="space-y-3 rounded-xl border bg-card p-4" aria-labelledby="lifecycle-h">
      <div className="flex items-center justify-between gap-2">
        <h2 id="lifecycle-h" className="text-base font-semibold">
          {t("lifecycle.title")}
        </h2>
        <ExamStatusPill status={exam.status} />
      </div>
      <p className="text-sm text-muted-foreground">{t(`lifecycle.about_${exam.status}`)}</p>
      {dirty ? <p className="text-xs text-warning">{t("lifecycle.save_first")}</p> : null}
      <div className="flex flex-col gap-2">
        {editable && exam.status === "draft" ? (
          <Button
            disabled={!!running || dirty || exam.questions.length === 0}
            onClick={() =>
              run("publish", {
                title: t("lifecycle.publish_title"),
                body: t("lifecycle.publish_body"),
                label: t("lifecycle.publish"),
              })
            }
          >
            {spin("publish") ?? <Send aria-hidden />} {t("lifecycle.publish")}
          </Button>
        ) : null}
        {editable && exam.status === "published" ? (
          <>
            <Button
              variant="outline"
              disabled={!!running}
              onClick={() =>
                run("close", {
                  title: t("lifecycle.close_title"),
                  body: t("lifecycle.close_body"),
                  label: t("lifecycle.close"),
                  destructive: true,
                })
              }
            >
              {spin("close") ?? <Lock aria-hidden />} {t("lifecycle.close")}
            </Button>
            <Button
              variant="ghost"
              disabled={!!running}
              onClick={() =>
                run("unpublish", {
                  title: t("lifecycle.unpublish_title"),
                  body: t("lifecycle.unpublish_body"),
                  label: t("lifecycle.unpublish"),
                })
              }
            >
              {spin("unpublish") ?? <Undo2 aria-hidden />} {t("lifecycle.unpublish")}
            </Button>
          </>
        ) : null}
        {editable && exam.status === "closed" ? (
          <Button
            variant="outline"
            disabled={!!running}
            onClick={() =>
              run("reopen", {
                title: t("lifecycle.reopen_title"),
                body: t("lifecycle.reopen_body"),
                label: t("lifecycle.reopen"),
              })
            }
          >
            {spin("reopen") ?? <RotateCcw aria-hidden />} {t("lifecycle.reopen")}
          </Button>
        ) : null}
        {canGrade && exam.status !== "draft" ? (
          exam.results_published ? (
            <Button
              variant="outline"
              disabled={!!running}
              onClick={() =>
                run("hide-results", {
                  title: t("lifecycle.hide_title"),
                  body: t("lifecycle.hide_body"),
                  label: t("lifecycle.hide"),
                })
              }
            >
              {spin("hide-results") ?? <EyeOff aria-hidden />} {t("lifecycle.hide")}
            </Button>
          ) : (
            <Button
              variant="outline"
              disabled={!!running}
              onClick={() =>
                run("release-results", {
                  title: t("lifecycle.release_title"),
                  body: t("lifecycle.release_body"),
                  label: t("lifecycle.release"),
                })
              }
            >
              {spin("release-results") ?? <CheckCircle2 aria-hidden />} {t("lifecycle.release")}
            </Button>
          )
        ) : null}
      </div>
    </section>
  );
}

function ShareCard({ exam }: { exam: ExamDetail }) {
  const t = useTranslations("exams");
  const locale = useLocale();
  const confirm = useConfirm();
  const [token, setToken] = useState(exam.share_token);
  const [busy, setBusy] = useState(false);
  const url = token && typeof window !== "undefined" ? `${window.location.origin}/${locale}/exams/share/${token}` : "";

  const make = async (regenerate: boolean) => {
    if (regenerate) {
      const ok = await confirm({
        title: t("share_link.regenerate_title"),
        description: t("share_link.regenerate_body"),
        confirmLabel: t("share_link.regenerate"),
        destructive: true,
      });
      if (!ok) return;
    }
    setBusy(true);
    try {
      const res = await createShareLink(exam.id, regenerate);
      setToken(res.share_token);
      const link = `${window.location.origin}/${locale}${res.path}`;
      await navigator.clipboard?.writeText(link).catch(() => undefined);
      toast.success(t("share_link.copied"));
    } catch (err) {
      toast.error(apiErrorMessage(err, t("staff.action_failed")));
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      toast.success(t("share_link.copied"));
    } catch {
      toast.error(t("share_link.copy_failed"));
    }
  };

  return (
    <section className="space-y-3 rounded-xl border bg-card p-4" aria-labelledby="share-h">
      <h2 id="share-h" className="text-base font-semibold">
        {t("share_link.title")}
      </h2>
      <p className="text-sm text-muted-foreground">{t("share_link.body")}</p>
      {token ? (
        <>
          <Input readOnly value={url} aria-label={t("share_link.title")} onFocus={(e) => e.target.select()} className="text-xs" />
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={copy}>
              <Copy aria-hidden /> {t("share_link.copy")}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => make(true)} disabled={busy}>
              {busy ? <Loader2 className="animate-spin" aria-hidden /> : <RotateCcw aria-hidden />}{" "}
              {t("share_link.regenerate")}
            </Button>
          </div>
        </>
      ) : (
        <Button size="sm" variant="outline" onClick={() => make(false)} disabled={busy}>
          {busy ? <Loader2 className="animate-spin" aria-hidden /> : <Link2 aria-hidden />} {t("share_link.create")}
        </Button>
      )}
    </section>
  );
}
