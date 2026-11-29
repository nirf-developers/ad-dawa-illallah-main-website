"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { CourseOffering } from "@/lib/api/course-offerings";
import { ClassSession, WEEKDAY_LABELS } from "@/lib/api/scheduling";
import { useSchedulingStore } from "@/store/scheduling-store";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { Loader2, Calendar, Clock, MapPin, ArrowUpRight, ClipboardList } from "lucide-react";
import { format } from "date-fns";

interface OfferingScheduleTabProps {
    offering: CourseOffering;
}

const sessionStatusStyles: Record<string, string> = {
    scheduled: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
    completed: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400",
    cancelled: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
};

export function OfferingScheduleTab({ offering }: OfferingScheduleTabProps) {
    const router = useRouter();
    const { routines, sessions, isRoutineLoading, isSessionLoading, fetchRoutines, fetchSessions } = useSchedulingStore();
    const [loadedSlots, setLoadedSlots] = useState<any[]>([]);

    useEffect(() => {
        fetchRoutines();
        fetchSessions({ course_offering: offering.id });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [offering.id]);

    useEffect(() => {
        const routine = routines.find((r) => r.academic_term === offering.academic_term);
        if (routine?.slots) {
            setLoadedSlots(routine.slots.filter((s) => s.course_offering === offering.id));
        } else {
            setLoadedSlots([]);
        }
    }, [routines, offering.academic_term, offering.id]);

    const goToPlanner = () => {
        router.push(`/en/routine-planner?term=${offering.academic_term}&offering=${offering.id}`);
    };

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-primary/5 border border-primary/20 rounded-xl p-4">
                <div>
                    <h3 className="text-sm font-semibold flex items-center gap-2">
                        <ClipboardList className="h-4 w-4 text-primary" /> Weekly routine & session generation moved
                    </h3>
                    <p className="text-xs text-muted-foreground mt-1">
                        Create and edit this course's weekly routine slots, and generate class sessions, from the dedicated Class Routine page.
                    </p>
                </div>
                <Button onClick={goToPlanner} className="gap-2 shrink-0">
                    Open Class Routine <ArrowUpRight className="h-4 w-4" />
                </Button>
            </div>

            {/* Weekly slots (read-only summary) */}
            <div className="space-y-3">
                <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">This course's weekly slots</h3>
                {isRoutineLoading ? (
                    <div className="flex items-center justify-center py-8"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>
                ) : loadedSlots.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-10 text-center border border-dashed rounded-lg">
                        <p className="text-sm text-muted-foreground">No weekly routine slots yet for this course.</p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                        {loadedSlots.map((slot) => (
                            <Card key={slot.id}>
                                <CardContent className="p-4 space-y-1">
                                    <h4 className="font-semibold text-sm">{WEEKDAY_LABELS[slot.weekday]}</h4>
                                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                        <Clock className="h-3 w-3" />
                                        <span>{slot.start_time?.slice(0, 5)} – {slot.end_time?.slice(0, 5)}</span>
                                    </div>
                                    {slot.location && (
                                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                            <MapPin className="h-3 w-3" />
                                            <span>{slot.location}</span>
                                        </div>
                                    )}
                                </CardContent>
                            </Card>
                        ))}
                    </div>
                )}
            </div>

            {/* Sessions (read-only summary) */}
            <div className="space-y-3">
                <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Class sessions</h3>
                {isSessionLoading && sessions.length === 0 ? (
                    <div className="flex items-center justify-center py-8"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>
                ) : sessions.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-10 text-center border border-dashed rounded-lg">
                        <Calendar className="h-6 w-6 text-muted-foreground mb-2" />
                        <p className="text-sm text-muted-foreground">No sessions scheduled yet for this course.</p>
                    </div>
                ) : (
                    <div className="border rounded-lg overflow-hidden">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Date</TableHead>
                                    <TableHead>Time</TableHead>
                                    <TableHead>Topic</TableHead>
                                    <TableHead>Type</TableHead>
                                    <TableHead>Status</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {sessions.map((session: ClassSession) => (
                                    <TableRow key={session.id}>
                                        <TableCell className="font-medium text-sm">{format(new Date(session.session_date), "MMM d, yyyy")}</TableCell>
                                        <TableCell className="text-sm text-muted-foreground">{session.start_time?.slice(0, 5)} – {session.end_time?.slice(0, 5)}</TableCell>
                                        <TableCell className="text-sm max-w-[200px] truncate">{session.topic || "—"}</TableCell>
                                        <TableCell><Badge variant="outline" className="capitalize text-xs">{session.class_type}</Badge></TableCell>
                                        <TableCell><Badge className={`capitalize text-xs ${sessionStatusStyles[session.status] || ""}`}>{session.status}</Badge></TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </div>
                )}
            </div>
        </div>
    );
}
