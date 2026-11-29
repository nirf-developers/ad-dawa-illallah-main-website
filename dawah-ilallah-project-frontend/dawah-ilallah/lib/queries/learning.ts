"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { apiClient } from "@/lib/api-client";
import { listAssignments, listSubmissions } from "@/lib/api/assignments";
import {
  createBookmark, createNote, deleteBookmark, deleteNote, getCertificate, getContinueLearning, getCourseOutline,
  getEligibility, getLearningStats, issueCertificates, listBookmarks, listCertificates, listNotes,
  markLessonComplete, markLessonIncomplete, revokeCertificate, rows, updateNote, verifyCertificate,
  type CourseOutline, type LessonProgressRow,
} from "@/lib/api/learning";

export const learningKeys = {
  all: ["learning"] as const,
  outline: (courseId: number) => ["learning", "outline", courseId] as const,
  continue: ["learning", "continue"] as const,
  stats: ["learning", "stats"] as const,
  notes: (contentId: number) => ["learning", "notes", contentId] as const,
  bookmarks: (courseId: number) => ["learning", "bookmarks", courseId] as const,
  certificates: (scope: string) => ["learning", "certificates", scope] as const,
  certificate: (id: number) => ["learning", "certificate", id] as const,
  eligibility: (offeringId: number) => ["learning", "eligibility", offeringId] as const,
  verify: (code: string) => ["learning", "verify", code] as const,
  dueSoon: ["learning", "due-soon"] as const,
};

/* ── Player ────────────────────────────────────────────────────────────── */

export function useCourseOutline(courseId: number) {
  return useQuery({
    queryKey: learningKeys.outline(courseId),
    queryFn: () => getCourseOutline(courseId),
    enabled: Number.isFinite(courseId) && courseId > 0,
    staleTime: 30_000,
    retry: (count, err) => {
      const status = (err as { response?: { status?: number } })?.response?.status;
      return status !== 403 && status !== 404 && count < 2;
    },
  });
}

/** Write a server progress row into the cached outline (keeps ticks + summary in sync without refetching). */
export function patchOutlineProgress(qc: ReturnType<typeof useQueryClient>, courseId: number, row: LessonProgressRow) {
  qc.setQueryData<CourseOutline>(learningKeys.outline(courseId), (old) => {
    if (!old) return old;
    const modules = old.modules.map((m) => {
      const lessons = m.lessons.map((l) =>
        l.id === row.content
          ? {
              ...l,
              progress: {
                status: row.status,
                progress_percent: row.progress_percent,
                last_position_seconds: row.last_position_seconds,
                completed_at: row.completed_at,
              },
            }
          : l
      );
      return { ...m, lessons, completed: lessons.filter((l) => l.progress.status === "completed").length };
    });
    const total = modules.reduce((n, m) => n + m.total, 0);
    const completed = modules.reduce((n, m) => n + m.completed, 0);
    return {
      ...old,
      modules,
      summary: {
        ...old.summary,
        completed_lessons: completed,
        percent: total ? Math.round((100 * completed) / total) : 0,
        last_activity: row.updated_at,
      },
    };
  });
}

export function useToggleComplete(courseId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ contentId, completed }: { contentId: number; completed: boolean }) =>
      completed ? markLessonComplete(contentId) : markLessonIncomplete(contentId),
    onSuccess: (row) => {
      patchOutlineProgress(qc, courseId, row);
      qc.invalidateQueries({ queryKey: learningKeys.continue });
      qc.invalidateQueries({ queryKey: learningKeys.stats });
    },
  });
}

export function useContinueLearning(enabled = true) {
  return useQuery({ queryKey: learningKeys.continue, queryFn: getContinueLearning, enabled });
}

export function useLearningStats(enabled = true) {
  return useQuery({ queryKey: learningKeys.stats, queryFn: getLearningStats, enabled });
}

/* ── Notes / bookmarks ─────────────────────────────────────────────────── */

