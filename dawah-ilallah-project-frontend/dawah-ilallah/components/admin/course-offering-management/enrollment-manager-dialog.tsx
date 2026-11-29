"use client";

import { useEffect, useState } from "react";
import { useConfirm } from "@/components/providers/confirm-provider";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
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
import { Plus, Trash2, Search, UserMinus } from "lucide-react";
import { useEnrollmentStore } from "@/store/enrollment-store";
import { useUserStore } from "@/store/user-store";
import { CourseOffering } from "@/lib/api/course-offerings";

interface EnrollmentManagerDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    offering: CourseOffering | null;
}

export function EnrollmentManagerDialog({ open, onOpenChange, offering }: EnrollmentManagerDialogProps) {
    const {
        enrollments,
        fetchEnrollments,
        enrollStudent,
        removeEnrollment,
        updateEnrollmentStatus,
        setCurrentOfferingId,
        isLoading,
        error: enrollmentError // Alias to avoid conflict if I add local error
    } = useEnrollmentStore();

    const { userOptions: students, fetchUserOptions, isUserOptionsLoading } = useUserStore();

    const [selectedStudentId, setSelectedStudentId] = useState<string>("");
    const [localError, setLocalError] = useState<string | null>(null);

    useEffect(() => {
        if (open && offering) {
            setCurrentOfferingId(offering.id);
            fetchEnrollments(offering.id);
            fetchUserOptions("Student"); // Fetch students for dropdown
        }
    }, [open, offering, setCurrentOfferingId, fetchEnrollments, fetchUserOptions]);

    const handleEnroll = async () => {
        if (!offering || !selectedStudentId) return;
        setLocalError(null);
        try {
            await enrollStudent(offering.id, Number(selectedStudentId));
            setSelectedStudentId(""); // Reset selection
        } catch (e: any) {
            setLocalError(e?.message || "Failed to enroll student");
        }
    };

    const handleStatusChange = (id: number, status: string) => {
        updateEnrollmentStatus(id, status);
    };

    const confirm = useConfirm();

    const handleDelete = async (id: number) => {
        if ((await confirm({ title: "Are you sure you want to remove this enrollment?", destructive: true }))) {
            removeEnrollment(id);
        }
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-[800px] max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>Manage Enrollments</DialogTitle>
                    <DialogDescription>
                        {offering?.course_details?.code} - {offering?.course_details?.title} ({offering?.section_code})
                    </DialogDescription>
                </DialogHeader>

                <div className="space-y-6">
                    {/* Enroll New Student Section */}
                    <div className="flex flex-col sm:flex-row gap-3 items-end border-b pb-4">
                        <div className="flex-1 space-y-2 w-full">
                            <Label>Enroll Student</Label>
                            <Select
                                value={selectedStudentId}
                                onValueChange={setSelectedStudentId}
                            >
                                <SelectTrigger>
                                    <SelectValue placeholder={isUserOptionsLoading ? "Loading..." : "Select student..."} />
                                </SelectTrigger>
                                <SelectContent>
                                    {students?.map((s) => (
                                        <SelectItem
                                            key={s.id}
                                            value={String(s.id)}
                                            disabled={enrollments?.some(e => e.student === s.id)} // Disable already enrolled
                                        >
                                            {s.full_name} ({s.username})
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                        <Button onClick={handleEnroll} disabled={!selectedStudentId || isLoading}>
                            <Plus className="w-4 h-4 mr-2" />
                            Enroll
                        </Button>
                    </div>

                    {(enrollmentError || localError) && (
                        <div className="text-sm text-destructive">{localError || enrollmentError}</div>
                    )}

                    {/* Enrollment List */}
                    <div className="border rounded-md">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Student</TableHead>
                                    <TableHead>Date</TableHead>
                                    <TableHead>Status</TableHead>
                                    <TableHead className="text-right">Actions</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {isLoading ? (
                                    <TableRow>
                                        <TableCell colSpan={4} className="text-center py-4">Loading...</TableCell>
                                    </TableRow>
                                ) : enrollments?.length === 0 ? (
                                    <TableRow>
                                        <TableCell colSpan={4} className="text-center py-4 text-muted-foreground">
                                            No enrollments yet.
                                        </TableCell>
                                    </TableRow>
                                ) : (
                                    enrollments?.map((enrollment) => (
                                        <TableRow key={enrollment.id}>
                                            <TableCell>
                                                <div className="font-medium">{enrollment.student_details?.full_name || `User ${enrollment.student}`}</div>
                                                <div className="text-xs text-muted-foreground">{enrollment.student_details?.username}</div>
                                            </TableCell>
                                            <TableCell>
                                                {enrollment.enrollment_date}
                                            </TableCell>
                                            <TableCell>
                                                <Select
                                                    value={enrollment.status}
                                                    onValueChange={(val) => handleStatusChange(enrollment.id, val)}
                                                >
                                                    <SelectTrigger className="h-8 w-[110px]">
                                                        <SelectValue />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        <SelectItem value="pending">Pending</SelectItem>
                                                        <SelectItem value="active">Active</SelectItem>
                                                        <SelectItem value="completed">Completed</SelectItem>
                                                        <SelectItem value="dropped">Dropped</SelectItem>
                                                        <SelectItem value="failed">Failed</SelectItem>
                                                    </SelectContent>
                                                </Select>
                                            </TableCell>
                                            <TableCell className="text-right">
                                                <Button
                                                    variant="ghost"
                                                    size="icon"
                                                    className="text-destructive hover:bg-destructive/10"
                                                    onClick={() => handleDelete(enrollment.id)}
                                                >
                                                    <Trash2 className="w-4 h-4" />
                                                </Button>
                                            </TableCell>
                                        </TableRow>
                                    ))
                                )}
                            </TableBody>
                        </Table>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
}
