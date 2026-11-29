"use client";

import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Calculator, CheckCircle2, Circle, Loader2, Send, Trophy } from "lucide-react";

import type { CourseOffering } from "@/lib/api/course-offerings";
import { listEnrollments, type Enrollment, type StudentInfo } from "@/lib/api/enrollments";
import { useAssessmentStore } from "@/store/assessment-store";
import { StateView } from "@/components/app-shell/state-view";
import { useConfirm } from "@/components/providers/confirm-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { apiErrorMessage, useAcademicFormat } from "@/components/academics-admin/utils";
import { cn } from "@/lib/utils";

function studentName(e: Enrollment): string {
  if (typeof e.student === "object" && e.student !== null) return (e.student as StudentInfo).full_name || (e.student as StudentInfo).username;
  return e.student_details?.full_name || `#${e.student}`;
}

const RESULT_TONE: Record<string, string> = {
  pass: "bg-success-soft text-success",
  fail: "bg-destructive-soft text-destructive",
  incomplete: "bg-warning-soft text-warning",
};

export function OfferingResultsTab({ offering }: { offering: CourseOffering }) {
  const t = useTranslations("academicsAdmin.results");
  const tc = useTranslations("academicsAdmin.common");
  const f = useAcademicFormat();
  const confirm = useConfirm();
  const { courseResults, isLoading, fetchCourseResults, calculateResults, publishResults } = useAssessmentStore();
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [busy, setBusy] = useState<"calc" | "publish" | null>(null);

  useEffect(() => {
    fetchCourseResults({ course_offering: offering.id });
    listEnrollments({ course_offering: offering.id, page_size: 200 })
      .then((d) => setEnrollments(d?.results ?? []))
      .catch(() => setEnrollments([]));
  }, [offering.id, fetchCourseResults]);

  const byId = useMemo(() => new Map(enrollments.map((e) => [e.id, e])), [enrollments]);
  const passed = courseResults.filter((r) => r.result_status === "pass").length;
  const failed = courseResults.filter((r) => r.result_status === "fail").length;
  const published = courseResults.filter((r) => r.published_at).length;

  const calculate = async () => {
    setBusy("calc");
    try {
      await calculateResults(offering.id);
      toast.success(t("toast_calculated"));
    } catch (e) {
      toast.error(apiErrorMessage(e, t("error_calculate")));
    } finally {
      setBusy(null);
    }
  };

  const publish = async () => {
    const ok = await confirm({ title: t("publish_title"), description: t("publish_body", { count: courseResults.length }) });
    if (!ok) return;
    setBusy("publish");
    try {
      await publishResults(offering.id);
      toast.success(t("toast_published"));
    } catch (e) {
      toast.error(apiErrorMessage(e, t("error_publish")));
    } finally {
      setBusy(null);
    }
  };

  const tiles = [
    { label: t("tile_total"), value: courseResults.length, tone: "" },
    { label: t("tile_passed"), value: passed, tone: "text-success" },
    { label: t("tile_failed"), value: failed, tone: "text-destructive" },
    { label: t("tile_published"), value: published, tone: "" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-lg font-semibold">{t("title")}</h2>
          <p className="text-sm text-muted-foreground">{t("description")}</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={calculate} disabled={busy !== null}>
            {busy === "calc" ? <Loader2 className="animate-spin" aria-hidden /> : <Calculator aria-hidden />} {t("calculate")}
          </Button>
          <Button onClick={publish} disabled={busy !== null || courseResults.length === 0}>
            {busy === "publish" ? <Loader2 className="animate-spin" aria-hidden /> : <Send aria-hidden />} {t("publish")}
          </Button>
        </div>
      </div>

      {courseResults.length > 0 && (
        <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {tiles.map((x) => (
            <div key={x.label} className="rounded-lg border bg-card p-4">
              <dt className="text-xs text-muted-foreground">{x.label}</dt>
              <dd className={cn("tabular mt-1 text-2xl font-semibold", x.tone)}>{f.number(x.value)}</dd>
            </div>
          ))}
        </dl>
      )}

      {isLoading && courseResults.length === 0 ? (
        <Skeleton className="h-48 w-full rounded-lg" role="status" aria-label={tc("loading")} />
      ) : courseResults.length === 0 ? (
        <StateView icon={Trophy} title={t("empty_title")} description={t("empty_body")} />
      ) : (
        <div className="overflow-x-auto rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("col_student")}</TableHead>
                <TableHead className="text-right">{t("col_total")}</TableHead>
                <TableHead>{t("col_grade")}</TableHead>
                <TableHead className="text-right">{t("col_gpa")}</TableHead>
                <TableHead>{t("col_status")}</TableHead>
                <TableHead>{t("col_published")}</TableHead>
                <TableHead className="hidden md:table-cell">{t("col_remarks")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {courseResults.map((r) => {
                const e = byId.get(r.enrollment);
                const status = RESULT_TONE[r.result_status] ? r.result_status : "incomplete";
                return (
                  <TableRow key={r.id}>
                    <TableCell className="font-medium">{e ? studentName(e) : t("enrollment_ref", { id: r.enrollment })}</TableCell>
                    <TableCell className="tabular text-right font-semibold">{r.total_marks}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className="font-bold">{r.grade}</Badge>
                    </TableCell>
                    <TableCell className="tabular text-right">{r.grade_point}</TableCell>
                    <TableCell>
                      <Badge className={cn("border-0", RESULT_TONE[status])}>{t(`status_${status}`)}</Badge>
                    </TableCell>
                    <TableCell className="text-xs">
                      {r.published_at ? (
                        <span className="flex items-center gap-1 text-success">
                          <CheckCircle2 className="size-3.5" aria-hidden /> {f.date(r.published_at)}
                        </span>
                      ) : (
                        <span className="flex items-center gap-1 text-muted-foreground">
                          <Circle className="size-3.5" aria-hidden /> {t("not_published")}
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="hidden max-w-[200px] truncate text-xs text-muted-foreground md:table-cell">{r.remarks || "—"}</TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
