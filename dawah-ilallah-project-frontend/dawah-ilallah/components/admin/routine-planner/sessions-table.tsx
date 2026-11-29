"use client";

import { useFormatter, useTranslations } from "next-intl";
import { Calendar, Trash2 } from "lucide-react";

import type { ClassSession } from "@/lib/api/scheduling";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";

const statusTone: Record<string, string> = {
    scheduled: "bg-info-soft text-info",
    completed: "bg-success-soft text-success",
    cancelled: "bg-destructive-soft text-destructive",
};

/** Parses "YYYY-MM-DD" as a local date (avoids the UTC off-by-one of `new Date(str)`). */
function parseLocalDate(value: string) {
    const [y, m, d] = value.split("-").map(Number);
    return new Date(y, (m || 1) - 1, d || 1);
}

export function SessionsTable({
    sessions,
    loading,
    offeringLabel,
    onDelete,
}: {
    sessions: ClassSession[];
    loading: boolean;
    offeringLabel: (offeringId: number) => string;
    onDelete: (session: ClassSession) => void;
}) {
    const t = useTranslations("academicsAdmin.routinePlanner");
    const format = useFormatter();

    if (loading) {
        return (
            <div className="space-y-2">
                {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}
            </div>
        );
    }

    if (sessions.length === 0) {
        return (
            <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-12 text-center">
                <Calendar className="mb-2 h-6 w-6 text-muted-foreground" aria-hidden />
                <p className="text-sm text-muted-foreground">{t("sessions_empty")}</p>
            </div>
        );
    }

    return (
        <div className="overflow-x-auto rounded-lg border">
            <Table>
                <TableHeader>
                    <TableRow>
                        <TableHead>{t("col_date")}</TableHead>
                        <TableHead>{t("col_time")}</TableHead>
                        <TableHead>{t("col_course")}</TableHead>
                        <TableHead>{t("col_topic")}</TableHead>
                        <TableHead>{t("col_type")}</TableHead>
                        <TableHead>{t("col_origin")}</TableHead>
                        <TableHead>{t("col_status")}</TableHead>
                        <TableHead className="w-12"><span className="sr-only">{t("col_actions")}</span></TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {sessions.map((session) => (
                        <TableRow key={session.id}>
                            <TableCell className="whitespace-nowrap text-sm font-medium tabular-nums">
                                {format.dateTime(parseLocalDate(session.session_date), { year: "numeric", month: "short", day: "numeric" })}
                            </TableCell>
                            <TableCell className="whitespace-nowrap text-sm tabular-nums text-muted-foreground">
                                {session.start_time?.slice(0, 5)}–{session.end_time?.slice(0, 5)}
                            </TableCell>
                            <TableCell className="max-w-[180px] truncate text-sm">{offeringLabel(session.course_offering)}</TableCell>
                            <TableCell className="max-w-[160px] truncate text-sm">{session.topic || "—"}</TableCell>
                            <TableCell>
                                <Badge variant="outline" className="text-xs">
                                    {t.has(`session_types.${session.class_type}`) ? t(`session_types.${session.class_type}`) : session.class_type}
                                </Badge>
                            </TableCell>
                            <TableCell>
                                <Badge variant="outline" className="text-[11px]">{session.routine_slot ? t("origin_auto") : t("origin_manual")}</Badge>
                            </TableCell>
                            <TableCell>
                                <Badge className={cn("text-xs", statusTone[session.status])}>
                                    {t.has(`session_status.${session.status}`) ? t(`session_status.${session.status}`) : session.status}
                                </Badge>
                            </TableCell>
                            <TableCell>
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-8 w-8 text-muted-foreground hover:text-destructive"
                                    onClick={() => onDelete(session)}
                                    title={t("delete_session")}
                                    aria-label={t("delete_session")}
                                >
                                    <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                            </TableCell>
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
        </div>
    );
}
