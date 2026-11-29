"use client";

import { useEffect, useState } from "react";
import { useConfirm } from "@/components/providers/confirm-provider";
import { useAssessmentStore } from "@/store/assessment-store";
import { useEnrollmentStore } from "@/store/enrollment-store";
import { CourseOffering } from "@/lib/api/course-offerings";
import { Button } from "@/components/ui/button";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { ChevronLeft, Calculator, Send, CheckCircle2, Loader2, Download } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";

interface CourseResultsManagerProps {
    offering: CourseOffering;
    onBack: () => void;
}

export function CourseResultsManager({ offering, onBack }: CourseResultsManagerProps) {
    const { courseResults, fetchCourseResults, calculateResults, publishResults, isLoading } = useAssessmentStore();
    const { enrollments, fetchEnrollments } = useEnrollmentStore();

    useEffect(() => {
        fetchEnrollments(offering.id);
        fetchCourseResults({ course_offering: offering.id });
    }, [offering.id]);

    const confirm = useConfirm();

    const handleCalculate = async () => {
        if ((await confirm({ title: "Recalculate all results for this offering?", description: "This will overwrite existing grades based on assessment weights." }))) {
            await calculateResults(offering.id);
        }
    };

    const handlePublish = async () => {
        if ((await confirm({ title: "Publish results?", description: "This will make them visible to students in their dashboard." }))) {
            await publishResults(offering.id);
        }
    };

    const activeEnrollments = enrollments.filter(e => e.status === "active");

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <Button variant="ghost" onClick={onBack} className="pl-0">
                    <ChevronLeft className="w-4 h-4 mr-1" /> Back to Assessments
                </Button>
                <div className="flex gap-2 w-full sm:w-auto">
                    <Button variant="outline" onClick={handleCalculate} disabled={isLoading || activeEnrollments.length === 0}>
                        <Calculator className="w-4 h-4 mr-2" /> Calculate All
                    </Button>
                    <Button onClick={handlePublish} disabled={isLoading || activeEnrollments.length === 0 || courseResults.length === 0}>
                        <Send className="w-4 h-4 mr-2" /> Publish Results
                    </Button>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Card>
                    <CardHeader className="pb-2">
                        <CardTitle className="text-sm font-medium">Calculation Status</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{courseResults.length} / {activeEnrollments.length}</div>
                        <p className="text-xs text-muted-foreground mt-1">Students graded</p>
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader className="pb-2">
                        <CardTitle className="text-sm font-medium">Average marks</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">
                            {courseResults.length > 0
                                ? (courseResults.reduce((acc, r) => acc + parseFloat(r.total_marks), 0) / courseResults.length).toFixed(1)
                                : "0.0"}
                        </div>
                        <p className="text-xs text-muted-foreground mt-1">Across graded students</p>
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader className="pb-2">
                        <CardTitle className="text-sm font-medium">Published</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <Badge variant={courseResults.some(r => r.published_at) ? "secondary" : "outline"}>
                            {courseResults.some(r => r.published_at) ? "Yes" : "No"}
                        </Badge>
                        <p className="text-xs text-muted-foreground mt-1">Visibility to students</p>
                    </CardContent>
                </Card>
            </div>

            <div className="border rounded-md bg-card">
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>Student</TableHead>
                            <TableHead>Total Marks</TableHead>
                            <TableHead>Grade</TableHead>
                            <TableHead>GP</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead className="text-right">Remarks</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {activeEnrollments.length === 0 ? (
                            <TableRow>
                                <TableCell colSpan={6} className="text-center py-8">
                                    No active enrollments found.
                                </TableCell>
                            </TableRow>
                        ) : courseResults.length === 0 ? (
                            <TableRow>
                                <TableCell colSpan={6} className="text-center py-8 text-muted-foreground italic">
                                    No results calculated yet. Click "Calculate All" to generate grades.
                                </TableCell>
                            </TableRow>
                        ) : (
                            activeEnrollments.map((enrollment) => {
                                const result = courseResults.find(r => r.enrollment === enrollment.id);
                                return (
                                    <TableRow key={enrollment.id}>
                                        <TableCell>
                                            <div className="font-medium">{enrollment.student_details?.full_name}</div>
                                            <div className="text-xs text-muted-foreground">{enrollment.student_details?.username}</div>
                                        </TableCell>
                                        <TableCell className="font-semibold">{result?.total_marks || "-"}</TableCell>
                                        <TableCell>
                                            <Badge variant="outline" className="font-mono text-base px-3">
                                                {result?.grade || "-"}
                                            </Badge>
                                        </TableCell>
                                        <TableCell>{result?.grade_point || "-"}</TableCell>
                                        <TableCell>
                                            {result && (
                                                <Badge className="capitalize" variant={result.result_status === "pass" ? "secondary" : "destructive"}>
                                                    {result.result_status}
                                                </Badge>
                                            )}
                                        </TableCell>
                                        <TableCell className="text-right text-xs max-w-[150px] truncate" title={result?.remarks}>
                                            {result?.remarks || "-"}
                                        </TableCell>
                                    </TableRow>
                                );
                            })
                        )}
                    </TableBody>
                </Table>
            </div>

            {isLoading && (
                <div className="flex justify-center">
                    <Loader2 className="h-8 w-8 animate-spin text-primary" />
                </div>
            )}
        </div>
    );
}
