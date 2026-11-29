"use client";

import { useEffect, useState } from "react";
import { useAssessmentStore } from "@/store/assessment-store";
import { useEnrollmentStore } from "@/store/enrollment-store";
import { Assessment, AssessmentResult } from "@/lib/api/assessments";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { ChevronLeft, Save, Loader2, Info } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

interface AssessmentResultsEntryProps {
    assessment: Assessment;
    offeringId: number;
    onBack: () => void;
}

export function AssessmentResultsEntry({ assessment, offeringId, onBack }: AssessmentResultsEntryProps) {
    const {
        assessmentResults,
        fetchAssessmentResults,
        saveBulkResults,
        isLoading
    } = useAssessmentStore();
    const { enrollments, fetchEnrollments } = useEnrollmentStore();

    const [entries, setEntries] = useState<Record<number, { marks: string, remarks: string }>>({});

    useEffect(() => {
        const load = async () => {
            await fetchEnrollments(offeringId);
            await fetchAssessmentResults(assessment.id);
        };
        load();
    }, [assessment.id, offeringId]);

    // Initialize entries with existing results
    useEffect(() => {
        const newEntries: Record<number, { marks: string, remarks: string }> = {};
        enrollments.forEach(e => {
            const res = assessmentResults.find(r => r.enrollment === e.id);
            newEntries[e.id] = {
                marks: res?.marks_obtained || "",
                remarks: res?.remarks || ""
            };
        });
        setEntries(newEntries);
    }, [assessmentResults, enrollments]);

    const handleMarksChange = (enrollmentId: number, marks: string) => {
        setEntries(prev => ({
            ...prev,
            [enrollmentId]: { ...prev[enrollmentId], marks }
        }));
    };

    const handleRemarksChange = (enrollmentId: number, remarks: string) => {
        setEntries(prev => ({
            ...prev,
            [enrollmentId]: { ...prev[enrollmentId], remarks }
        }));
    };

    const handleSaveAll = async () => {
        const payloads: Partial<AssessmentResult>[] = Object.entries(entries)
            .filter(([_, data]) => data.marks !== "") // Only save rows with marks
            .map(([enrollmentId, data]) => ({
                assessment: assessment.id,
                enrollment: parseInt(enrollmentId),
                marks_obtained: data.marks,
                remarks: data.remarks
            }));

        if (payloads.length > 0) {
            await saveBulkResults(payloads);
            onBack();
        }
    };

    const activeEnrollments = enrollments.filter(e => e.status === "active");

    return (
        <div className="space-y-4">
            <div className="flex items-center justify-between">
                <Button variant="ghost" onClick={onBack} className="pl-0">
                    <ChevronLeft className="w-4 h-4 mr-1" /> Back to Assessments
                </Button>
                <div className="flex items-center gap-2">
                    <div className="text-sm px-3 py-1 bg-primary/10 rounded-full text-primary font-medium">
                        Max Marks: {assessment.max_marks}
                    </div>
                    <Button onClick={handleSaveAll} disabled={isLoading || activeEnrollments.length === 0}>
                        <Save className="w-4 h-4 mr-2" /> Save All Results
                    </Button>
                </div>
            </div>

            <Card className="border-none shadow-none bg-blue-50/50">
                <CardContent className="flex items-start gap-2 p-3 text-sm text-blue-700">
                    <Info className="h-4 w-4 mt-0.5" />
                    <div>
                        Enter marks for each student. Ensure marks do not exceed the max allowed ({assessment.max_marks}).
                        Rows with empty marks will not be saved.
                    </div>
                </CardContent>
            </Card>

            <div className="border rounded-md bg-card">
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>Student</TableHead>
                            <TableHead>Roll / ID</TableHead>
                            <TableHead className="w-[150px]">Marks Obtained</TableHead>
                            <TableHead>Remarks</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {activeEnrollments.length === 0 ? (
                            <TableRow>
                                <TableCell colSpan={4} className="text-center py-8">
                                    No active enrollments found for this course.
                                </TableCell>
                            </TableRow>
                        ) : (
                            activeEnrollments.map((enrollment) => (
                                <TableRow key={enrollment.id}>
                                    <TableCell className="py-2">
                                        <div className="font-medium">{enrollment.student_details?.full_name}</div>
                                        <div className="text-xs text-muted-foreground">{enrollment.student_details?.email}</div>
                                    </TableCell>
                                    <TableCell className="text-xs">{enrollment.student_details?.username}</TableCell>
                                    <TableCell>
                                        <Input
                                            type="number"
                                            step="0.01"
                                            max={assessment.max_marks}
                                            placeholder="0.00"
                                            value={entries[enrollment.id]?.marks || ""}
                                            onChange={e => handleMarksChange(enrollment.id, e.target.value)}
                                            className={parseFloat(entries[enrollment.id]?.marks || "0") > parseFloat(assessment.max_marks) ? "border-destructive focus-visible:ring-destructive" : ""}
                                        />
                                    </TableCell>
                                    <TableCell>
                                        <Input
                                            placeholder="Good progress..."
                                            value={entries[enrollment.id]?.remarks || ""}
                                            onChange={e => handleRemarksChange(enrollment.id, e.target.value)}
                                        />
                                    </TableCell>
                                </TableRow>
                            ))
                        )}
                    </TableBody>
                </Table>
            </div>

            {isLoading && (
                <div className="flex justify-center py-4">
                    <Loader2 className="h-6 w-6 animate-spin text-primary" />
                </div>
            )}
        </div>
    );
}
