"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import {
  ArrowBigUp, BadgeCheck, CheckCircle2, EyeOff, MessageCircleQuestion, Pencil, Trash2, ShieldOff,
} from "lucide-react";
import { toast } from "sonner";

import { cn } from "@/lib/utils";
import { useAuthStore } from "@/store/auth-store";
import type { LessonAnswer, LessonQuestion, QAOrdering } from "@/lib/api/engagement";
import { useQAMutations, useQuestions } from "@/lib/queries/engagement";
import { useConfirm } from "@/components/providers/confirm-provider";
import { StateView } from "@/components/app-shell/state-view";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ListSkeleton, PersonAvatar, useActionError, useRelativeTime } from "./shared";

type Mutations = ReturnType<typeof useQAMutations>;

export function LessonQA({ contentId }: { contentId: number }) {
  const t = useTranslations("engagement.qa");
  const tc = useTranslations("engagement.common");
  const canModerate = useAuthStore((s) => s.hasPermission("REVIEWS_MODERATE"));
  const [ordering, setOrdering] = useState<QAOrdering>("top");
  const [asking, setAsking] = useState(false);

  const query = useQuestions(contentId, ordering);
  const m = useQAMutations(contentId);

  if (query.isPending) return <ListSkeleton rows={3} />;

  if (query.isError) {
    const status = (query.error as { response?: { status?: number } })?.response?.status;
    if (status === 403) {
      return <StateView icon={ShieldOff} title={t("forbidden_title")} description={t("forbidden_body")} />;
    }
    return (
      <StateView
        tone="danger"
        icon={MessageCircleQuestion}
        title={tc("load_error")}
        actions={<Button onClick={() => query.refetch()}>{tc("retry")}</Button>}
      />
    );
  }

  const questions = query.data.results;

  return (
    <section aria-labelledby={`qa-title-${contentId}`} className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <h2 id={`qa-title-${contentId}`} className="me-auto text-base font-semibold">
          {t("title")}
        </h2>
        <Select value={ordering} onValueChange={(v) => setOrdering(v as QAOrdering)}>
          <SelectTrigger size="sm" className="w-44" aria-label={t("sort")}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="top">{t("sort_top")}</SelectItem>
            <SelectItem value="newest">{t("sort_newest")}</SelectItem>
            <SelectItem value="unanswered">{t("sort_unanswered")}</SelectItem>
          </SelectContent>
        </Select>
        {!asking && <Button size="sm" onClick={() => setAsking(true)}>{t("ask")}</Button>}
      </div>

      {asking && <AskForm contentId={contentId} m={m} onDone={() => setAsking(false)} />}

      {questions.length === 0 ? (
        !asking && (
          <StateView
            icon={MessageCircleQuestion}
            title={t("empty_title")}
            description={t("empty_body")}
            className="py-10 md:py-12"
            actions={<Button onClick={() => setAsking(true)}>{t("ask")}</Button>}
          />
        )
      ) : (
        <ul className="space-y-3">
          {questions.map((q) => (
            <QuestionCard key={q.id} q={q} m={m} canModerate={canModerate} />
          ))}
        </ul>
      )}
    </section>
  );
}

function AskForm({ contentId, m, onDone }: { contentId: number; m: Mutations; onDone: () => void }) {
  const t = useTranslations("engagement.qa");
  const tc = useTranslations("engagement.common");
  const onError = useActionError();
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [error, setError] = useState(false);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) {
      setError(true);
      return;
    }
    m.ask.mutate({ content: contentId, title: title.trim(), body: body.trim() }, { onSuccess: onDone, onError });
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-3 rounded-xl border bg-card p-4">
      <div className="space-y-1.5">
        <Label htmlFor={`q-title-${contentId}`}>{t("question_title")}</Label>
        <Input
          id={`q-title-${contentId}`}
          value={title}
          maxLength={200}
          placeholder={t("question_title_placeholder")}
          aria-invalid={error}
          onChange={(e) => {
            setTitle(e.target.value);
            setError(false);
          }}
        />
        {error && <p className="text-xs text-destructive">{t("validation")}</p>}
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`q-body-${contentId}`}>{t("question_body")}</Label>
        <Textarea
          id={`q-body-${contentId}`}
          rows={3}
          value={body}
          placeholder={t("question_body_placeholder")}
          onChange={(e) => setBody(e.target.value)}
        />
      </div>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onDone}>
          {tc("cancel")}
        </Button>
        <Button type="submit" disabled={m.ask.isPending}>
          {t("post_question")}
        </Button>
      </div>
    </form>
  );
}

