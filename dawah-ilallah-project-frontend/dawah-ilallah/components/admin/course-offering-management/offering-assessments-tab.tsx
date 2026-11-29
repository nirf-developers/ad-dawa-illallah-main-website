"use client";

import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { ChevronLeft, ClipboardList, FileText, Loader2, Pencil, Plus, Save, Trash2 } from "lucide-react";

import type { CourseOffering } from "@/lib/api/course-offerings";
import type { Assessment } from "@/lib/api/assessments";
import { listEnrollments, type Enrollment, type StudentInfo } from "@/lib/api/enrollments";
import { useAssessmentStore } from "@/store/assessment-store";
import { StateView } from "@/components/app-shell/state-view";
import { useConfirm } from "@/components/providers/confirm-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { apiErrorMessage, useAcademicFormat } from "@/components/academics-admin/utils";
import { cn } from "@/lib/utils";

type View = "list" | "form" | "results";
type AType = "ct" | "oral" | "midterm" | "final";
const TYPES: AType[] = ["ct", "oral", "midterm", "final"];
const TYPE_TONE: Record<AType, string> = {
  ct: "bg-info-soft text-info",
  oral: "bg-warning-soft text-warning",
  midterm: "bg-secondary text-secondary-foreground",
  final: "bg-success-soft text-success",
};

function studentName(e: Enrollment): string {
  if (typeof e.student === "object" && e.student !== null) return (e.student as StudentInfo).full_name || (e.student as StudentInfo).username;
  return e.student_details?.full_name || `#${e.student}`;
}

const EMPTY_FORM = { title: "", description: "", type: "ct" as AType, assessment_date: "", max_marks: "100", weight_percent: "0" };

