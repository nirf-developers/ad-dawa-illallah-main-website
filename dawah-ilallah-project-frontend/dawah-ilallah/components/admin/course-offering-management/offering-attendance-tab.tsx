"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { CourseOffering } from "@/lib/api/course-offerings";
import { ClassSession } from "@/lib/api/scheduling";
import { Enrollment, StudentInfo } from "@/lib/api/enrollments";
import { AttendanceRecord, AttendanceStatus, listAttendance, createAttendance, updateAttendance } from "@/lib/api/attendance";
import { listClassSessions } from "@/lib/api/scheduling";
import { listEnrollments } from "@/lib/api/enrollments";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
    Loader2,
    Save,
    CheckCircle2,
    X,
    Search,
    Filter,
    UserCheck,
    UserX,
    Clock,
    Shield,
    RotateCcw,
} from "lucide-react";
import { format } from "date-fns";

interface OfferingAttendanceTabProps {
    offering: CourseOffering;
}

// Status config
const statusOptions: { value: AttendanceStatus; label: string; short: string; icon: React.ReactNode; color: string; bg: string }[] = [
    { value: "present", label: "Present", short: "P", icon: <UserCheck className="h-3 w-3" />, color: "text-emerald-700 dark:text-emerald-400", bg: "bg-emerald-100 dark:bg-emerald-900/40 hover:bg-emerald-200 dark:hover:bg-emerald-900/60" },
    { value: "absent", label: "Absent", short: "A", icon: <UserX className="h-3 w-3" />, color: "text-red-700 dark:text-red-400", bg: "bg-red-100 dark:bg-red-900/40 hover:bg-red-200 dark:hover:bg-red-900/60" },
    { value: "late", label: "Late", short: "L", icon: <Clock className="h-3 w-3" />, color: "text-amber-700 dark:text-amber-400", bg: "bg-amber-100 dark:bg-amber-900/40 hover:bg-amber-200 dark:hover:bg-amber-900/60" },
    { value: "excused", label: "Excused", short: "E", icon: <Shield className="h-3 w-3" />, color: "text-blue-700 dark:text-blue-400", bg: "bg-blue-100 dark:bg-blue-900/40 hover:bg-blue-200 dark:hover:bg-blue-900/60" },
];

const statusMap = Object.fromEntries(statusOptions.map(s => [s.value, s]));

function getStudentInfo(enrollment: Enrollment): StudentInfo | null {
    if (typeof enrollment.student === "object" && enrollment.student !== null) {
        return enrollment.student as StudentInfo;
    }
    if (enrollment.student_details) {
        return {
            id: enrollment.student_details.id,
            username: enrollment.student_details.username,
            full_name: enrollment.student_details.full_name || "",
            email: enrollment.student_details.email || "",
            profile_photo: (enrollment.student_details as any).profile_photo,
        };
    }
    return null;
}

function getStudentIdNum(enrollment: Enrollment): number {
    if (typeof enrollment.student === "object") return (enrollment.student as StudentInfo).id;
    return enrollment.student as number;
}

// A cell key for the grid: "studentId-sessionId"
type CellKey = string;
function cellKey(studentId: number, sessionId: number): CellKey {
    return `${studentId}-${sessionId}`;
}

