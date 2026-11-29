"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertCircle, ArrowLeft, CheckCircle2, Download, Loader2, Paperclip, RefreshCw, Undo2, Upload } from "lucide-react";
import { toast } from "sonner";

import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { StateView } from "@/components/app-shell/state-view";
import { createSubmission, getAssignment, listSubmissions } from "@/lib/api/assignments";
import { fileDownloadUrl, uploadAttachment } from "@/lib/api/uploads";
import { gradebookKeys, useResubmit } from "@/lib/queries/gradebook";
import { errorMessage, useFmt } from "@/components/gradebook/shared";

const MAX_FILE_SIZE = 10 * 1024 * 1024;

interface Props {
    assignmentId: number;
    /** Embedded use (course player): shows a back button instead of the page link. */
    onBack?: () => void;
}

export function StudentAssignmentDetail({ assignmentId, onBack }: Props) {
    const t = useTranslations("gradebook.assignment");
    const fmt = useFmt();
    const qc = useQueryClient();
    const assignmentQ = useQuery({
        queryKey: ["student", "assignments", "detail", assignmentId],
        queryFn: () => getAssignment(assignmentId),
    });
    const submissionQ = useQuery({
        queryKey: ["student", "assignments", "submission", assignmentId],
        queryFn: async () => (await listSubmissions({ assignment: assignmentId, page_size: 1 }))?.results?.[0] ?? null,
    });
    const resubmitM = useResubmit();

    const [answer, setAnswer] = useState("");
    const [file, setFile] = useState<File | null>(null);
    const [fileError, setFileError] = useState<string | null>(null);

    const refresh = () => {
        qc.invalidateQueries({ queryKey: ["student", "assignments"] });
        qc.invalidateQueries({ queryKey: gradebookKeys.me });
    };

    const submitM = useMutation({
        mutationFn: () => createSubmission({ assignment: assignmentId, text_answer: answer, attachment_file: file }),
        onSuccess: () => {
            toast.success(t("submitted_toast"));
            setAnswer("");
            setFile(null);
            refresh();
        },
        onError: (e) => toast.error(errorMessage(e, t("submit_error"))),
    });

    const doResubmit = async (sub: { id: number }) => {
        try {
            const payload: { id: number; text_answer?: string; attachment_file_id?: number } = { id: sub.id };
            if (answer) payload.text_answer = answer;
            if (file) payload.attachment_file_id = (await uploadAttachment(file, "assignment_submission", assignmentId)).id;
            await resubmitM.mutateAsync(payload);
            toast.success(t("resubmitted_toast"));
            setAnswer("");
            setFile(null);
            refresh();
        } catch (e) {
            toast.error(errorMessage(e, t("submit_error")));
        }
    };

    const back = onBack ? (
        <Button variant="ghost" size="sm" onClick={onBack} className="-ms-3 h-8 text-muted-foreground">
            <ArrowLeft className="size-4 rtl:rotate-180" aria-hidden /> {t("back")}
        </Button>
    ) : (
        <Link href="/assignments" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="size-4 rtl:rotate-180" aria-hidden /> {t("back")}
        </Link>
    );

    if (assignmentQ.isLoading || submissionQ.isLoading) {
        return (
            <div className="space-y-4" aria-busy="true">
                <Skeleton className="h-8 w-64" />
                <Skeleton className="h-40 rounded-xl" />
            </div>
        );
    }
    const a = assignmentQ.data;
    if (assignmentQ.isError || !a) {
        return (
            <div className="space-y-4">
                {back}
                <StateView
                    tone="danger"
                    icon={AlertCircle}
                    title={t("not_found_title")}
                    description={t("not_found_body")}
                    actions={
                        <Button variant="outline" onClick={() => assignmentQ.refetch()}>
                            <RefreshCw className="size-4" aria-hidden /> {t("retry")}
                        </Button>
                    }
                />
            </div>
        );
    }

    const sub = submissionQ.data ?? null;
    const dueDate = new Date(a.due_at);
    const overdue = dueDate.getTime() < Date.now();
    const revisionOpen = Boolean(sub?.revision?.open);
    const graded = sub?.marks_obtained !== null && sub?.marks_obtained !== undefined;
    const canSubmit = !sub && (!overdue || a.allow_late_submission);
    const penalty = a.late_penalty_percent ? Number(a.late_penalty_percent) : 0;

    const onFile = (e: React.ChangeEvent<HTMLInputElement>) => {
        const f = e.target.files?.[0] ?? null;
        setFileError(null);
        if (f && f.size > MAX_FILE_SIZE) {
            setFileError(t("file_too_large"));
            setFile(null);
            e.target.value = "";
            return;
        }
        setFile(f);
    };

    const form = (onSubmit: () => void, pending: boolean, label: string) => (
        <form
            className="space-y-4"
            onSubmit={(e) => {
                e.preventDefault();
                onSubmit();
            }}
        >
            <div className="space-y-1.5">
                <Label htmlFor="asg-answer">{t("answer")}</Label>
                <Textarea
                    id="asg-answer"
                    value={answer}
                    onChange={(e) => setAnswer(e.target.value)}
                    rows={7}
                    placeholder={t("answer_placeholder")}
                />
            </div>
            <div className="space-y-1.5">
                <Label htmlFor="asg-file">{t("attachment")}</Label>
                <Input id="asg-file" type="file" onChange={onFile} className="cursor-pointer" />
                {fileError ? <p className="text-xs text-destructive">{fileError}</p> : <p className="text-xs text-muted-foreground">{t("file_hint")}</p>}
            </div>
            <Button type="submit" disabled={pending || (!answer && !file)}>
                {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Upload className="size-4" aria-hidden />}
                {label}
            </Button>
        </form>
    );

    return (
        <div className="space-y-6">
            <div>
                {back}
                <div className="mt-2 flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                        <h1 className="text-2xl font-semibold tracking-tight">{a.title}</h1>
                        <p className="mt-1 text-sm text-muted-foreground">
                            {t("due", { date: fmt.dateTime(a.due_at) })} · {t("max_marks", { value: fmt.num(Number(a.max_marks), 2) })}
                        </p>
                    </div>
                    {overdue && !sub ? (
                        <span className="rounded-full bg-destructive-soft px-2.5 py-0.5 text-xs font-medium text-destructive">
                            {a.allow_late_submission ? t("overdue_late_ok") : t("overdue")}
                        </span>
                    ) : null}
                </div>
                {a.description ? <p className="mt-3 max-w-[70ch] whitespace-pre-wrap text-sm leading-relaxed">{a.description}</p> : null}
                {a.instruction_file ? (
                    <Button variant="outline" size="sm" className="mt-3" asChild>
                        <a href={fileDownloadUrl(a.instruction_file)} target="_blank" rel="noopener noreferrer">
                            <Paperclip className="size-4" aria-hidden /> {t("instructions")}
                        </a>
                    </Button>
                ) : null}
                {a.allow_late_submission && penalty ? (
                    <p className="mt-3 text-xs text-warning">{t("late_penalty", { value: fmt.num(penalty, 0) })}</p>
                ) : null}
            </div>

            {sub ? (
                <section className="space-y-4 rounded-xl border bg-card p-5" aria-labelledby="asg-status">
                    <div className="flex items-center gap-2">
                        {revisionOpen ? (
                            <Undo2 className="size-5 text-warning" aria-hidden />
                        ) : (
                            <CheckCircle2 className="size-5 text-success" aria-hidden />
                        )}
                        <h2 id="asg-status" className="font-semibold">
                            {revisionOpen ? t("returned_title") : graded ? t("graded_title") : t("submitted_title")}
                        </h2>
                    </div>
                    <p className="text-sm text-muted-foreground">
                        {t("submitted_on", { date: fmt.dateTime(sub.submitted_at) })}
                        {sub.is_late ? ` · ${t("was_late")}` : ""}
                    </p>
                    {graded && !revisionOpen ? (
                        <div>
                            <p className="text-3xl font-semibold tabular-nums">
                                {fmt.num(Number(sub.final_marks ?? sub.marks_obtained), 2)}
                                <span className="text-base font-normal text-muted-foreground"> / {fmt.num(Number(a.max_marks), 2)}</span>
                            </p>
                            {sub.final_marks && sub.final_marks !== sub.marks_obtained ? (
                                <p className="text-xs text-muted-foreground">
                                    {t("penalty_applied", { raw: fmt.num(Number(sub.marks_obtained), 2) })}
                                </p>
                            ) : null}
                        </div>
                    ) : !revisionOpen ? (
                        <p className="text-sm text-muted-foreground">{t("awaiting_grade")}</p>
                    ) : null}
                    {sub.feedback ? (
                        <div>
                            <p className="text-xs font-medium text-muted-foreground">{t("feedback")}</p>
                            <blockquote className="mt-1 border-s-2 border-primary/40 ps-3 text-sm">{sub.feedback}</blockquote>
                        </div>
                    ) : null}
                    {sub.text_answer ? (
                        <div>
                            <p className="text-xs font-medium text-muted-foreground">{t("your_answer")}</p>
                            <p className="mt-1 whitespace-pre-wrap text-sm">{sub.text_answer}</p>
                        </div>
                    ) : null}
                    {sub.attachment_details?.url ? (
                        <Button variant="outline" size="sm" asChild>
                            <a href={sub.attachment_details.url} target="_blank" rel="noopener noreferrer">
                                <Download className="size-4" aria-hidden /> {sub.attachment_details.original_filename}
                            </a>
                        </Button>
                    ) : null}
                </section>
            ) : null}

            {revisionOpen && sub ? (
                <section className="space-y-3 rounded-xl border border-warning/40 bg-warning-soft p-5" aria-labelledby="asg-rev">
                    <h2 id="asg-rev" className="font-semibold text-warning">{t("revise_title")}</h2>
                    {sub.revision?.note ? <p className="text-sm">{sub.revision.note}</p> : null}
                    <div className="rounded-lg bg-card p-4">{form(() => doResubmit(sub), resubmitM.isPending, t("resubmit"))}</div>
                </section>
            ) : null}

            {canSubmit ? (
                <section className="rounded-xl border bg-card p-5" aria-labelledby="asg-submit">
                    <h2 id="asg-submit" className="mb-4 font-semibold">{t("your_submission")}</h2>
                    {form(() => submitM.mutate(), submitM.isPending, t("submit"))}
                </section>
            ) : !sub ? (
                <StateView icon={AlertCircle} title={t("closed_title")} description={t("closed_body")} className="py-8 md:py-10" />
            ) : null}
        </div>
    );
}