export function useLessonNotes(contentId: number) {
  return useQuery({ queryKey: learningKeys.notes(contentId), queryFn: () => listNotes({ content: contentId }) });
}

export function useNoteMutations(contentId: number) {
  const qc = useQueryClient();
  const invalidate = () => qc.invalidateQueries({ queryKey: learningKeys.notes(contentId) });
  return {
    create: useMutation({
      mutationFn: (p: { body: string; video_seconds?: number | null }) => createNote({ content: contentId, ...p }),
      onSuccess: invalidate,
    }),
    update: useMutation({
      mutationFn: ({ id, body }: { id: number; body: string }) => updateNote(id, { body }),
      onSuccess: invalidate,
    }),
    remove: useMutation({ mutationFn: (id: number) => deleteNote(id), onSuccess: invalidate }),
  };
}

export function useBookmarks(courseId: number) {
  return useQuery({ queryKey: learningKeys.bookmarks(courseId), queryFn: () => listBookmarks({ course: courseId }) });
}

export function useToggleBookmark(courseId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ contentId, bookmarkId }: { contentId: number; bookmarkId?: number }) => {
      if (bookmarkId) await deleteBookmark(bookmarkId);
      else await createBookmark(contentId);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: learningKeys.bookmarks(courseId) }),
  });
}

/* ── Certificates ──────────────────────────────────────────────────────── */

export function useMyCertificates(enabled = true) {
  return useQuery({ queryKey: learningKeys.certificates("mine"), queryFn: () => listCertificates({ mine: true }), enabled });
}

export function useCertificate(id: number | null) {
  return useQuery({
    queryKey: learningKeys.certificate(id ?? 0),
    queryFn: () => getCertificate(id as number),
    enabled: !!id,
  });
}

export function useEligibility(offeringId: number | null) {
  return useQuery({
    queryKey: learningKeys.eligibility(offeringId ?? 0),
    queryFn: () => getEligibility(offeringId as number),
    enabled: !!offeringId,
  });
}

export function useCertificateMutations(offeringId: number | null) {
  const qc = useQueryClient();
  const invalidate = () => {
    if (offeringId) qc.invalidateQueries({ queryKey: learningKeys.eligibility(offeringId) });
    qc.invalidateQueries({ queryKey: ["learning", "certificates"] });
  };
  return {
    issue: useMutation({
      mutationFn: (p: { enrollments?: number[]; course_offering?: number; force?: boolean }) => issueCertificates(p),
      onSuccess: invalidate,
    }),
    revoke: useMutation({
      mutationFn: ({ id, reason }: { id: number; reason: string }) => revokeCertificate(id, reason),
      onSuccess: invalidate,
    }),
  };
}

export function useVerifyCertificate(code: string) {
  return useQuery({
    queryKey: learningKeys.verify(code),
    queryFn: () => verifyCertificate(code),
    enabled: !!code,
    retry: false,
  });
}

/* ── Learner dashboard: due soon (assignments + exams) ─────────────────── */

export type DueSoonItem = {
  key: string;
  kind: "assignment" | "exam";
  id: number;
  title: string;
  dueAt: Date;
  courseOffering: number | null;
  submitted: boolean;
  overdue: boolean;
  href: string;
};

type ExamLike = {
  id: number;
  title: string;
  course_offering?: number | { id: number } | null;
  closes_at?: string | null;
  opens_at?: string | null;
  status?: string;
  my_attempts?: number;
  attempted?: boolean;
};

/**
 * Exams come from the exams app (`/api/exams/`). Queried defensively: if that
 * API is missing or shaped differently, the list simply has no exams.
 */