export function OfferingAttendanceTab({ offering }: OfferingAttendanceTabProps) {
    const [sessions, setSessions] = useState<ClassSession[]>([]);
    const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [success, setSuccess] = useState<string | null>(null);
    const [searchQuery, setSearchQuery] = useState("");

    // Master attendance map: cellKey -> { record?, status }
    const [attendanceGrid, setAttendanceGrid] = useState<Record<CellKey, { record: AttendanceRecord | null; status: AttendanceStatus | null }>>({});
    // Track dirty (changed) cells
    const [dirtyCells, setDirtyCells] = useState<Set<CellKey>>(new Set());

    useEffect(() => {
        loadData();
    }, [offering.id]);

    const loadData = async () => {
        setIsLoading(true);
        setError(null);
        try {
            // Fetch sessions and enrollments in parallel
            const [sessionsRes, enrollmentsRes] = await Promise.all([
                listClassSessions({ course_offering: offering.id, page_size: 1000, ordering: "session_date,start_time" }),
                listEnrollments({ course_offering: offering.id, page_size: 200 }),
            ]);
            const loadedSessions = sessionsRes?.results || [];
            const loadedEnrollments = enrollmentsRes?.results || [];
            setSessions(loadedSessions);
            setEnrollments(loadedEnrollments);

            // Now fetch all attendance for each session
            // We'll batch-fetch attendance for the offering 
            const allAttendance: AttendanceRecord[] = [];
            // Fetch attendance per session (we can optimize later)
            const attendancePromises = loadedSessions.map(session =>
                listAttendance({ class_session: session.id, page_size: 1000 })
            );
            const attendanceResults = await Promise.all(attendancePromises);
            attendanceResults.forEach(res => {
                if (res?.results) allAttendance.push(...res.results);
            });

            // Build grid
            const grid: Record<CellKey, { record: AttendanceRecord | null; status: AttendanceStatus | null }> = {};
            loadedEnrollments.forEach(enrollment => {
                const studentId = getStudentIdNum(enrollment);
                loadedSessions.forEach(session => {
                    const key = cellKey(studentId, session.id);
                    const existingRecord = allAttendance.find(
                        a => a.student === studentId && a.class_session === session.id
                    );
                    grid[key] = {
                        record: existingRecord || null,
                        status: existingRecord?.status || null,
                    };
                });
            });
            setAttendanceGrid(grid);
            setDirtyCells(new Set());
        } catch (e: any) {
            setError(e?.message || "Failed to load attendance data");
        } finally {
            setIsLoading(false);
        }
    };

    const handleCellClick = (studentId: number, sessionId: number) => {
        const key = cellKey(studentId, sessionId);
        const current = attendanceGrid[key];
        const currentStatus = current?.status;

        // Cycle: null -> present -> absent -> late -> excused -> null
        const cycle: (AttendanceStatus | null)[] = [null, "present", "absent", "late", "excused"];
        const currentIdx = cycle.indexOf(currentStatus);
        const nextStatus = cycle[(currentIdx + 1) % cycle.length];

        setAttendanceGrid(prev => ({
            ...prev,
            [key]: { ...prev[key], status: nextStatus },
        }));
        setDirtyCells(prev => {
            const next = new Set(prev);
            // Compare with original status
            const originalStatus = current?.record?.status || null;
            if (nextStatus === originalStatus) {
                next.delete(key);
            } else {
                next.add(key);
            }
            return next;
        });
    };

    const handleSetAllForSession = (sessionId: number, status: AttendanceStatus) => {
        const updates: Record<CellKey, { record: AttendanceRecord | null; status: AttendanceStatus | null }> = {};
        const newDirty = new Set(dirtyCells);
        enrollments.forEach(enrollment => {
            const studentId = getStudentIdNum(enrollment);
            const key = cellKey(studentId, sessionId);
            const original = attendanceGrid[key]?.record?.status || null;
            updates[key] = { ...attendanceGrid[key], status };
            if (status !== original) {
                newDirty.add(key);
            } else {
                newDirty.delete(key);
            }
        });
        setAttendanceGrid(prev => ({ ...prev, ...updates }));
        setDirtyCells(newDirty);
    };

    const handleSave = async () => {
        if (dirtyCells.size === 0) return;
        setIsSaving(true);
        setError(null);
        try {
            const promises = Array.from(dirtyCells).map(async (key) => {
                const cell = attendanceGrid[key];
                const [studentIdStr, sessionIdStr] = key.split("-");
                const studentId = Number(studentIdStr);
                const sessionId = Number(sessionIdStr);

                if (cell.status === null) {
                    // If status cleared and record existed, we could delete — but for simplicity let's skip
                    return;
                }

                if (cell.record && cell.record.id) {
                    // Update existing
                    return updateAttendance(cell.record.id, { status: cell.status });
                } else {
                    // Create new
                    return createAttendance({
                        class_session: sessionId,
                        student: studentId,
                        status: cell.status,
                    });
                }
            });

            await Promise.all(promises);
            setSuccess("Attendance saved successfully!");
            setDirtyCells(new Set());
            // Reload to sync IDs
            await loadData();
            setTimeout(() => setSuccess(null), 3000);
        } catch (e: any) {
            setError(e?.message || "Failed to save attendance");
        } finally {
            setIsSaving(false);
        }
    };

    // Filter students by search
    const filteredEnrollments = useMemo(() => {
        if (!searchQuery) return enrollments;
        const q = searchQuery.toLowerCase();
        return enrollments.filter(enrollment => {
            const student = getStudentInfo(enrollment);
            if (student) {
                return (
                    student.full_name?.toLowerCase().includes(q) ||
                    student.username?.toLowerCase().includes(q) ||
                    String(student.id).includes(q)
                );
            }
            return String(getStudentIdNum(enrollment)).includes(q);
        });
    }, [enrollments, searchQuery]);

    // Summary stats per student
    const getStudentStats = useCallback((studentId: number) => {
        let present = 0, absent = 0, late = 0, excused = 0, total = 0;
        sessions.forEach(session => {
            const key = cellKey(studentId, session.id);
            const status = attendanceGrid[key]?.status;
            if (status) {
                total++;
                if (status === "present") present++;
                else if (status === "absent") absent++;
                else if (status === "late") late++;
                else if (status === "excused") excused++;
            }
        });
        const percentage = total > 0 ? Math.round(((present + late) / total) * 100) : 0;
        return { present, absent, late, excused, total, percentage };
    }, [sessions, attendanceGrid]);

    if (isLoading) {
        return (
            <div className="flex items-center justify-center py-16">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                <span className="ml-2 text-muted-foreground">Loading attendance data...</span>
            </div>
        );
    }

    if (sessions.length === 0) {
        return (
            <div className="flex flex-col items-center justify-center py-16 text-center">
                <div className="rounded-full bg-muted p-4 mb-4"><UserCheck className="h-8 w-8 text-muted-foreground" /></div>
                <h3 className="text-lg font-semibold mb-1">No sessions available</h3>
                <p className="text-sm text-muted-foreground">Create class sessions in the Schedule tab first, then come here to mark attendance.</p>
            </div>
        );
    }

    if (enrollments.length === 0) {
        return (
            <div className="flex flex-col items-center justify-center py-16 text-center">
                <div className="rounded-full bg-muted p-4 mb-4"><UserCheck className="h-8 w-8 text-muted-foreground" /></div>
                <h3 className="text-lg font-semibold mb-1">No students enrolled</h3>
                <p className="text-sm text-muted-foreground">Enroll students in the Enrollments tab first.</p>
            </div>
        );
    }

    return (
        <div className="space-y-4">
            {error && (
                <div className="text-sm text-destructive bg-destructive/10 p-3 rounded-lg flex items-center justify-between">
                    <span>{error}</span>
                    <Button variant="ghost" size="icon" className="h-5 w-5" onClick={() => setError(null)}><X className="h-3 w-3" /></Button>
                </div>
            )}
            {success && (
                <div className="text-sm text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800 p-3 rounded-lg flex items-center gap-2 animate-in fade-in">
                    <CheckCircle2 className="h-4 w-4" />{success}
                </div>
            )}

            {/* Header */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                <div>
                    <h2 className="text-xl font-semibold">Attendance Spreadsheet</h2>
                    <p className="text-sm text-muted-foreground">Click cells to cycle through: P → A → L → E → clear</p>
                </div>
                <div className="flex items-center gap-2">
                    {dirtyCells.size > 0 && (
                        <Badge variant="secondary" className="gap-1 text-xs">
                            {dirtyCells.size} unsaved
                        </Badge>
                    )}
                    <Button variant="outline" size="sm" onClick={loadData} disabled={isSaving} className="gap-1.5">
                        <RotateCcw className="h-3.5 w-3.5" /> Refresh
                    </Button>
                    <Button size="sm" onClick={handleSave} disabled={isSaving || dirtyCells.size === 0} className="gap-1.5">
                        {isSaving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                        Save All
                    </Button>
                </div>
            </div>

            {/* Legend */}
            <div className="flex flex-wrap gap-3 text-xs">
                {statusOptions.map(s => (
                    <div key={s.value} className={`flex items-center gap-1.5 px-2 py-1 rounded-md border ${s.bg} ${s.color}`}>
                        {s.icon} {s.label} ({s.short})
                    </div>
                ))}
                <div className="flex items-center gap-1.5 px-2 py-1 rounded-md border bg-muted text-muted-foreground">
                    <span className="w-3 h-3 rounded border border-dashed border-muted-foreground/40" /> Not marked
                </div>
            </div>

            {/* Search */}
            <div className="relative max-w-sm">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                    placeholder="Search students..."
                    className="pl-9 h-9 text-sm"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                />
            </div>

            {/* Spreadsheet */}
            <div className="border rounded-lg overflow-auto max-h-[70vh]">
                <table className="w-full text-sm border-collapse">
                    <thead className="sticky top-0 z-20">
                        <tr className="bg-muted/80 backdrop-blur-sm">
                            <th className="sticky left-0 z-30 bg-muted border-b border-r px-3 py-2 text-left font-semibold min-w-[200px]">
                                Student
                            </th>
                            {sessions.map(session => (
                                <th
                                    key={session.id}
                                    className="border-b border-r px-1.5 py-1.5 text-center font-medium min-w-[72px] max-w-[80px]"
                                >
                                    <div className="text-[10px] leading-tight text-muted-foreground">
                                        {format(new Date(session.session_date), "MMM d")}
                                    </div>
                                    <div className="text-[9px] text-muted-foreground/70">
                                        {session.start_time?.slice(0, 5)}
                                    </div>
                                    {/* Mark All Present button */}
                                    <button
                                        onClick={() => handleSetAllForSession(session.id, "present")}
                                        className="mt-0.5 text-[8px] px-1 py-0.5 rounded bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-200 dark:hover:bg-emerald-900/60 transition-colors"
                                        title="Mark all present"
                                    >
                                        All P
                                    </button>
                                </th>
                            ))}
                            <th className="sticky right-0 z-30 bg-muted border-b border-l px-3 py-2 text-center font-semibold min-w-[70px]">
                                %
                            </th>
                        </tr>
                    </thead>
                    <tbody>
                        {filteredEnrollments.map((enrollment, idx) => {
                            const student = getStudentInfo(enrollment);
                            const studentId = getStudentIdNum(enrollment);
                            const stats = getStudentStats(studentId);

                            return (
                                <tr
                                    key={enrollment.id}
                                    className={`${idx % 2 === 0 ? "bg-background" : "bg-muted/20"} hover:bg-accent/30 transition-colors`}
                                >
                                    {/* Student name — sticky left */}
                                    <td className={`sticky left-0 z-10 border-b border-r px-3 py-2 ${idx % 2 === 0 ? "bg-background" : "bg-muted/20"}`}>
                                        <div className="flex flex-col">
                                            <span className="font-medium text-xs leading-tight truncate max-w-[180px]">
                                                {student?.full_name || `Student ${studentId}`}
                                            </span>
                                            <span className="text-[10px] text-muted-foreground font-mono">
                                                ID: {studentId}
                                            </span>
                                        </div>
                                    </td>

                                    {/* Attendance cells */}
                                    {sessions.map(session => {
                                        const key = cellKey(studentId, session.id);
                                        const cell = attendanceGrid[key];
                                        const currentStatus = cell?.status;
                                        const conf = currentStatus ? statusMap[currentStatus] : null;
                                        const isDirty = dirtyCells.has(key);

                                        return (
                                            <td
                                                key={session.id}
                                                className={`border-b border-r p-0 text-center cursor-pointer select-none transition-all duration-100 ${isDirty ? "ring-2 ring-primary/40 ring-inset" : ""}`}
                                                onClick={() => handleCellClick(studentId, session.id)}
                                                title={`${student?.full_name || studentId} — ${format(new Date(session.session_date), "MMM d")}: ${conf?.label || "Not marked"}`}
                                            >
                                                <div className={`flex items-center justify-center h-9 w-full text-xs font-bold ${conf ? `${conf.bg} ${conf.color}` : "hover:bg-muted/40"}`}>
                                                    {conf ? (
                                                        <span className="flex items-center gap-0.5">
                                                            {conf.icon}
                                                            <span className="text-[11px]">{conf.short}</span>
                                                        </span>
                                                    ) : (
                                                        <span className="w-3 h-3 rounded border border-dashed border-muted-foreground/30" />
                                                    )}
                                                </div>
                                            </td>
                                        );
                                    })}

                                    {/* Attendance percentage — sticky right */}
                                    <td className={`sticky right-0 z-10 border-b border-l px-2 py-2 text-center ${idx % 2 === 0 ? "bg-background" : "bg-muted/20"}`}>
                                        <div className="flex flex-col items-center">
                                            <span className={`text-xs font-bold ${stats.percentage >= 75 ? "text-emerald-600 dark:text-emerald-400" : stats.percentage >= 50 ? "text-amber-600 dark:text-amber-400" : "text-red-600 dark:text-red-400"}`}>
                                                {stats.total > 0 ? `${stats.percentage}%` : "—"}
                                            </span>
                                            <span className="text-[9px] text-muted-foreground">
                                                {stats.present + stats.late}/{stats.total}
                                            </span>
                                        </div>
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>

            {/* Summary row */}
            {sessions.length > 0 && enrollments.length > 0 && (
                <div className="flex flex-wrap gap-4 text-xs text-muted-foreground p-3 bg-muted/30 rounded-lg">
                    <span>{enrollments.length} students × {sessions.length} sessions</span>
                    <span>•</span>
                    <span>{dirtyCells.size} unsaved changes</span>
                </div>
            )}
        </div>
    );
}