function VoteButton({
  count, active, onClick, disabled,
}: { count: number; active: boolean; onClick: () => void; disabled?: boolean }) {
  const t = useTranslations("engagement.qa");
  return (
    <Button
      variant={active ? "secondary" : "ghost"}
      size="sm"
      className={cn("h-8 gap-1 px-2 tabular-nums", active && "text-primary")}
      aria-pressed={active}
      aria-label={`${t("upvote")}: ${t("upvote_count", { count })}`}
      disabled={disabled}
      onClick={onClick}
    >
      <ArrowBigUp className={cn("size-4", active && "fill-current")} aria-hidden />
      {count}
    </Button>
  );
}

function QuestionCard({ q, m, canModerate }: { q: LessonQuestion; m: Mutations; canModerate: boolean }) {
  const t = useTranslations("engagement.qa");
  const tc = useTranslations("engagement.common");
  const relative = useRelativeTime();
  const confirm = useConfirm();
  const onError = useActionError();
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(q.title);
  const [body, setBody] = useState(q.body);
  const [reply, setReply] = useState("");
  const [replying, setReplying] = useState(false);

  async function onDelete() {
    const ok = await confirm({
      title: t("delete_question_title"),
      description: t("delete_body"),
      confirmLabel: tc("delete"),
      destructive: true,
    });
    if (ok) m.deleteQuestion.mutate(q.id, { onError });
  }

  function saveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    m.editQuestion.mutate(
      { id: q.id, title: title.trim(), body: body.trim() },
      { onSuccess: () => setEditing(false), onError }
    );
  }

  function postReply(e: React.FormEvent) {
    e.preventDefault();
    if (!reply.trim()) return;
    m.answer.mutate(
      { question: q.id, body: reply.trim() },
      {
        onSuccess: () => {
          setReply("");
          setReplying(false);
          toast.success(t("post_answer"));
        },
        onError,
      }
    );
  }

  return (
    <li className={cn("rounded-xl border bg-card p-4", q.is_hidden && "opacity-70")}>
      <div className="flex items-start gap-3">
        <PersonAvatar user={q.author} />
        <div className="min-w-0 flex-1">
          {editing ? (
            <form onSubmit={saveEdit} className="space-y-2">
              <Input value={title} maxLength={200} aria-label={t("question_title")} onChange={(e) => setTitle(e.target.value)} />
              <Textarea value={body} rows={3} aria-label={t("question_body")} onChange={(e) => setBody(e.target.value)} />
              <div className="flex gap-2">
                <Button type="submit" size="sm" disabled={m.editQuestion.isPending}>
                  {tc("save")}
                </Button>
                <Button type="button" size="sm" variant="outline" onClick={() => setEditing(false)}>
                  {tc("cancel")}
                </Button>
              </div>
            </form>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-1.5">
                <h3 className="text-sm font-semibold leading-snug">{q.title}</h3>
                {q.accepted_answer && (
                  <Badge className="gap-1 border-transparent bg-success-soft text-success">
                    <CheckCircle2 aria-hidden /> {t("accepted")}
                  </Badge>
                )}
                {q.is_hidden && (
                  <Badge className="gap-1 border-transparent bg-warning-soft text-warning">
                    <EyeOff aria-hidden /> {t("hidden_notice")}
                  </Badge>
                )}
              </div>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {q.author.full_name} · {relative(q.created_at)}
              </p>
              {q.body && <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed">{q.body}</p>}
            </>
          )}

          {!editing && (
            <div className="mt-2 flex flex-wrap items-center gap-1">
              <VoteButton
                count={q.upvotes}
                active={q.has_upvoted}
                disabled={m.upvoteQuestion.isPending}
                onClick={() => m.upvoteQuestion.mutate(q.id, { onError })}
              />
              <span className="px-1 text-xs text-muted-foreground tabular-nums">
                {t("answer_count", { count: q.answer_count })}
              </span>
              <Button variant="ghost" size="sm" className="h-8 px-2 text-xs" onClick={() => setReplying((v) => !v)}>
                {t("reply")}
              </Button>
              {q.is_mine && (
                <Button variant="ghost" size="icon" className="size-8" aria-label={tc("edit")} onClick={() => setEditing(true)}>
                  <Pencil className="size-3.5" aria-hidden />
                </Button>
              )}
              {canModerate && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-8 px-2 text-xs"
                  onClick={() => m.hideQuestion.mutate({ id: q.id, hidden: !q.is_hidden }, { onError })}
                >
                  {q.is_hidden ? tc("unhide") : tc("hide")}
                </Button>
              )}
              {(q.is_mine || canModerate) && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-8 text-muted-foreground hover:text-destructive"
                  aria-label={tc("delete")}
                  onClick={onDelete}
                >
                  <Trash2 className="size-3.5" aria-hidden />
                </Button>
              )}
            </div>
          )}
        </div>
      </div>

      {q.answers.length > 0 && (
        <ul className="ms-4 mt-3 space-y-2 border-s ps-4 sm:ms-11">
          {q.answers.map((a) => (
            <AnswerRow key={a.id} a={a} q={q} m={m} canModerate={canModerate} />
          ))}
        </ul>
      )}

      {replying && (
        <form onSubmit={postReply} className="mt-3 space-y-2 sm:ms-11">
          <Textarea
            rows={3}
            value={reply}
            autoFocus
            aria-label={t("answer_placeholder")}
            placeholder={t("answer_placeholder")}
            onChange={(e) => setReply(e.target.value)}
          />
          <div className="flex gap-2">
            <Button type="submit" size="sm" disabled={m.answer.isPending || !reply.trim()}>
              {t("post_answer")}
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={() => setReplying(false)}>
              {tc("cancel")}
            </Button>
          </div>
        </form>
      )}
    </li>
  );
}

