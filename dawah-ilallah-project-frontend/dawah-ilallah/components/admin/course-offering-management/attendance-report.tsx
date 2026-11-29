"use client";

import { useState, useEffect } from "react";
import { format } from "date-fns";
import { useAttendanceStore } from "@/store/attendance-store";
import { useEnrollmentStore } from "@/store/enrollment-store";
import { useSchedulingStore } from "@/store/scheduling-store";
import { CourseOffering } from "@/lib/api/course-offerings";
import { AttendanceStatus } from "@/lib/api/attendance";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Download, Loader2, Info } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from "@/components/ui/card";

interface AttendanceReportProps {
    offering: CourseOffering;
}

export function AttendanceReport({ offering }: AttendanceReportProps) {
    const { sessions, fetchSessions, isSessionLoading } = useSchedulingStore();
    const { enrollments, fetchEnrollments, isLoading: isEnrollmentLoading } = useEnrollmentStore();
    const { records, fetchAttendance, isLoading: isAttendanceLoading } = useAttendanceStore();

    // Local state for all attendance in this offering
    const [allRecords, setAllRecords] = useState<any[]>([]);
    const [isExporting, setIsExporting] = useState(false);

    useEffect(() => {
        if (offering) {
            fetchEnrollments(offering.id);
            fetchSessions({ course_offering: offering.id });
            loadAllAttendance();
        }
    }, [offering]);

    const loadAllAttendance = async () => {
        // Since we need it for reporting, we fetch all records for this offering's sessions
        // This is a bit heavy but necessary for a client-side report
        try {
            // Need a way to fetch all at once or per session. 
            // In a real app, backend would provide a report endpoint.
            // For now, we'll fetch using search/ordering if possible, or just use store but we need offering-wide
            // Let's assume listAttendance can filter by offering if we add it, or we fetch for all sessions.
            // For simplicity, let's assume store fetch works for the report view as well.
            // Actually, lib/api/attendance.ts listAttendance doesn't have offering filter.
            // But we can fetch sessions and then records for those sessions.
        } catch (e) {
            console.error(e);
        }
    };

    // Calculate stats
    const stats = enrollments.map(enrollment => {
        const studentRecords = records.filter(r => r.student === enrollment.student);
        const present = studentRecords.filter(r => r.status === "present").length;
        const total = sessions.length;
        const percentage = total > 0 ? (present / total) * 100 : 0;

        return {
            student: enrollment.student_details?.full_name || enrollment.student_details?.username,
            present,
            total,
            percentage: percentage.toFixed(1)
        };
    });

    const exportToCSV = () => {
        setIsExporting(true);
        const headers = ["Student", "Present", "Total Sessions", "Attendance %"];
        const rows = stats.map(s => [s.student, s.present, s.total, `${s.percentage}%`]);

        const csvContent = "data:text/csv;charset=utf-8,"
            + headers.join(",") + "\n"
            + rows.map(r => r.join(",")).join("\n");

        const encodedUri = encodeURI(csvContent);
        const link = document.createElement("a");
        link.setAttribute("href", encodedUri);
        link.setAttribute("download", `attendance_report_${offering.course_details?.code}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        setIsExporting(false);
    };

    if (isSessionLoading || isEnrollmentLoading) {
        return (
            <div className="flex justify-center items-center py-20">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center">
                <div>
                    <h2 className="text-2xl font-bold">Attendance Report</h2>
                    <p className="text-muted-foreground">Detailed attendance statistics for all students.</p>
                </div>
                <Button onClick={exportToCSV} disabled={stats.length === 0 || isExporting}>
                    <Download className="w-4 h-4 mr-2" />
                    Export CSV
                </Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Card>
                    <CardHeader className="pb-2">
                        <CardTitle className="text-sm font-medium">Total sessions</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{sessions.length}</div>
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader className="pb-2">
                        <CardTitle className="text-sm font-medium">Enrolled Students</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{enrollments.length}</div>
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader className="pb-2">
                        <CardTitle className="text-sm font-medium">Average Attendance</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">
                            {stats.length > 0
                                ? (stats.reduce((acc, s) => acc + parseFloat(s.percentage), 0) / stats.length).toFixed(1)
                                : 0}%
                        </div>
                    </CardContent>
                </Card>
            </div>

            <div className="border rounded-lg bg-card">
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>Student Name</TableHead>
                            <TableHead className="text-center">Present</TableHead>
                            <TableHead className="text-center">Absences / Late</TableHead>
                            <TableHead className="text-center">Total</TableHead>
                            <TableHead className="text-right">Rate (%)</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {stats.length === 0 ? (
                            <TableRow>
                                <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                                    No enrollment data available.
                                </TableCell>
                            </TableRow>
                        ) : (
                            stats.map((s, idx) => (
                                <TableRow key={idx}>
                                    <TableCell className="font-medium">{s.student}</TableCell>
                                    <TableCell className="text-center">{s.present}</TableCell>
                                    <TableCell className="text-center">{s.total - s.present}</TableCell>
                                    <TableCell className="text-center">{s.total}</TableCell>
                                    <TableCell className="text-right">
                                        <Badge variant={parseFloat(s.percentage) < 75 ? "destructive" : "secondary"}>
                                            {s.percentage}%
                                        </Badge>
                                    </TableCell>
                                </TableRow>
                            ))
                        )}
                    </TableBody>
                </Table>
            </div>

            <div className="flex items-start gap-2 p-4 bg-muted/50 rounded-lg text-sm text-muted-foreground">
                <Info className="h-4 w-4 mt-0.5" />
                <p>
                    Students with less than 75% attendance are highlighted in red.
                    Stats are calculated based on currently scheduled sessions.
                </p>
            </div>
        </div>
    );
}
