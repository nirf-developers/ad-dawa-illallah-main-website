"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { BookOpen, ClipboardList, GraduationCap, Loader2, Megaphone, PanelLeftClose, PanelLeftOpen } from "lucide-react";

import { errorMessage } from "@/components/gradebook/shared";
import { useConfirm } from "@/components/providers/confirm-provider";
import { listCourseOfferings, type CourseOffering } from "@/lib/api/course-offerings";
import { listEnrollments, type Enrollment } from "@/lib/api/enrollments";
import type { Assessment } from "@/lib/api/assessments";
import { filterInstructorOfferings } from "@/lib/course-offering-access";
import { cn } from "@/lib/utils";
import { useAssessmentStore } from "@/store/assessment-store";
import { useAuthStore } from "@/store/auth-store";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AssessmentForm, type AssessmentFormValues } from "./assessment-form";
import { AssessmentList } from "./assessment-list";
import { AssessmentMarksView, type MarksPayload } from "./assessment-marks-view";
import { AssignmentsPanel } from "./assignments-panel";
import { CourseSelectorPanel } from "./course-selector-panel";
import { PublishResultsDialog } from "./publish-results-dialog";

type View = "list" | "form" | "results";
type PanelMode = "assessments" | "assignments";

/** Runs a store action; the legacy store swallows errors into `error`, so check it afterwards. */
async function runStoreAction(action: () => Promise<void>) {
    await action();
    const storeError = useAssessmentStore.getState().error;
    if (storeError) throw new Error(storeError);
}

