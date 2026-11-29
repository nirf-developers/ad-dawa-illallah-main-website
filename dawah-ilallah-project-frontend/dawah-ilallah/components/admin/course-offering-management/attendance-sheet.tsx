"use client";

import { useEffect, useState } from "react";
import { format } from "date-fns";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { useAttendanceStore } from "@/store/attendance-store";
import { useEnrollmentStore } from "@/store/enrollment-store";
import { ClassSession } from "@/lib/api/scheduling";
import { AttendanceStatus } from "@/lib/api/attendance";
import { Check, X, Clock, AlertCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";

interface AttendanceSheetProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    session: ClassSession | null;
}

export function AttendanceSheet({ open, onOpenChange, session }: AttendanceSheetProps) {
    const {
        recordsByStudent,
        fetchAttendance,
        markAttendance,
        bulkMarkAttendance,
        isLoading: isAttendanceLoading
    } = useAttendanceStore();

    // We need enrollments to list all students, even those w/o attendance record yet
    const { enrollments, fetchEnrollments } = useEnrollmentStore();

    const [changes, setChanges] = useState<Record<number, AttendanceStatus>>({});
    const [remarks, setRemarks] = useState<Record<number, string>>({});

    useEffect(() => {
        if (open && session) {
            // Fetch enrollments for the offering to get student list
            fetchEnrollments(session.course_offering);
            // Fetch existing attendance
            fetchAttendance(session.id);
            setChanges({});
            setRemarks({});
        }
    }, [open, session, fetchEnrollments, fetchAttendance]);

    const handleStatusChange = (studentId: number, status: AttendanceStatus) => {
        setChanges(prev => ({ ...prev, [studentId]: status }));
    };

    const handleRemarkChange = (studentId: number, text: string) => {
        setRemarks(prev => ({ ...prev, [studentId]: text }));
    };

    const handleBulkMarkAll = (status: AttendanceStatus) => {
        const newChanges = { ...changes };
        activeStudents.forEach(enrollment => {
            const studentId = typeof enrollment.student === 'number' ? enrollment.student : enrollment.student.id;
            newChanges[studentId] = status;
        });
        setChanges(newChanges);
    };

    const handleSave = async () => {

        if (!session) return;

        const payloads = Object.keys(changes).map(studentIdStr => {
            const studentId = Number(studentIdStr);
            const status = changes[studentId];
            const remark = remarks[studentId];
            return {
                class_session: session.id,
                student: studentId,
                status,
                remarks: remark,
                check_in_time: new Date().toISOString() // Or specific time if allowed
            };
        });

        // Also include remarks only changes if necessary, but simpler to save all changed rows

        if (payloads.length > 0) {
            await bulkMarkAttendance(payloads);
            onOpenChange(false);
        } else {
            onOpenChange(false);
        }
    };

    const getStatusParams = (status: AttendanceStatus) => {
        switch (status) {
            case "present": return { label: "Present", color: "bg-green-100 text-green-800 border-green-200", icon: Check };
            case "absent": return { label: "Absent", color: "bg-red-100 text-red-800 border-red-200", icon: X };
            case "late": return { label: "Late", color: "bg-yellow-100 text-yellow-800 border-yellow-200", icon: Clock };
            case "excused": return { label: "Excused", color: "bg-blue-100 text-blue-800 border-blue-200", icon: AlertCircle };
            default: return { label: "Select", color: "bg-secondary", icon: null };
        }
    };

    // Filter only enrolled/active students
    const activeStudents = enrollments.filter(e => e.status === "active");

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-[900px] max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                    <div className="flex justify-between items-start">
                        <div>
                            <DialogTitle>Attendance Sheet</DialogTitle>
                            <DialogDescription>
                                {session && session.session_date ? format(new Date(session.session_date), "PPP") : "-"} - {session?.start_time.slice(0, 5)} to {session?.end_time.slice(0, 5)}
                            </DialogDescription>
                        </div>
                        <div className="flex gap-2">
                            <Button size="sm" variant="outline" className="text-green-600 border-green-200 hover:bg-green-50" onClick={() => handleBulkMarkAll("present")}>
                                Mark All Present
                            </Button>
                            <Button size="sm" variant="outline" className="text-red-600 border-red-200 hover:bg-red-50" onClick={() => handleBulkMarkAll("absent")}>
                                Mark All Absent
                            </Button>
                        </div>
                    </div>
                </DialogHeader>

                <div className="border rounded-md">
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Student</TableHead>
                                <TableHead>Status</TableHead>
                                <TableHead>Remarks</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {activeStudents.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={3} className="text-center py-4">No enrolled students found.</TableCell>
                                </TableRow>
                            ) : (
                                activeStudents.map((enrollment) => {
                                    const studentId = typeof enrollment.student === 'number' ? enrollment.student : enrollment.student.id;
                                    const record = recordsByStudent[studentId];
                                    const currentStatus = changes[studentId] || record?.status;
                                    const uiParams = getStatusParams(currentStatus);

                                    return (
                                        <TableRow key={studentId}>
                                            <TableCell>
                                                <div className="font-medium">{enrollment.student_details?.full_name}</div>
                                                <div className="text-xs text-muted-foreground">{enrollment.student_details?.username}</div>
                                            </TableCell>
                                            <TableCell>
                                                <div className="flex gap-1">
                                                    {(["present", "absent", "late", "excused"] as AttendanceStatus[]).map((s) => (
                                                        <Button
                                                            key={s}
                                                            size="sm"
                                                            variant={currentStatus === s ? "default" : "outline"}
                                                            className={`h-8 w-8 p-0 ${currentStatus === s ? '' : 'text-muted-foreground'}`}
                                                            onClick={() => handleStatusChange(studentId, s)}
                                                            title={s}
                                                        >
                                                            {s === "present" && <Check className="h-4 w-4" />}
                                                            {s === "absent" && <X className="h-4 w-4" />}
                                                            {s === "late" && <Clock className="h-4 w-4" />}
                                                            {s === "excused" && <AlertCircle className="h-4 w-4" />}
                                                        </Button>
                                                    ))}
                                                </div>
                                            </TableCell>
                                            <TableCell>
                                                <Input
                                                    className="h-8 w-full max-w-[200px]"
                                                    placeholder="Remarks..."
                                                    value={remarks[studentId] !== undefined ? remarks[studentId] : (record?.remarks || "")}
                                                    onChange={(e) => handleRemarkChange(studentId, e.target.value)}
                                                />
                                            </TableCell>
                                        </TableRow>
                                    );
                                })
                            )}
                        </TableBody>
                    </Table>
                </div>

                <DialogFooter>
                    <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
                    <Button onClick={handleSave} disabled={isAttendanceLoading || Object.keys(changes).length === 0}>
                        {isAttendanceLoading ? "Saving..." : "Save Attendance"}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