export function OfferingAssessmentsTab({ offering }: { offering: CourseOffering }) {
  const t = useTranslations("academicsAdmin.assessments");
  const tc = useTranslations("academicsAdmin.common");
  const f = useAcademicFormat();
  const confirm = useConfirm();
  const {
    assessments, assessmentResults, isLoading,
    fetchAssessments, addAssessment, editAssessment, removeAssessment, fetchAssessmentResults, saveBulkResults,
  } = useAssessmentStore();

  const [view, setView] = useState<View>("list");
  const [selected, setSelected] = useState<Assessment | null>(null);
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [edits, setEdits] = useState<Record<number, Partial<{ marks: string; remarks: string }>>>({});

  useEffect(() => {
    fetchAssessments(offering.id);
    listEnrollments({ course_offering: offering.id, page_size: 200 })
      .then((d) => setEnrollments(d?.results ?? []))
      .catch(() => setEnrollments([]));
  }, [offering.id, fetchAssessments]);

  // Marks from the server, overlaid with what the user has typed since opening the sheet.
  const resultsMap = useMemo(() => {
    const map: Record<number, { marks: string; remarks: string }> = {};
    if (!selected) return map;
    for (const e of enrollments) {
      const r = assessmentResults.find((x) => x.enrollment === e.id && x.assessment === selected.id);
      map[e.id] = { marks: r?.marks_obtained || "", remarks: r?.remarks || "", ...edits[e.id] };
    }
    return map;
  }, [assessmentResults, selected, enrollments, edits]);

  const openForm = (a: Assessment | null) => {
    setSelected(a);
    setFormData(
      a
        ? { title: a.title, description: a.description || "", type: a.type, assessment_date: a.assessment_date, max_marks: a.max_marks, weight_percent: a.weight_percent }
        : EMPTY_FORM
    );
    setView("form");
  };

  const saveAssessment = async () => {
    try {
      const payload = { course_offering: offering.id, ...formData };
      if (selected) await editAssessment(selected.id, payload);
      else await addAssessment(payload);
      toast.success(selected ? t("toast_updated") : t("toast_created"));
      setView("list");
    } catch (e) {
      toast.error(apiErrorMessage(e, t("error_save")));
    }
  };

  const deleteAssessment = async (a: Assessment) => {
    const ok = await confirm({ title: t("delete_title", { name: a.title }), description: t("delete_body"), destructive: true });
    if (!ok) return;
    try {
      await removeAssessment(a.id);
      toast.success(t("toast_deleted"));
    } catch (e) {
      toast.error(apiErrorMessage(e, t("error_delete")));
    }
  };

  const openResults = async (a: Assessment) => {
    setSelected(a);
    setEdits({});
    setView("results");
    await fetchAssessmentResults(a.id);
  };

  const saveResults = async () => {
    if (!selected) return;
    const payloads = Object.entries(resultsMap)
      .filter(([, v]) => v.marks !== "")
      .map(([enrollmentId, v]) => ({
        assessment: selected.id,
        enrollment: Number(enrollmentId),
        marks_obtained: v.marks,
        remarks: v.remarks || undefined,
      }));
    try {
      await saveBulkResults(payloads);
      toast.success(t("toast_results_saved", { count: payloads.length }));
    } catch (e) {
      toast.error(apiErrorMessage(e, t("error_results")));
    }
  };

  const setResult = (id: number, patch: Partial<{ marks: string; remarks: string }>) =>
    setEdits((prev) => ({ ...prev, [id]: { ...prev[id], ...patch } }));

  if (view === "form") {
    const set = (k: keyof typeof EMPTY_FORM) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setFormData({ ...formData, [k]: e.target.value });
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={() => setView("list")}>
            <ChevronLeft aria-hidden /> {tc("back")}
          </Button>
          <h2 className="text-lg font-semibold">{selected ? t("edit_title") : t("create_title")}</h2>
        </div>
        <Card>
          <CardContent className="space-y-4 pt-6">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="as-title">{t("field_title")} *</Label>
                <Input id="as-title" value={formData.title} onChange={set("title")} placeholder={t("field_title_placeholder")} required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="as-type">{t("field_type")} *</Label>
                <Select value={formData.type} onValueChange={(v) => setFormData({ ...formData, type: v as AType })}>
                  <SelectTrigger id="as-type"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {TYPES.map((x) => (
                      <SelectItem key={x} value={x}>{t(`type_${x}`)}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="as-date">{t("field_date")} *</Label>
                <Input id="as-date" type="date" value={formData.assessment_date} onChange={set("assessment_date")} required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="as-max">{t("field_max")} *</Label>
                <Input id="as-max" type="number" min={0} value={formData.max_marks} onChange={set("max_marks")} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="as-weight">{t("field_weight")}</Label>
                <Input id="as-weight" type="number" min={0} max={100} value={formData.weight_percent} onChange={set("weight_percent")} />
              </div>
              <div className="space-y-2 md:col-span-2">
                <Label htmlFor="as-desc">{t("field_description")}</Label>
                <Textarea id="as-desc" value={formData.description} onChange={set("description")} rows={3} />
              </div>
            </div>
            <div className="flex gap-2 pt-2">
              <Button variant="outline" onClick={() => setView("list")}>{tc("cancel")}</Button>
              <Button onClick={saveAssessment} disabled={isLoading || !formData.title || !formData.assessment_date}>
                {isLoading ? <Loader2 className="animate-spin" aria-hidden /> : <Save aria-hidden />}
                {selected ? tc("save_changes") : t("create_submit")}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (view === "results" && selected) {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="sm" onClick={() => setView("list")}>
              <ChevronLeft aria-hidden /> {tc("back")}
            </Button>
            <div>
              <h2 className="text-lg font-semibold">{t("results_title", { name: selected.title })}</h2>
              <p className="text-sm text-muted-foreground">{t("meta", { max: selected.max_marks, weight: selected.weight_percent })}</p>
            </div>
          </div>
          <Button onClick={saveResults} disabled={isLoading || enrollments.length === 0}>
            {isLoading ? <Loader2 className="animate-spin" aria-hidden /> : <Save aria-hidden />} {t("save_results")}
          </Button>
        </div>
        {enrollments.length === 0 ? (
          <StateView icon={ClipboardList} title={t("no_students")} />
        ) : (
          <div className="overflow-x-auto rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("col_student")}</TableHead>
                  <TableHead className="w-32">{t("col_marks")}</TableHead>
                  <TableHead>{t("col_remarks")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {enrollments.map((e) => {
                  const name = studentName(e);
                  const marks = resultsMap[e.id]?.marks ?? "";
                  const over = marks !== "" && Number(marks) > Number(selected.max_marks);
                  return (
                    <TableRow key={e.id}>
                      <TableCell className="font-medium">{name}</TableCell>
                      <TableCell>
                        <Input
                          type="number"
                          min={0}
                          max={Number(selected.max_marks)}
                          className={cn("tabular h-8 w-24", over && "border-destructive")}
                          aria-label={t("marks_for", { name })}
                          aria-invalid={over || undefined}
                          value={marks}
                          onChange={(ev) => setResult(e.id, { marks: ev.target.value })}
                        />
                      </TableCell>
                      <TableCell>
                        <Input
                          className="h-8"
                          aria-label={t("remarks_for", { name })}
                          placeholder={t("remarks_placeholder")}
                          value={resultsMap[e.id]?.remarks ?? ""}
                          onChange={(ev) => setResult(e.id, { remarks: ev.target.value })}
                        />
                      </TableCell>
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

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">{t("title")}</h2>
        <Button onClick={() => openForm(null)}>
          <Plus aria-hidden /> {t("add")}
        </Button>
      </div>
      {isLoading && assessments.length === 0 ? (
        <Skeleton className="h-40 w-full rounded-lg" role="status" aria-label={tc("loading")} />
      ) : assessments.length === 0 ? (
        <StateView icon={ClipboardList} title={t("empty_title")} description={t("empty_body")} />
      ) : (
        <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {assessments.map((a) => (
            <li key={a.id}>
              <Card>
                <CardContent className="flex items-start justify-between gap-3 p-4">
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex items-center gap-2">
                      <h3 className="truncate text-sm font-semibold">{a.title}</h3>
                      <Badge className={cn("border-0", TYPE_TONE[a.type as AType])}>{t(`type_${a.type}`)}</Badge>
                    </div>
                    {a.description && <p className="line-clamp-2 text-xs text-muted-foreground">{a.description}</p>}
                    <p className="tabular text-xs text-muted-foreground">
                      {f.date(a.assessment_date)} · {t("meta", { max: a.max_marks, weight: a.weight_percent })}
                    </p>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <Button variant="ghost" size="icon" className="size-8" onClick={() => openResults(a)} aria-label={t("enter_results_for", { name: a.title })} title={t("enter_results")}>
                      <FileText aria-hidden />
                    </Button>
                    <Button variant="ghost" size="icon" className="size-8" onClick={() => openForm(a)} aria-label={`${tc("edit")} ${a.title}`} title={tc("edit")}>
                      <Pencil aria-hidden />
                    </Button>
                    <Button variant="ghost" size="icon" className="size-8 text-muted-foreground hover:text-destructive" onClick={() => deleteAssessment(a)} aria-label={`${tc("delete")} ${a.title}`} title={tc("delete")}>
                      <Trash2 aria-hidden />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
