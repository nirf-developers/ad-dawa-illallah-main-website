"use client";

import { useEffect, useState } from "react";
import { useConfirm } from "@/components/providers/confirm-provider";
import { format } from "date-fns";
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
import { Textarea } from "@/components/ui/textarea";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import {
    Card,
    CardContent,
    CardDescription,
    CardFooter,
    CardHeader,
    CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useAssessmentStore } from "@/store/assessment-store";
import { CourseOffering } from "@/lib/api/course-offerings";
import { Assessment, AssessmentType } from "@/lib/api/assessments";
import { Plus, Trash2, Edit, FileText, ChevronLeft, Save, BadgeCheck, Loader2, Calculator } from "lucide-react";
import { AssessmentResultsEntry } from "./assessment-results-entry";
import { CourseResultsManager } from "./course-results-manager";

interface AssessmentManagerDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    offering: CourseOffering | null;
}

export function AssessmentManagerDialog({ open, onOpenChange, offering }: AssessmentManagerDialogProps) {
    const {
        assessments,
        fetchAssessments,
        addAssessment,
        editAssessment,
        removeAssessment,
        isLoading,
        error
    } = useAssessmentStore();

    const [view, setView] = useState<"list" | "form" | "results" | "course-results">("list");
    const [selectedAssessment, setSelectedAssessment] = useState<Assessment | null>(null);

    // Form State
    const [formData, setFormData] = useState<Partial<Assessment>>({});

    useEffect(() => {
        if (open && offering) {
            fetchAssessments(offering.id);
            setView("list");
            setSelectedAssessment(null);
        }
    }, [open, offering, fetchAssessments]);

    const handleCreateClick = () => {
        setFormData({
            title: "",
            description: "",
            type: "midterm",
            max_marks: "100.00",
            weight_percent: "30.00",
            assessment_date: format(new Date(), "yyyy-MM-dd"),
            course_offering: offering?.id
        });
        setSelectedAssessment(null);
        setView("form");
    };

    const handleEditClick = (assessment: Assessment) => {
        setFormData({ ...assessment });
        setSelectedAssessment(assessment);
        setView("form");
    };

    const handleResultsClick = (assessment: Assessment) => {
        setSelectedAssessment(assessment);
        setView("results");
    };

    const handleCourseResultsClick = () => {
        setView("course-results");
    };

    const handleSave = async () => {
        try {
            if (selectedAssessment) {
                await editAssessment(selectedAssessment.id, formData);
            } else {
                await addAssessment(formData);
            }
            setView("list");
        } catch (e) {
            console.error(e);
        }
    };

    const confirm = useConfirm();

    const handleDelete = async (id: number) => {
        if ((await confirm({ title: "Delete this assessment?", description: "This will also delete all associated results.", destructive: true }))) {
            await removeAssessment(id);
        }
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-[950px] max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                    <div className="flex justify-between items-start mr-8">
                        <div>
                            <DialogTitle>
                                {view === "list" && "Assessments Management"}
                                {view === "form" && (selectedAssessment ? "Edit Assessment" : "Create Assessment")}
                                {view === "results" && `Results: ${selectedAssessment?.title}`}
                                {view === "course-results" && "Final Course Results"}
                            </DialogTitle>
                            <DialogDescription>
                                {offering?.course_details?.code} - {offering?.course_details?.title}
                            </DialogDescription>
                        </div>
                        {view === "list" && (
                            <Button variant="outline" size="sm" onClick={handleCourseResultsClick}>
                                <Calculator className="w-4 h-4 mr-2 text-primary" />
                                Final Grading
                            </Button>
                        )}
                    </div>
                </DialogHeader>

                {view === "list" && (
                    <div className="space-y-4">
                        <div className="flex justify-between items-center">
                            <h3 className="text-lg font-medium">Assessment List</h3>
                            <Button onClick={handleCreateClick}>
                                <Plus className="w-4 h-4 mr-2" /> Create Assessment
                            </Button>
                        </div>

                        <div className="border rounded-md">
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Title</TableHead>
                                        <TableHead>Type</TableHead>
                                        <TableHead>Date</TableHead>
                                        <TableHead>Max Marks</TableHead>
                                        <TableHead>Weight (%)</TableHead>
                                        <TableHead className="text-right">Actions</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {assessments?.length === 0 ? (
                                        <TableRow>
                                            <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                                                No assessments created yet.
                                            </TableCell>
                                        </TableRow>
                                    ) : (
                                        assessments?.map((assessment) => (
                                            <TableRow key={assessment.id}>
                                                <TableCell className="font-medium">{assessment.title}</TableCell>
                                                <TableCell className="capitalize">
                                                    <Badge variant="outline">{assessment.type}</Badge>
                                                </TableCell>
                                                <TableCell>
                                                    {assessment.assessment_date ? format(new Date(assessment.assessment_date), "PPP") : "-"}
                                                </TableCell>
                                                <TableCell>{assessment.max_marks}</TableCell>
                                                <TableCell>{assessment.weight_percent}%</TableCell>
                                                <TableCell className="text-right">
                                                    <Button
                                                        variant="ghost"
                                                        size="sm"
                                                        onClick={() => handleResultsClick(assessment)}
                                                        className="mr-1"
                                                    >
                                                        <BadgeCheck className="w-4 h-4 mr-1" /> Enter Results
                                                    </Button>
                                                    <Button
                                                        variant="ghost"
                                                        size="icon"
                                                        onClick={() => handleEditClick(assessment)}
                                                        className="h-8 w-8"
                                                    >
                                                        <Edit className="w-4 h-4" />
                                                    </Button>
                                                    <Button
                                                        variant="ghost"
                                                        size="icon"
                                                        className="text-destructive h-8 w-8"
                                                        onClick={() => handleDelete(assessment.id)}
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
                )}

                {view === "form" && (
                    <div className="space-y-4">
                        <Button variant="ghost" className="mb-2 pl-0" onClick={() => setView("list")}>
                            <ChevronLeft className="w-4 h-4 mr-1" /> Back to List
                        </Button>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="space-y-2 col-span-2">
                                <Label>Assessment Title</Label>
                                <Input
                                    placeholder="e.g., Midterm Exam, Quiz 1"
                                    value={formData.title || ""}
                                    onChange={e => setFormData({ ...formData, title: e.target.value })}
                                />
                            </div>

                            <div className="space-y-2 col-span-2">
                                <Label>Description</Label>
                                <Textarea
                                    placeholder="Brief details about the assessment..."
                                    value={formData.description || ""}
                                    onChange={e => setFormData({ ...formData, description: e.target.value })}
                                    className="min-h-[100px]"
                                />
                            </div>

                            <div className="space-y-2">
                                <Label>Type</Label>
                                <Select
                                    value={formData.type || "midterm"}
                                    onValueChange={(v: any) => setFormData({ ...formData, type: v })}
                                >
                                    <SelectTrigger>
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="ct">Class Test (CT)</SelectItem>
                                        <SelectItem value="oral">Oral / Viva</SelectItem>
                                        <SelectItem value="midterm">Midterm</SelectItem>
                                        <SelectItem value="final">Final Exam</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>

                            <div className="space-y-2">
                                <Label>Date</Label>
                                <Input
                                    type="date"
                                    value={formData.assessment_date || ""}
                                    onChange={e => setFormData({ ...formData, assessment_date: e.target.value })}
                                />
                            </div>

                            <div className="space-y-2">
                                <Label>Max Marks</Label>
                                <Input
                                    type="number"
                                    step="0.01"
                                    value={formData.max_marks || ""}
                                    onChange={e => setFormData({ ...formData, max_marks: e.target.value })}
                                />
                            </div>

                            <div className="space-y-2">
                                <Label>Weight Percentage (%)</Label>
                                <Input
                                    type="number"
                                    step="0.01"
                                    value={formData.weight_percent || ""}
                                    onChange={e => setFormData({ ...formData, weight_percent: e.target.value })}
                                />
                            </div>
                        </div>

                        <div className="flex justify-end pt-4">
                            <Button onClick={handleSave} disabled={isLoading} className="w-full sm:w-auto">
                                <Save className="w-4 h-4 mr-2" />
                                {selectedAssessment ? "Update Assessment" : "Create Assessment"}
                            </Button>
                        </div>
                    </div>
                )}

                {view === "results" && selectedAssessment && (
                    <AssessmentResultsEntry
                        assessment={selectedAssessment}
                        offeringId={offering?.id || 0}
                        onBack={() => setView("list")}
                    />
                )}

                {view === "course-results" && offering && (
                    <CourseResultsManager
                        offering={offering}
                        onBack={() => setView("list")}
                    />
                )}
            </DialogContent>
        </Dialog>
    );
}
