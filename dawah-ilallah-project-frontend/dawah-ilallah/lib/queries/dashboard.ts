"use client";

import { useQuery } from "@tanstack/react-query";

import { getMyCourses, listEnrollments } from "@/lib/api/enrollments";
import { listAssignments, listSubmissions } from "@/lib/api/assignments";
import { listCourses } from "@/lib/api/courses";
import { listCourseOfferings } from "@/lib/api/course-offerings";
import { listAcademicTerms } from "@/lib/api/academic-terms";

/** Query keys in one place so mutations elsewhere can invalidate them. */
export const dashboardKeys = {
  myCourses: ["me", "courses", "active"] as const,
  dueSoon: ["me", "assignments", "due-soon"] as const,
  staffSummary: ["dashboard", "staff-summary"] as const,
};

type Paged<T> = { results?: T[]; count?: number } | T[] | undefined;
const rows = <T,>(data: Paged<T>): T[] => (Array.isArray(data) ? data : data?.results ?? []);
const total = (data: Paged<unknown>): number =>
  Array.isArray(data) ? data.length : data?.count ?? data?.results?.length ?? 0;

export function useMyActiveCourses(enabled = true) {
  return useQuery({
    queryKey: dashboardKeys.myCourses,
    queryFn: async () => rows(await getMyCourses("active")),
    enabled,
  });
}

export type DueItem = {
  id: number;
  title: string;
  dueAt: Date;
  courseOffering: number;
  submitted: boolean;
  overdue: boolean;
};

/** The learner's assignments due within the next 14 days (plus recent unsubmitted overdue ones). */
export function useDueSoon(enabled = true) {
  return useQuery({
    queryKey: dashboardKeys.dueSoon,
    enabled,
    queryFn: async (): Promise<DueItem[]> => {
      const now = Date.now();
      const from = new Date(now - 7 * 864e5).toISOString();
      const to = new Date(now + 14 * 864e5).toISOString();
      const [assignments, submissions] = await Promise.all([
        listAssignments({ ordering: "due_at", page_size: 50, due_after: from, due_before: to }),
        listSubmissions({ page_size: 200 }),
      ]);
      const submitted = new Set(rows(submissions).map((s) => s.assignment));
      return rows(assignments)
        .map((a) => {
          const dueAt = new Date(a.due_at);
          return {
            id: a.id,
            title: a.title,
            dueAt,
            courseOffering: a.course_offering,
            submitted: submitted.has(a.id),
            overdue: dueAt.getTime() < now,
          };
        })
        // Hide overdue work that was already handed in; keep overdue gaps visible.
        .filter((a) => !(a.overdue && a.submitted))
        .sort((a, b) => a.dueAt.getTime() - b.dueAt.getTime())
        .slice(0, 6);
    },
  });
}

export type StaffSummary = {
  courses: number | null;
  runningOfferings: number | null;
  pendingEnrollments: number | null;
  currentTerm: string | null;
};

/**
 * Counts for the staff home. Each figure is fetched only if the user may
 * read it; a failed/forbidden one degrades to `null` instead of failing all.
 */
export function useStaffSummary(perms: { courses: boolean; offerings: boolean; terms: boolean }, enabled = true) {
  return useQuery({
    queryKey: [...dashboardKeys.staffSummary, perms],
    enabled,
    queryFn: async (): Promise<StaffSummary> => {
      const safe = async <T,>(on: boolean, fn: () => Promise<T>): Promise<T | null> => {
        if (!on) return null;
        try {
          return await fn();
        } catch {
          return null;
        }
      };
      const [courses, offerings, pending, terms] = await Promise.all([
        safe(perms.courses, () => listCourses({ page_size: 1 })),
        safe(perms.offerings, () => listCourseOfferings({ status: "running", page_size: 1 })),
        safe(perms.courses, () => listEnrollments({ status: "pending", page_size: 1 })),
        safe(perms.terms, () => listAcademicTerms({ page_size: 1, is_current: true })),
      ]);
      const term = terms ? rows(terms)[0] : undefined;
      return {
        courses: courses ? total(courses) : null,
        runningOfferings: offerings ? total(offerings) : null,
        pendingEnrollments: pending ? total(pending) : null,
        currentTerm: term ? term.name : null,
      };
    },
  });
}