function AnswerRow({
  a, q, m, canModerate,
}: { a: LessonAnswer; q: LessonQuestion; m: Mutations; canModerate: boolean }) {
  const t = useTranslations("engagement.qa");
  const tc = useTranslations("engagement.common");
  const relative = useRelativeTime();
  const confirm = useConfirm();
  const onError = useActionError();
  const [editing, setEditing] = useState(false);
  const [body, setBody] = useState(a.body);

  async function onDelete() {
    const ok = await confirm({
      title: t("delete_answer_title"),
      description: t("delete_body"),
      confirmLabel: tc("delete"),
      destructive: true,
    });
    if (ok) m.deleteAnswer.mutate(a.id, { onError });
  }

  return (
    <li className={cn("rounded-lg p-2", a.is_accepted && "bg-success-soft/60", a.is_hidden && "opacity-70")}>
      <div className="flex items-start gap-2.5">
        <PersonAvatar user={a.author} className="size-7 text-[10px]" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-sm font-medium">{a.author.full_name}</span>
            {a.author_is_staff && (
              <Badge variant="secondary" className="gap-1">
                <BadgeCheck aria-hidden /> {t("staff_badge")}
              </Badge>
            )}
            {a.is_accepted && (
              <Badge className="gap-1 border-transparent bg-success-soft text-success">
                <CheckCircle2 aria-hidden /> {t("accepted")}
              </Badge>
            )}
            {a.is_hidden && (
              <Badge className="gap-1 border-transparent bg-warning-soft text-warning">
                <EyeOff aria-hidden /> {t("hidden_notice")}
              </Badge>
            )}
            <span className="text-muted-foreground">{relative(a.created_at)}</span>
          </div>

          {editing ? (
            <form
              className="mt-1.5 space-y-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (!body.trim()) return;
                m.editAnswer.mutate({ id: a.id, body: body.trim() }, { onSuccess: () => setEditing(false), onError });
              }}
            >
              <Textarea rows={3} value={body} aria-label={t("answer_placeholder")} onChange={(e) => setBody(e.target.value)} />
              <div className="flex gap-2">
                <Button type="submit" size="sm" disabled={m.editAnswer.isPending}>
                  {tc("save")}
                </Button>
                <Button type="button" size="sm" variant="outline" onClick={() => setEditing(false)}>
                  {tc("cancel")}
                </Button>
              </div>
            </form>
          ) : (
            <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed">{a.body}</p>
          )}

          {!editing && (
            <div className="mt-1 flex flex-wrap items-center gap-1">
              <VoteButton
                count={a.upvotes}
                active={a.has_upvoted}
                disabled={m.upvoteAnswer.isPending}
                onClick={() => m.upvoteAnswer.mutate(a.id, { onError })}
              />
              {q.can_accept && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-8 px-2 text-xs"
                  disabled={m.accept.isPending}
                  onClick={() => m.accept.mutate({ questionId: q.id, answerId: a.is_accepted ? null : a.id }, { onError })}
                >
                  {a.is_accepted ? t("unaccept") : t("accept")}
                </Button>
              )}
              {a.is_mine && (
                <Button variant="ghost" size="icon" className="size-8" aria-label={tc("edit")} onClick={() => setEditing(true)}>
                  <Pencil className="size-3.5" aria-hidden />
                </Button>
              )}
              {canModerate && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-8 px-2 text-xs"
                  onClick={() => m.hideAnswer.mutate({ id: a.id, hidden: !a.is_hidden }, { onError })}
                >
                  {a.is_hidden ? tc("unhide") : tc("hide")}
                </Button>
              )}
              {(a.is_mine || canModerate) && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-8 text-muted-foreground hover:text-destructive"
                  aria-label={tc("delete")}
                  onClick={onDelete}
                >
                  <Trash2 className="size-3.5" aria-hidden />
                </Button>
              )}
            </div>
          )}
        </div>
      </div>
    </li>
  );
}
