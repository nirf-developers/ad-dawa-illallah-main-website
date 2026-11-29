"use client";

import { useEffect, useState } from "react";
import { useAssignmentStore } from "@/store/assignment-store";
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
import { Button } from "@/components/ui/button";
import { FileText, Loader2, Clock, CheckCircle2 } from "lucide-react";

interface StudentAssignmentListProps {
    offeringId: number;
    onSelectAssignment: (assignmentId: number) => void;
}

export function StudentAssignmentList({ offeringId, onSelectAssignment }: StudentAssignmentListProps) {
    const { assignments, submissions, fetchAssignments, fetchSubmissionsForAssignments, isLoading } = useAssignmentStore();

    useEffect(() => {
        if (offeringId) {
            fetchAssignments(offeringId);
        }
    }, [offeringId]);

    useEffect(() => {
        if (assignments.length > 0) {
            fetchSubmissionsForAssignments(assignments.map((a) => a.id));
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [assignments.map((a) => a.id).join(",")]);

    if (isLoading) {
        return (
            <div className="flex justify-center p-8">
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
        );
    }

    if (assignments.length === 0) {
        return (
            <div className="text-center py-12 bg-muted/20 rounded-lg border-2 border-dashed">
                <FileText className="h-10 w-10 mx-auto text-muted-foreground mb-3 opacity-20" />
                <p className="text-muted-foreground">No assignments posted for this course yet.</p>
            </div>
        );
    }

    return (
        <div className="border rounded-lg overflow-hidden bg-card">
            <Table>
                <TableHeader>
                    <TableRow className="bg-muted/50">
                        <TableHead>Assignment Title</TableHead>
                        <TableHead>Type</TableHead>
                        <TableHead>Due Date</TableHead>
                        <TableHead>Marks</TableHead>
                        <TableHead className="text-right">Action</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {assignments.map((assignment) => {
                        const isOverdue = new Date(assignment.due_at) < new Date();
                        const submission = submissions.find((s) => s.assignment === assignment.id);

                        return (
                            <TableRow key={assignment.id} className="hover:bg-muted/30 transition-colors">
                                <TableCell className="font-medium">
                                    <div className="flex flex-col">
                                        <span>{assignment.title}</span>
                                        <span className="text-xs text-muted-foreground line-clamp-1">{assignment.description}</span>
                                    </div>
                                </TableCell>
                                <TableCell>
                                    <Badge variant="outline" className="capitalize">{assignment.type}</Badge>
                                </TableCell>
                                <TableCell>
                                    <div className="flex items-center gap-1.5 text-sm">
                                        <Clock className={`h-3.5 w-3.5 ${isOverdue ? 'text-destructive' : 'text-muted-foreground'}`} />
                                        <span className={isOverdue ? 'text-destructive font-medium' : ''}>
                                            {format(new Date(assignment.due_at), "MMM d, h:mm a")}
                                        </span>
                                    </div>
                                </TableCell>
                                <TableCell className="font-semibold text-primary">{assignment.max_marks}</TableCell>
                                <TableCell className="text-right">
                                    <div className="flex items-center justify-end gap-2">
                                        {submission && (
                                            <Badge variant="secondary" className="gap-1 text-[10px]">
                                                <CheckCircle2 className="h-3 w-3 text-green-600" /> Submitted
                                            </Badge>
                                        )}
                                        <Button size="sm" variant={submission ? "outline" : "default"} onClick={() => onSelectAssignment(assignment.id)}>
                                            {submission ? "View Submission" : "View & Submit"}
                                        </Button>
                                    </div>
                                </TableCell>
                            </TableRow>
                        );
                    })}
                </TableBody>
            </Table>
        </div>
    );
}