async function fetchUpcomingExams(fromIso: string, toIso: string): Promise<DueSoonItem[]> {
  try {
    const res = await apiClient.get("/exams/my-exams/");
    const now = Date.now();
    const from = new Date(fromIso).getTime();
    const to = new Date(toIso).getTime();
    return rows<ExamLike>(res.data)
      .filter((e) => e && typeof e.id === "number" && e.closes_at && !["closed", "missed"].includes(String((e as { state?: string }).state ?? "")))
      .map((e) => {
        const dueAt = new Date(e.closes_at as string);
        const offering = typeof e.course_offering === "object" ? e.course_offering?.id ?? null : e.course_offering ?? null;
        const submitted = Boolean(e.attempted || (e.my_attempts ?? 0) > 0 || ((e as { attempts_used?: number }).attempts_used ?? 0) > 0);
        return {
          key: `exam-${e.id}`,
          kind: "exam" as const,
          id: e.id,
          title: e.title,
          dueAt,
          courseOffering: offering,
          submitted,
          overdue: dueAt.getTime() < now,
          href: `/exams/${e.id}`,
        };
      })
      .filter((e) => e.dueAt.getTime() >= from && e.dueAt.getTime() <= to);
  } catch {
    return [];
  }
}

export function useLearnerDueSoon(enabled = true) {
  return useQuery({
    queryKey: learningKeys.dueSoon,
    enabled,
    queryFn: async (): Promise<DueSoonItem[]> => {
      const now = Date.now();
      const from = new Date(now - 7 * 864e5).toISOString();
      const to = new Date(now + 14 * 864e5).toISOString();
      const [assignments, submissions, exams] = await Promise.all([
        listAssignments({ ordering: "due_at", page_size: 50, due_after: from, due_before: to }),
        listSubmissions({ page_size: 200 }),
        fetchUpcomingExams(from, to),
      ]);
      const submitted = new Set(rows(submissions).map((s) => s.assignment));
      const items: DueSoonItem[] = rows(assignments).map((a) => {
        const dueAt = new Date(a.due_at);
        return {
          key: `assignment-${a.id}`,
          kind: "assignment",
          id: a.id,
          title: a.title,
          dueAt,
          courseOffering: a.course_offering,
          submitted: submitted.has(a.id),
          overdue: dueAt.getTime() < now,
          href: "/assignments",
        };
      });
      return [...items, ...exams.filter((e) => !e.overdue)]
        .filter((i) => !(i.overdue && i.submitted))
        .sort((a, b) => a.dueAt.getTime() - b.dueAt.getTime())
        .slice(0, 8);
    },
  });
}

/* ── Learner dashboard: recent grades (gradebook, read defensively) ────── */

export type RecentGrade = {
  key: string;
  title: string;
  course: string;
  percent: number | null;
  score: number | null;
  maxMarks: number | null;
  gradedAt: string;
};

type BoardItem = {
  key?: string;
  title?: string;
  max_marks?: number | null;
  status?: string;
  score?: number | null;
  percent?: number | null;
  graded_at?: string | null;
};
type BoardCourse = { offering?: { course_title?: string; course?: { title?: string } }; items?: BoardItem[] };

export function useRecentGrades(enabled = true) {
  return useQuery({
    queryKey: ["learning", "recent-grades"],
    enabled,
    queryFn: async (): Promise<RecentGrade[]> => {
      try {
        const res = await apiClient.get<{ courses?: BoardCourse[] }>("/gradebook/me/");
        const out: RecentGrade[] = [];
        for (const c of res.data.courses ?? []) {
          const course = c.offering?.course_title ?? c.offering?.course?.title ?? "";
          for (const i of c.items ?? []) {
            if (i.status !== "graded" || !i.graded_at) continue;
            out.push({
              key: `${course}-${i.key ?? i.title}`,
              title: i.title ?? "",
              course,
              percent: i.percent ?? null,
              score: i.score ?? null,
              maxMarks: i.max_marks ?? null,
              gradedAt: i.graded_at,
            });
          }
        }
        return out.sort((a, b) => b.gradedAt.localeCompare(a.gradedAt)).slice(0, 4);
      } catch {
        return [];
      }
    },
  });
}