export function AssessmentsPageClient() {
    const t = useTranslations("gradebook.staffAssessments");
    const confirm = useConfirm();
    const {
        assessments,
        assessmentResults,
        isLoading,
        fetchAssessments,
        addAssessment,
        editAssessment,
        removeAssessment,
        fetchAssessmentResults,
        saveBulkResults,
    } = useAssessmentStore();

    const currentUser = useAuthStore((s) => s.user);
    const [offerings, setOfferings] = useState<CourseOffering[]>([]);
    const [isLoadingOfferings, setIsLoadingOfferings] = useState(true);
    const [selectedOfferingId, setSelectedOfferingId] = useState<number | null>(null);
    const [sidebarOpen, setSidebarOpen] = useState(true);
    const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
    const [isLoadingEnrollments, setIsLoadingEnrollments] = useState(false);
    const [view, setView] = useState<View>("list");
    const [panelMode, setPanelMode] = useState<PanelMode>("assessments");
    const [publishDialogOpen, setPublishDialogOpen] = useState(false);
    const [selectedAssessment, setSelectedAssessment] = useState<Assessment | null>(null);

    useEffect(() => {
        let cancelled = false;
        (async () => {
            setIsLoadingOfferings(true);
            try {
                const res = await listCourseOfferings({ page_size: 200 });
                if (!cancelled) setOfferings(filterInstructorOfferings(res?.results || [], currentUser));
            } catch {
                if (!cancelled) toast.error(t("errors.load_offerings"));
            } finally {
                if (!cancelled) setIsLoadingOfferings(false);
            }
        })();
        return () => {
            cancelled = true;
        };
    }, [currentUser, t]);

    const loadOfferingData = useCallback(
        async (offeringId: number) => {
            setIsLoadingEnrollments(true);
            setView("list");
            setSelectedAssessment(null);
            try {
                const [, enrollmentsRes] = await Promise.all([
                    fetchAssessments(offeringId),
                    listEnrollments({ course_offering: offeringId, page_size: 200 }),
                ]);
                setEnrollments(enrollmentsRes?.results || []);
            } catch (e: unknown) {
                toast.error(errorMessage(e, t("errors.load_course")));
            } finally {
                setIsLoadingEnrollments(false);
            }
        },
        [fetchAssessments, t]
    );

    const handleSelectOffering = (id: number) => {
        setSelectedOfferingId(id);
        setPanelMode("assessments");
        if (typeof window !== "undefined" && window.matchMedia("(max-width: 767px)").matches) setSidebarOpen(false);
        loadOfferingData(id);
    };

    const selectedOffering = offerings.find((o) => o.id === selectedOfferingId);
    const offeringLabel = `${selectedOffering?.course_name || t("unnamed_course")} · ${selectedOffering?.section_code || ""}`;

    const handleSaveAssessment = async (values: AssessmentFormValues) => {
        if (!selectedOfferingId) return;
        const payload = { course_offering: selectedOfferingId, ...values };
        try {
            if (selectedAssessment) {
                await runStoreAction(() => editAssessment(selectedAssessment.id, payload));
                toast.success(t("toast.updated"));
            } else {
                await runStoreAction(() => addAssessment(payload));
                toast.success(t("toast.created"));
            }
            setView("list");
        } catch (e: unknown) {
            toast.error(errorMessage(e, t("errors.save")));
        }
    };

    const handleDeleteAssessment = async (assessment: Assessment) => {
        const ok = await confirm({
            title: t("delete_confirm_title"),
            description: t("delete_confirm_body", { title: assessment.title }),
            confirmLabel: t("delete"),
            destructive: true,
        });
        if (!ok) return;
        try {
            await runStoreAction(() => removeAssessment(assessment.id));
            toast.success(t("toast.deleted"));
        } catch (e: unknown) {
            toast.error(errorMessage(e, t("errors.delete")));
        }
    };

    const handleEnterMarks = async (assessment: Assessment) => {
        setSelectedAssessment(assessment);
        await fetchAssessmentResults(assessment.id);
        setView("results");
    };

    const handleSaveMarks = async (payloads: MarksPayload[]) => {
        try {
            await runStoreAction(() => saveBulkResults(payloads));
            toast.success(t("toast.marks_saved"));
        } catch (e: unknown) {
            toast.error(errorMessage(e, t("errors.save_marks")));
        }
    };

    const renderContent = () => {
        if (!selectedOfferingId) {
            return (
                <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
                    <div className="flex h-20 w-20 items-center justify-center rounded-2xl border border-primary/20 bg-primary/10">
                        <ClipboardList className="h-10 w-10 text-primary" aria-hidden />
                    </div>
                    <div>
                        <h2 className="mb-1 text-lg font-semibold">{t("select_title")}</h2>
                        <p className="max-w-xs text-sm text-muted-foreground">{t("select_body")}</p>
                    </div>
                    {!sidebarOpen && (
                        <Button variant="outline" onClick={() => setSidebarOpen(true)}>{t("show_courses")}</Button>
                    )}
                </div>
            );
        }

        if (isLoadingEnrollments) {
            return (
                <div className="flex flex-1 flex-col items-center justify-center gap-3" role="status">
                    <Loader2 className="h-8 w-8 animate-spin text-primary" aria-hidden />
                    <p className="text-sm text-muted-foreground">{t("loading")}</p>
                </div>
            );
        }

        if (panelMode === "assignments") {
            return (
                <div className="flex-1 overflow-y-auto p-4 sm:p-6">
                    <AssignmentsPanel offeringId={selectedOfferingId} />
                </div>
            );
        }

        if (view === "form") {
            return (
                <AssessmentForm
                    key={selectedAssessment?.id ?? "new"}
                    assessment={selectedAssessment}
                    saving={isLoading}
                    onCancel={() => setView("list")}
                    onSubmit={handleSaveAssessment}
                />
            );
        }

        if (view === "results" && selectedAssessment) {
            return (
                <AssessmentMarksView
                    key={selectedAssessment.id}
                    assessment={selectedAssessment}
                    enrollments={enrollments}
                    results={assessmentResults}
                    saving={isLoading}
                    onBack={() => setView("list")}
                    onSave={handleSaveMarks}
                />
            );
        }

        return (
            <AssessmentList
                assessments={assessments}
                loading={isLoading}
                subtitle={offeringLabel}
                onCreate={() => {
                    setSelectedAssessment(null);
                    setView("form");
                }}
                onEdit={(a) => {
                    setSelectedAssessment(a);
                    setView("form");
                }}
                onDelete={handleDeleteAssessment}
                onEnterMarks={handleEnterMarks}
            />
        );
    };

    const tabClass = (active: boolean) =>
        cn(
            "flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium transition-colors",
            active ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
        );

    return (
        <div className="flex h-[calc(100dvh-4rem)] overflow-hidden bg-background">
            <aside
                aria-label={t("offerings")}
                className={cn(
                    "flex shrink-0 flex-col border-r border-border/60 bg-card transition-[width] duration-300",
                    sidebarOpen ? "w-full md:w-64" : "w-0 overflow-hidden border-r-0"
                )}
            >
                <div className="flex shrink-0 items-center gap-2 border-b border-border/60 px-4 py-3">
                    <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10">
                        <BookOpen className="h-3.5 w-3.5 text-primary" aria-hidden />
                    </div>
                    <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold">{t("offerings")}</p>
                        <p className="text-[11px] tabular-nums text-muted-foreground">{t("available", { count: offerings.length })}</p>
                    </div>
                    <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 md:hidden"
                        onClick={() => setSidebarOpen(false)}
                        aria-label={t("hide_courses")}
                    >
                        <PanelLeftClose className="h-4 w-4" />
                    </Button>
                </div>
                <CourseSelectorPanel
                    offerings={offerings}
                    selectedId={selectedOfferingId}
                    onSelect={handleSelectOffering}
                    isLoading={isLoadingOfferings}
                />
            </aside>

            <div className={cn("min-w-0 flex-1 flex-col overflow-hidden", sidebarOpen ? "hidden md:flex" : "flex")}>
                <div className="flex shrink-0 flex-wrap items-center gap-3 border-b border-border/60 bg-card/80 px-4 py-2.5 backdrop-blur-sm">
                    <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7"
                        onClick={() => setSidebarOpen((v) => !v)}
                        aria-label={sidebarOpen ? t("hide_courses") : t("show_courses")}
                        aria-expanded={sidebarOpen}
                    >
                        {sidebarOpen ? <PanelLeftClose className="h-4 w-4" /> : <PanelLeftOpen className="h-4 w-4" />}
                    </Button>

                    <div className="flex min-w-0 items-center gap-2">
                        <ClipboardList className="h-4 w-4 shrink-0 text-primary" aria-hidden />
                        {selectedOffering ? (
                            <div className="flex min-w-0 flex-wrap items-center gap-2">
                                <span className="truncate text-sm font-semibold">{selectedOffering.course_name || t("unnamed_course")}</span>
                                <Badge variant="outline" className="h-5 shrink-0 px-1.5 text-[11px]">{selectedOffering.section_code}</Badge>
                                <Badge variant="outline" className="h-5 shrink-0 px-1.5 text-[11px]">{selectedOffering.academic_term_name}</Badge>
                            </div>
                        ) : (
                            <span className="text-sm font-semibold text-muted-foreground">{t("tab_assessments")}</span>
                        )}
                    </div>

                    <div className="flex-1" />

                    {selectedOfferingId && (
                        <div className="flex flex-wrap items-center gap-2">
                            <div className="flex shrink-0 items-center gap-0.5 rounded-md border border-border/60 bg-muted/50 p-0.5" role="group" aria-label={t("mode")}>
                                <button type="button" aria-pressed={panelMode === "assessments"} onClick={() => setPanelMode("assessments")} className={tabClass(panelMode === "assessments")}>
                                    <ClipboardList className="h-3.5 w-3.5" aria-hidden /> {t("tab_assessments")}
                                </button>
                                <button type="button" aria-pressed={panelMode === "assignments"} onClick={() => setPanelMode("assignments")} className={tabClass(panelMode === "assignments")}>
                                    <GraduationCap className="h-3.5 w-3.5" aria-hidden /> {t("tab_assignments")}
                                </button>
                            </div>
                            <Button variant="outline" size="sm" className="h-7 shrink-0 gap-1.5 px-2.5 text-xs" onClick={() => setPublishDialogOpen(true)}>
                                <Megaphone className="h-3.5 w-3.5" aria-hidden /> {t("publish.button")}
                            </Button>
                        </div>
                    )}
                </div>

                {renderContent()}
            </div>

            {selectedOfferingId && (
                <PublishResultsDialog
                    open={publishDialogOpen}
                    onOpenChange={setPublishDialogOpen}
                    offeringId={selectedOfferingId}
                    offeringLabel={offeringLabel}
                    enrollments={enrollments}
                />
            )}
        </div>
    );
}
