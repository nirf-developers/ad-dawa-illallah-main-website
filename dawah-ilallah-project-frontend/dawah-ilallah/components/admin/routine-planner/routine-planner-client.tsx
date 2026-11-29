"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Calendar, ClipboardEdit, Loader2, PanelLeftClose, PanelLeftOpen, Plus, Sparkles, Wand2 } from "lucide-react";

import { errorMessage } from "@/components/gradebook/shared";
import { useConfirm } from "@/components/providers/confirm-provider";
import { listAcademicTerms, type AcademicTerm } from "@/lib/api/academic-terms";
import { listCourseOfferings, type CourseOffering } from "@/lib/api/course-offerings";
import {
    createClassSession,
    deleteClassSession,
    listClassSessions,
    type ClassSession,
    type RoutineSlot,
} from "@/lib/api/scheduling";
import { filterInstructorOfferings } from "@/lib/course-offering-access";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/store/auth-store";
import { useSchedulingStore } from "@/store/scheduling-store";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CustomSessionDialog } from "./custom-session-dialog";
import { GenerateSessionsDialog } from "./generate-sessions-dialog";
import { SessionsTable } from "./sessions-table";
import { SlotFormDialog } from "./slot-form-dialog";
import { TermSelectorPanel } from "./term-selector-panel";
import { WeeklyGrid } from "./weekly-grid";

const bySessionTime = (a: ClassSession, b: ClassSession) =>
    (a.session_date + a.start_time).localeCompare(b.session_date + b.start_time);

