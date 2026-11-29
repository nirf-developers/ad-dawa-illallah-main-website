"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  createExam,
  deleteExam,
  getAttempt,
  getExam,
  getExamAnalytics,
  getMyExam,
  getMyResult,
  getTakingAttempt,
  listAttempts,
  listBankQuestions,
  listBanks,
  listExams,
  listMyExams,
  rowsOf,
  runExamAction,
  type ExamAction,
  type ExamInput,
  updateExam,
} from "@/lib/api/exams";
import { listCourseOfferings } from "@/lib/api/course-offerings";
import { listCourses } from "@/lib/api/courses";

export const examKeys = {
  all: ["exams"] as const,
  staffList: (params?: object) => ["exams", "staff", "list", params ?? {}] as const,
  detail: (id: number) => ["exams", "staff", "detail", id] as const,
  analytics: (id: number) => ["exams", "staff", "analytics", id] as const,
  attempts: (examId: number, params?: object) => ["exams", "attempts", examId, params ?? {}] as const,
  attempt: (id: number) => ["exams", "attempt", id] as const,
  banks: ["exams", "banks"] as const,
  mine: ["exams", "mine"] as const,
  myExam: (id: number) => ["exams", "mine", id] as const,
  taking: (id: number) => ["exams", "taking", id] as const,
  result: (examId: number, attemptId?: number) => ["exams", "result", examId, attemptId ?? null] as const,
  offerings: ["exams", "offerings"] as const,
};

/* ─── Staff ──────────────────────────────────────────────────────────────── */

export function useExamList(params?: Record<string, unknown>, enabled = true) {
  return useQuery({
    queryKey: examKeys.staffList(params),
    queryFn: async () => rowsOf(await listExams(params)),
    enabled,
  });
}

export function useExam(id: number) {
  return useQuery({ queryKey: examKeys.detail(id), queryFn: () => getExam(id), enabled: Number.isFinite(id) });
}

export function useExamAnalytics(id: number, enabled = true) {
  return useQuery({ queryKey: examKeys.analytics(id), queryFn: () => getExamAnalytics(id), enabled });
}

export function useAttempts(examId: number, params?: Record<string, unknown>) {
  return useQuery({
    queryKey: examKeys.attempts(examId, params),
    queryFn: async () => rowsOf(await listAttempts({ exam: examId, ...params })),
    refetchInterval: 30_000,
  });
}

export function useAttemptDetail(id: number) {
  return useQuery({ queryKey: examKeys.attempt(id), queryFn: () => getAttempt(id) });
}

export function useBanks(enabled = true) {
  return useQuery({ queryKey: examKeys.banks, queryFn: async () => rowsOf(await listBanks()), enabled });
}

/** Offerings the author can create exams for (label built from the flat API fields). */
export function useOfferingOptions(enabled = true) {
  return useQuery({
    queryKey: examKeys.offerings,
    enabled,
    queryFn: async () => {
      const page = await listCourseOfferings({ page_size: 200 });
      return (page?.results ?? []).map((o) => ({
        id: o.id,
        label: [o.course_name ?? o.course_details?.title ?? `#${o.course}`, o.section_code, o.academic_term_name]
          .filter(Boolean)
          .join(" · "),
      }));
    },
    staleTime: 5 * 60_000,
  });
}

export function useInvalidateExams() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: examKeys.all });
}

export function useCreateExam() {
  const invalidate = useInvalidateExams();
  return useMutation({ mutationFn: (payload: ExamInput) => createExam(payload), onSuccess: invalidate });
}

export function useUpdateExam(id: number) {
  const invalidate = useInvalidateExams();
  return useMutation({ mutationFn: (payload: ExamInput) => updateExam(id, payload), onSuccess: invalidate });
}

export function useDeleteExam() {
  const invalidate = useInvalidateExams();
  return useMutation({ mutationFn: (id: number) => deleteExam(id), onSuccess: invalidate });
}

export function useExamAction(id: number) {
  const invalidate = useInvalidateExams();
  return useMutation({ mutationFn: (action: ExamAction) => runExamAction(id, action), onSuccess: invalidate });
}

/* ─── Student ────────────────────────────────────────────────────────────── */

export function useMyExams(enabled = true) {
  return useQuery({ queryKey: examKeys.mine, queryFn: listMyExams, enabled });
}

export function useMyExam(id: number) {
  return useQuery({ queryKey: examKeys.myExam(id), queryFn: () => getMyExam(id) });
}

export function useTakingAttempt(id: number | null) {
  return useQuery({
    queryKey: examKeys.taking(id ?? 0),
    queryFn: () => getTakingAttempt(id as number),
    enabled: id !== null,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });
}

export function useMyResult(examId: number, attemptId?: number) {
  return useQuery({ queryKey: examKeys.result(examId, attemptId), queryFn: () => getMyResult(examId, attemptId) });
}

/* ─── Staff: banks & courses ─────────────────────────────────────────────── */

export function useBankQuestions(bankId: number | null) {
  return useQuery({
    queryKey: ["exams", "banks", bankId, "questions"],
    queryFn: () => listBankQuestions(bankId as number),
    enabled: bankId !== null,
  });
}

/** Courses a bank can belong to. */
export function useCourseOptions() {
  return useQuery({
    queryKey: ["exams", "courses"],
    queryFn: async () => {
      const page = await listCourses({ page_size: 200 });
      return (page?.results ?? []).map((c) => ({ id: c.id, label: c.code ? `${c.code} · ${c.title}` : c.title }));
    },
    staleTime: 5 * 60_000,
  });
}
