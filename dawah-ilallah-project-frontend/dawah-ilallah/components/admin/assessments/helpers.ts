import type { Enrollment, StudentInfo } from "@/lib/api/enrollments";

/** The student's display name, or null when the enrollment carries no name. */
export function getStudentName(enrollment: Enrollment): string | null {
    if (typeof enrollment.student === "object" && enrollment.student !== null) {
        return (enrollment.student as StudentInfo).full_name || null;
    }
    return enrollment.student_details?.full_name || null;
}

export function getStudentIdNum(enrollment: Enrollment): number {
    if (typeof enrollment.student === "object") return (enrollment.student as StudentInfo).id;
    return enrollment.student as number;
}

/** Semantic badge tone per assessment / assignment type. */
export const typeTone: Record<string, string> = {
    ct: "bg-warning-soft text-warning",
    oral: "bg-info-soft text-info",
    midterm: "bg-accent text-accent-foreground",
    final: "bg-success-soft text-success",
    homework: "bg-info-soft text-info",
    quiz: "bg-accent text-accent-foreground",
    project: "bg-success-soft text-success",
};

/** Tone for a score percentage (0–100). */
export function scoreTone(percent: number): { text: string; bar: string } {
    if (percent >= 75) return { text: "text-success", bar: "bg-success" };
    if (percent >= 40) return { text: "text-warning", bar: "bg-warning" };
    return { text: "text-destructive", bar: "bg-destructive" };
}