export function RoutinePlannerClient() {
    const t = useTranslations("academicsAdmin.routinePlanner");
    const searchParams = useSearchParams();
    const confirm = useConfirm();

    const {
        routines,
        slots,
        isRoutineLoading,
        isSlotLoading,
        isGenerating,
        fetchRoutines,
        getRoutineForTerm,
        createRoutineForTerm,
        setRoutinePublished,
        fetchSlots,
        clearSlots,
        addSlot,
        editSlot,
        removeSlot,
        generateFromRoutine,
    } = useSchedulingStore();

    const currentUser = useAuthStore((s) => s.user);
    const [terms, setTerms] = useState<AcademicTerm[]>([]);
    const [isLoadingTerms, setIsLoadingTerms] = useState(true);
    const [selectedTermId, setSelectedTermId] = useState<number | null>(null);
    const [sidebarOpen, setSidebarOpen] = useState(true);
    const [initializedFromQuery, setInitializedFromQuery] = useState(false);

    const [offerings, setOfferings] = useState<CourseOffering[]>([]);
    const [isLoadingOfferings, setIsLoadingOfferings] = useState(false);
    const [sessions, setSessions] = useState<ClassSession[]>([]);
    const [isLoadingSessions, setIsLoadingSessions] = useState(false);
    const [sessionFilterOffering, setSessionFilterOffering] = useState<string>("all");

    const [slotDialogOpen, setSlotDialogOpen] = useState(false);
    const [editingSlot, setEditingSlot] = useState<RoutineSlot | null>(null);
    const [defaultWeekday, setDefaultWeekday] = useState<number | undefined>(undefined);
    const [generateDialogOpen, setGenerateDialogOpen] = useState(false);
    const [preselectedSlotId, setPreselectedSlotId] = useState<number | null>(null);
    const [customSessionDialogOpen, setCustomSessionDialogOpen] = useState(false);
    const [isSavingSession, setIsSavingSession] = useState(false);

    const routine = selectedTermId ? getRoutineForTerm(selectedTermId) : undefined;
    const selectedTerm = terms.find((term) => term.id === selectedTermId);

    const slotCounts = useMemo(() => {
        const map: Record<number, number> = {};
        routines.forEach((r) => {
            map[r.academic_term] = r.slots_count || 0;
        });
        return map;
    }, [routines]);

    // Initial load
    useEffect(() => {
        (async () => {
            setIsLoadingTerms(true);
            try {
                const [termsRes] = await Promise.all([
                    listAcademicTerms({ page_size: 200, ordering: "-start_date" }),
                    fetchRoutines(),
                ]);
                setTerms(termsRes?.results || []);
                if (useSchedulingStore.getState().routineError) toast.error(t("errors.load_routines"));
            } catch {
                toast.error(t("errors.load_terms"));
            } finally {
                setIsLoadingTerms(false);
            }
        })();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Preselect the term from ?term= once terms are loaded
    useEffect(() => {
        if (initializedFromQuery || terms.length === 0) return;
        const termParam = searchParams.get("term");
        if (termParam) {
            const id = Number(termParam);
            if (terms.some((term) => term.id === id)) setSelectedTermId(id);
        }
        setInitializedFromQuery(true);
    }, [terms, initializedFromQuery, searchParams]);

    const loadOfferingsAndSessions = useCallback(
        async (termId: number) => {
            setIsLoadingOfferings(true);
            setIsLoadingSessions(true);
            try {
                const offeringsRes = await listCourseOfferings({ term: termId, page_size: 200 });
                const loadedOfferings = filterInstructorOfferings(offeringsRes?.results || [], currentUser);
                setOfferings(loadedOfferings);
                const sessionResults = await Promise.all(
                    loadedOfferings.map((o) => listClassSessions({ course_offering: o.id, page_size: 500, ordering: "session_date,start_time" }))
                );
                setSessions(sessionResults.flatMap((res) => res?.results || []).sort(bySessionTime));
            } catch (e: unknown) {
                toast.error(errorMessage(e, t("errors.load_term_data")));
            } finally {
                setIsLoadingOfferings(false);
                setIsLoadingSessions(false);
            }
        },
        [currentUser, t]
    );

    useEffect(() => {
        if (!selectedTermId) return;
        const existingRoutine = getRoutineForTerm(selectedTermId);
        if (existingRoutine) fetchSlots(existingRoutine.id);
        else clearSlots();
        loadOfferingsAndSessions(selectedTermId);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [selectedTermId, routines]);

    const handleSelectTerm = (id: number) => {
        setSelectedTermId(id);
        setSessionFilterOffering("all");
        if (typeof window !== "undefined" && window.matchMedia("(max-width: 767px)").matches) setSidebarOpen(false);
    };

    const handleCreateRoutine = async () => {
        if (!selectedTermId || !selectedTerm) return;
        try {
            await createRoutineForTerm(selectedTermId, `${selectedTerm.name} Routine`);
            toast.success(t("toast.routine_created"));
        } catch (e: unknown) {
            toast.error(errorMessage(e, t("errors.create_routine")));
        }
    };

    const handleTogglePublish = async () => {
        if (!routine) return;
        try {
            await setRoutinePublished(routine.id, !routine.is_published);
            toast.success(routine.is_published ? t("toast.unpublished") : t("toast.published"));
        } catch (e: unknown) {
            toast.error(errorMessage(e, t("errors.update_routine")));
        }
    };

    const handleAddSlotClick = (weekday: number) => {
        setEditingSlot(null);
        setDefaultWeekday(weekday);
        setSlotDialogOpen(true);
    };

    const handleEditSlotClick = (slot: RoutineSlot) => {
        setEditingSlot(slot);
        setDefaultWeekday(undefined);
        setSlotDialogOpen(true);
    };

    // Errors propagate to the dialog, which shows them inline.
    const handleSlotSubmit = async (payload: Partial<RoutineSlot>) => {
        if (!routine) return;
        if (editingSlot) {
            await editSlot(editingSlot.id, payload);
            toast.success(t("toast.slot_updated"));
        } else {
            await addSlot({ ...payload, weekly_routine: routine.id });
            toast.success(t("toast.slot_added"));
        }
        setSlotDialogOpen(false);
    };

    const handleDeleteSlot = async (slot: RoutineSlot) => {
        const ok = await confirm({ title: t("delete_slot_title"), description: t("delete_slot_body"), confirmLabel: t("delete"), destructive: true });
        if (!ok) return;
        try {
            await removeSlot(slot.id);
            toast.success(t("toast.slot_deleted"));
        } catch (e: unknown) {
            toast.error(errorMessage(e, t("errors.delete_slot")));
        }
    };

    const openGenerate = (slotId: number | null) => {
        setPreselectedSlotId(slotId);
        setGenerateDialogOpen(true);
    };

    const handleGenerate = async (payload: Parameters<typeof generateFromRoutine>[1]) => {
        if (!routine) return undefined;
        const result = await generateFromRoutine(routine.id, payload);
        if (selectedTermId) await loadOfferingsAndSessions(selectedTermId);
        return result;
    };

    const handleCreateCustomSession = async (payload: Partial<ClassSession>) => {
        setIsSavingSession(true);
        try {
            const created = await createClassSession(payload);
            if (created) setSessions((prev) => [...prev, created].sort(bySessionTime));
            setCustomSessionDialogOpen(false);
            toast.success(t("toast.session_created"));
        } finally {
            setIsSavingSession(false);
        }
    };

    const handleDeleteSession = async (session: ClassSession) => {
        const ok = await confirm({ title: t("delete_session_title"), confirmLabel: t("delete"), destructive: true });
        if (!ok) return;
        try {
            await deleteClassSession(session.id);
            setSessions((prev) => prev.filter((s) => s.id !== session.id));
            toast.success(t("toast.session_deleted"));
        } catch (e: unknown) {
            toast.error(errorMessage(e, t("errors.delete_session")));
        }
    };

    const filteredSessions = useMemo(() => {
        if (sessionFilterOffering === "all") return sessions;
        return sessions.filter((s) => s.course_offering === Number(sessionFilterOffering));
    }, [sessions, sessionFilterOffering]);

    const offeringLabel = (offeringId: number) => {
        const o = offerings.find((of) => of.id === offeringId);
        return o ? `${o.course_name || t("unnamed")} · ${o.section_code}` : t("offering_fallback", { id: offeringId });
    };

    const renderContent = () => {
        if (!selectedTermId) {
            return (
                <div className="flex h-full flex-col items-center justify-center gap-4 p-8 text-center">
                    <div className="flex h-20 w-20 items-center justify-center rounded-2xl border border-primary/20 bg-primary/10">
                        <Calendar className="h-10 w-10 text-primary" aria-hidden />
                    </div>
                    <div>
                        <h2 className="mb-1 text-lg font-semibold">{t("select_title")}</h2>
                        <p className="max-w-xs text-sm text-muted-foreground">{t("select_body")}</p>
                    </div>
                    {!sidebarOpen && <Button variant="outline" onClick={() => setSidebarOpen(true)}>{t("show_terms")}</Button>}
                </div>
            );
        }
        if (isRoutineLoading || isLoadingOfferings) {
            return (
                <div className="flex flex-col items-center justify-center gap-3 py-20" role="status">
                    <Loader2 className="h-8 w-8 animate-spin text-primary" aria-hidden />
                    <p className="text-sm text-muted-foreground">{t("loading")}</p>
                </div>
            );
        }
        if (!routine) {
            return (
                <div className="flex flex-col items-center justify-center gap-4 py-20 text-center">
                    <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-muted">
                        <Wand2 className="h-8 w-8 text-muted-foreground" aria-hidden />
                    </div>
                    <div>
                        <h3 className="mb-1 font-semibold">{t("no_routine_title", { term: selectedTerm?.name ?? "" })}</h3>
                        <p className="max-w-sm text-sm text-muted-foreground">{t("no_routine_body")}</p>
                    </div>
                    <Button onClick={handleCreateRoutine} disabled={isRoutineLoading} className="gap-2">
                        {isRoutineLoading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Plus className="h-4 w-4" aria-hidden />}
                        {t("create_routine")}
                    </Button>
                </div>
            );
        }
        return (
            <>
                <section className="space-y-3" aria-labelledby="routine-grid-heading">
                    <div className="flex items-center justify-between">
                        <h2 id="routine-grid-heading" className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">{t("grid_heading")}</h2>
                        {isSlotLoading && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" aria-hidden />}
                    </div>
                    <WeeklyGrid
                        slots={slots}
                        onAddSlot={handleAddSlotClick}
                        onEditSlot={handleEditSlotClick}
                        onDeleteSlot={handleDeleteSlot}
                        onGenerateSlot={(slot) => openGenerate(slot.id)}
                    />
                </section>

                <section className="space-y-3" aria-labelledby="routine-sessions-heading">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <h2 id="routine-sessions-heading" className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">{t("sessions_heading")}</h2>
                        <Select value={sessionFilterOffering} onValueChange={setSessionFilterOffering}>
                            <SelectTrigger className="h-8 w-full text-xs sm:w-56" aria-label={t("filter_course")}><SelectValue /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">{t("all_courses")}</SelectItem>
                                {offerings.map((o) => (
                                    <SelectItem key={o.id} value={String(o.id)}>{o.course_name || t("unnamed")} · {o.section_code}</SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                    <SessionsTable sessions={filteredSessions} loading={isLoadingSessions} offeringLabel={offeringLabel} onDelete={handleDeleteSession} />
                </section>
            </>
        );
    };

    return (
        <div className="flex h-[calc(100dvh-4rem)] overflow-hidden bg-background">
            <aside
                aria-label={t("terms")}
                className={cn(
                    "flex shrink-0 flex-col border-r border-border/60 bg-card transition-[width] duration-300",
                    sidebarOpen ? "w-full md:w-64" : "w-0 overflow-hidden border-r-0"
                )}
            >
                <div className="flex shrink-0 items-center gap-2 border-b border-border/60 px-4 py-3">
                    <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10">
                        <Calendar className="h-3.5 w-3.5 text-primary" aria-hidden />
                    </div>
                    <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold">{t("terms")}</p>
                        <p className="text-[11px] tabular-nums text-muted-foreground">{t("available", { count: terms.length })}</p>
                    </div>
                    <Button variant="ghost" size="icon" className="h-7 w-7 md:hidden" onClick={() => setSidebarOpen(false)} aria-label={t("hide_terms")}>
                        <PanelLeftClose className="h-4 w-4" />
                    </Button>
                </div>
                <TermSelectorPanel terms={terms} selectedId={selectedTermId} onSelect={handleSelectTerm} isLoading={isLoadingTerms} slotCounts={slotCounts} />
            </aside>

            <div className={cn("min-w-0 flex-1 flex-col overflow-hidden", sidebarOpen ? "hidden md:flex" : "flex")}>
                <div className="flex shrink-0 flex-wrap items-center gap-3 border-b border-border/60 bg-card/80 px-4 py-2.5 backdrop-blur-sm">
                    <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7"
                        onClick={() => setSidebarOpen((v) => !v)}
                        aria-label={sidebarOpen ? t("hide_terms") : t("show_terms")}
                        aria-expanded={sidebarOpen}
                    >
                        {sidebarOpen ? <PanelLeftClose className="h-4 w-4" /> : <PanelLeftOpen className="h-4 w-4" />}
                    </Button>

                    <div className="flex min-w-0 items-center gap-2">
                        <ClipboardEdit className="h-4 w-4 shrink-0 text-primary" aria-hidden />
                        {selectedTerm ? (
                            <div className="flex min-w-0 flex-wrap items-center gap-2">
                                <span className="truncate text-sm font-semibold">{selectedTerm.name}</span>
                                {routine && (
                                    <Badge variant={routine.is_published ? "default" : "outline"} className="h-5 shrink-0 px-1.5 text-[11px]">
                                        {routine.is_published ? t("published") : t("draft")}
                                    </Badge>
                                )}
                            </div>
                        ) : (
                            <span className="text-sm font-semibold text-muted-foreground">{t("title")}</span>
                        )}
                    </div>

                    <div className="flex-1" />

                    {selectedTermId && routine && (
                        <div className="flex flex-wrap items-center gap-2">
                            <Button variant="outline" size="sm" className="h-7 gap-1.5 px-2.5 text-xs" onClick={handleTogglePublish}>
                                {routine.is_published ? t("unpublish") : t("publish")}
                            </Button>
                            <Button size="sm" className="h-7 gap-1.5 px-2.5 text-xs" onClick={() => openGenerate(null)}>
                                <Sparkles className="h-3 w-3" aria-hidden /> {t("generate")}
                            </Button>
                            <Button size="sm" variant="secondary" className="h-7 gap-1.5 px-2.5 text-xs" onClick={() => setCustomSessionDialogOpen(true)}>
                                <Plus className="h-3 w-3" aria-hidden /> {t("custom_session")}
                            </Button>
                        </div>
                    )}
                </div>

                <div className="flex-1 space-y-8 overflow-y-auto p-4 sm:p-6">{renderContent()}</div>
            </div>

            <SlotFormDialog
                open={slotDialogOpen}
                onOpenChange={setSlotDialogOpen}
                offerings={offerings}
                editingSlot={editingSlot}
                defaultWeekday={defaultWeekday}
                isSaving={isSlotLoading}
                onSubmit={handleSlotSubmit}
            />

            {routine && (
                <GenerateSessionsDialog
                    open={generateDialogOpen}
                    onOpenChange={setGenerateDialogOpen}
                    slots={slots}
                    offerings={offerings}
                    defaultStart={selectedTerm?.start_date}
                    defaultEnd={selectedTerm?.end_date}
                    preselectedSlotId={preselectedSlotId}
                    isGenerating={isGenerating}
                    onGenerate={handleGenerate}
                />
            )}

            <CustomSessionDialog
                open={customSessionDialogOpen}
                onOpenChange={setCustomSessionDialogOpen}
                offerings={offerings}
                isSaving={isSavingSession}
                onSubmit={handleCreateCustomSession}
            />
        </div>
    );
}
