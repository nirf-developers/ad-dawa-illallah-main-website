"use client";

import { useEffect, useState } from "react";
import { useAttendanceStore } from "@/store/attendance-store";
import { useSchedulingStore } from "@/store/scheduling-store";
import { format } from "date-fns";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Loader2, CalendarRange, UserCheck } from "lucide-react";

interface StudentAttendanceViewProps {
    offeringId: number;
    studentId?: number; // In student view, we might not have it yet, or use "me"
}

export function StudentAttendanceView({ offeringId }: StudentAttendanceViewProps) {
    const { sessions, fetchSessions, isSessionLoading } = useSchedulingStore();
    const { records, fetchAttendance, isLoading: isAttendanceLoading } = useAttendanceStore();

    useEffect(() => {
        if (offeringId) {
            fetchSessions({ course_offering: offeringId });
            // In a real app, we need an endpoint to fetch ALL attendance for a student across all sessions
            // For now, we'll assume we can use the records from store if they are fetched correctly
        }
    }, [offeringId]);

    // Calculate stats
    const totalSessions = sessions.filter(s => s.status === "completed").length;
    const presentCount = records.filter(r => r.status === "present").length;
    const rate = totalSessions > 0 ? (presentCount / totalSessions) * 100 : 0;

    if (isSessionLoading || isAttendanceLoading) {
        return (
            <div className="flex justify-center p-8">
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 bg-primary/5 rounded-xl border border-primary/10 flex items-center justify-between">
                    <div>
                        <p className="text-sm text-muted-foreground uppercase tracking-wider font-semibold">Attendance Rate</p>
                        <p className="text-3xl font-bold text-primary">{rate.toFixed(1)}%</p>
                    </div>
                    <div className="h-12 w-12 bg-primary/10 rounded-full flex items-center justify-center">
                        <UserCheck className="h-6 w-6 text-primary" />
                    </div>
                </div>
                <div className="p-4 bg-muted/30 rounded-xl border flex items-center justify-between">
                    <div>
                        <p className="text-sm text-muted-foreground uppercase tracking-wider font-semibold">Total Sessions</p>
                        <p className="text-3xl font-bold">{totalSessions}</p>
                    </div>
                    <div className="h-12 w-12 bg-muted rounded-full flex items-center justify-center">
                        <CalendarRange className="h-6 w-6 text-muted-foreground" />
                    </div>
                </div>
            </div>

            <div className="border rounded-lg bg-card mt-6">
                <Table>
                    <TableHeader>
                        <TableRow className="bg-muted/30">
                            <TableHead>Date</TableHead>
                            <TableHead>Session</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead className="hidden md:table-cell text-right">Remarks</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {sessions.length === 0 ? (
                            <TableRow>
                                <TableCell colSpan={4} className="text-center py-8 text-muted-foreground">
                                    No attendance records found.
                                </TableCell>
                            </TableRow>
                        ) : (
                            [...sessions].sort((a, b) => new Date(b.session_date).getTime() - new Date(a.session_date).getTime()).map((session) => {
                                const record = records.find(r => r.class_session === session.id);

                                return (
                                    <TableRow key={session.id}>
                                        <TableCell className="font-medium whitespace-nowrap">
                                            {session.session_date ? format(new Date(session.session_date), "EEE, MMM d, yyyy") : "-"}
                                        </TableCell>
                                        <TableCell>
                                            <div className="flex flex-col">
                                                <span className="text-sm font-medium">{session.topic || `Session ${session.id}`}</span>
                                                <span className="text-xs text-muted-foreground">{session.start_time?.slice(0, 5)} - {session.end_time?.slice(0, 5)}</span>
                                            </div>
                                        </TableCell>
                                        <TableCell>
                                            {record ? (
                                                <Badge variant={
                                                    record.status === "present" ? "secondary" :
                                                        record.status === "absent" ? "destructive" : "outline"
                                                } className="capitalize">
                                                    {record.status}
                                                </Badge>
                                            ) : (
                                                <span className="text-xs text-muted-foreground">Not Marked</span>
                                            )}
                                        </TableCell>
                                        <TableCell className="hidden md:table-cell text-right text-sm text-muted-foreground">
                                            {record?.remarks || "-"}
                                        </TableCell>
                                    </TableRow>
                                );
                            })
                        )}
                    </TableBody>
                </Table>
            </div>
        </div>
    );
}
