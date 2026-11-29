"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  type AcademicTerm,
  type AcademicTermParams,
  createAcademicTerm,
  deleteAcademicTerm,
  listAcademicTerms,
  partialUpdateAcademicTerm,
  updateAcademicTerm,
} from "@/lib/api/academic-terms";
import {
  type Course,
  type CourseParams,
  createCourse,
  deleteCourse,
  listCourses,
  partialUpdateCourse,
  updateCourse,
} from "@/lib/api/courses";
import {
  type CourseOffering,
  type CourseOfferingParams,
  createCourseOffering,
  deleteCourseOffering,
  getCourseOffering,
  listCourseOfferings,
  partialUpdateCourseOffering,
  updateCourseOffering,
} from "@/lib/api/course-offerings";
import {
  type Enrollment,
  type EnrollmentParams,
  createEnrollment,
  deleteEnrollment,
  listEnrollments,
  partialUpdateEnrollment,
} from "@/lib/api/enrollments";
import {
  type AttendanceRecord,
  type AttendanceStatus,
  createAttendance,
  listAttendance,
  partialUpdateAttendance,
} from "@/lib/api/attendance";
import {
  type ClassSession,
  type GenerateSessionsPayload,
  type RoutineSlot,
  createClassSession,
  createRoutineSlot,
  createWeeklyRoutine,
  deleteClassSession,
  deleteRoutineSlot,
  generateSessionsForRoutine,
  listClassSessions,
  listWeeklyRoutines,
  updateRoutineSlot,
  updateWeeklyRoutine,
} from "@/lib/api/scheduling";
import {
  type Assessment,
  type AssessmentResult,
  createAssessment,
  createAssessmentResult,
  deleteAssessment,
  listAssessmentResults,
  listAssessments,
  listCourseResults,
  updateAssessment,
  updateAssessmentResult,
} from "@/lib/api/assessments";
import { listUsers } from "@/lib/api/users";
import { dashboardKeys } from "@/lib/queries/dashboard";

/* ───────────────────────── helpers ───────────────────────── */

type Paged<T> = { results?: T[]; next?: string | null } | T[] | undefined;

/** The backend caps page_size at 200; walk `next` links to read a whole list. */
export async function fetchAllPages<T>(
  fetchPage: (page: number) => Promise<Paged<T>>,
  maxPages = 25
): Promise<T[]> {
  const out: T[] = [];
  for (let page = 1; page <= maxPages; page++) {
    const data = await fetchPage(page);
    if (!data) break;
    if (Array.isArray(data)) {
      out.push(...data);
      break;
    }
    out.push(...(data.results ?? []));
    if (!data.next) break;
  }
  return out;
}

/** Student id from an enrollment row (the API nests the student on reads). */
export function enrollmentStudentId(e: Enrollment): number {
  return typeof e.student === "object" && e.student !== null ? e.student.id : (e.student as number);
}

/** Offering id from an enrollment row (a plain id on the admin endpoint). */
export function enrollmentOfferingId(e: Enrollment): number {
  const co = e.course_offering as unknown;
  return typeof co === "object" && co !== null ? (co as { id: number }).id : (co as number);
}

/* ───────────────────────── keys ───────────────────────── */

export const academicsKeys = {
  all: ["academics"] as const,
  terms: ["academics", "terms"] as const,
  termList: (params: AcademicTermParams) => ["academics", "terms", "list", params] as const,
  termOptions: ["academics", "terms", "options"] as const,
  courses: ["academics", "courses"] as const,
  courseList: (params: CourseParams) => ["academics", "courses", "list", params] as const,
  courseOptions: ["academics", "courses", "options"] as const,
  offerings: ["academics", "offerings"] as const,
  offeringList: (params: CourseOfferingParams) => ["academics", "offerings", "list", params] as const,
  offeringOptions: (termId?: number) => ["academics", "offerings", "options", termId ?? "all"] as const,
  offering: (id: number) => ["academics", "offerings", "detail", id] as const,
  enrollments: ["academics", "enrollments"] as const,
  roster: (offeringId: number) => ["academics", "enrollments", "roster", offeringId] as const,
  sessions: ["academics", "sessions"] as const,
  offeringSessions: (offeringId: number) => ["academics", "sessions", "offering", offeringId] as const,
  rangeSessions: (from?: string, to?: string) => ["academics", "sessions", "range", from, to] as const,
  attendance: ["academics", "attendance"] as const,
  offeringAttendance: (offeringId: number) => ["academics", "attendance", "offering", offeringId] as const,
  routines: ["academics", "routines"] as const,
  assessments: ["academics", "assessments"] as const,
  offeringAssessments: (offeringId: number) => ["academics", "assessments", "offering", offeringId] as const,
  assessmentResults: (assessmentId: number) => ["academics", "assessments", "results", assessmentId] as const,
  courseResults: (offeringId: number) => ["academics", "course-results", offeringId] as const,
  userSearch: (q: string) => ["academics", "user-search", q] as const,
};

function useInvalidate() {
  const qc = useQueryClient();
  return (...keys: ReadonlyArray<readonly unknown[]>) =>
    Promise.all([
      ...keys.map((queryKey) => qc.invalidateQueries({ queryKey })),
      qc.invalidateQueries({ queryKey: dashboardKeys.staffSummary }),
    ]);
}

/* ───────────────────────── academic terms ───────────────────────── */

export type TermPayload = Omit<AcademicTerm, "id" | "created_at" | "updated_at">;

export function useAcademicTerms(params: AcademicTermParams) {
  return useQuery({
    queryKey: academicsKeys.termList(params),
    queryFn: () => listAcademicTerms(params),
    placeholderData: keepPreviousData,
  });
}

/** Every term, newest first - for selects and filters. */
export function useTermOptions(enabled = true) {
  return useQuery({
    queryKey: academicsKeys.termOptions,
    enabled,
    queryFn: () =>
      fetchAllPages<AcademicTerm>((page) => listAcademicTerms({ page, page_size: 200, ordering: "-start_date" })),
  });
}

export function useSaveTerm() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ id, payload }: { id?: number; payload: TermPayload }) =>
      id ? updateAcademicTerm(id, payload) : createAcademicTerm(payload),
    onSuccess: () => invalidate(academicsKeys.terms),
  });
}

export function useSetCurrentTerm() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (id: number) => partialUpdateAcademicTerm(id, { is_current: true }),
    onSuccess: () => invalidate(academicsKeys.terms),
  });
}

export function useDeleteTerm() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (id: number) => deleteAcademicTerm(id),
    onSuccess: () => invalidate(academicsKeys.terms),
  });
}

/* ───────────────────────── courses ───────────────────────── */

export type CoursePayload = Omit<Course, "id" | "created_at" | "updated_at">;

export function useCourses(params: CourseParams) {
  return useQuery({
    queryKey: academicsKeys.courseList(params),
    queryFn: () => listCourses(params),
    placeholderData: keepPreviousData,
  });
}

export function useCourseOptions(enabled = true) {
  return useQuery({
    queryKey: academicsKeys.courseOptions,
    enabled,
    queryFn: () => fetchAllPages<Course>((page) => listCourses({ page, page_size: 200, ordering: "title" })),
  });
}

export function useSaveCourse() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ id, payload }: { id?: number; payload: CoursePayload }) =>
      id ? updateCourse(id, payload) : createCourse(payload),
    onSuccess: () => invalidate(academicsKeys.courses),
  });
}

export function usePatchCourse() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ id, patch }: { id: number; patch: Partial<CoursePayload> }) => partialUpdateCourse(id, patch),
    onSuccess: () => invalidate(academicsKeys.courses),
  });
}

export function useDeleteCourse() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (id: number) => deleteCourse(id),
    onSuccess: () => invalidate(academicsKeys.courses),
  });
}

/* ───────────────────────── course offerings ───────────────────────── */

export function useCourseOfferings(params: CourseOfferingParams) {
  return useQuery({
    queryKey: academicsKeys.offeringList(params),
    queryFn: () => listCourseOfferings(params),
    placeholderData: keepPreviousData,
  });
}

/** Every offering (optionally of one term) - for pickers. */
export function useOfferingOptions(termId?: number, enabled = true) {
  return useQuery({
    queryKey: academicsKeys.offeringOptions(termId),
    enabled,
    queryFn: () =>
      fetchAllPages<CourseOffering>((page) =>
        listCourseOfferings({ page, page_size: 200, ordering: "-start_date", term: termId })
      ),
  });
}

export function useCourseOffering(id: number) {
  return useQuery({
    queryKey: academicsKeys.offering(id),
    queryFn: () => getCourseOffering(id),
    enabled: Number.isFinite(id) && id > 0,
  });
}

export function useSaveOffering() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ id, payload }: { id?: number; payload: Partial<CourseOffering> }) =>
      id ? updateCourseOffering(id, payload) : createCourseOffering(payload),
    onSuccess: () => invalidate(academicsKeys.offerings),
  });
}

export function usePatchOffering() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ id, patch }: { id: number; patch: Partial<CourseOffering> }) =>
      partialUpdateCourseOffering(id, patch),
    onSuccess: () => invalidate(academicsKeys.offerings),
  });
}

export function useDeleteOffering() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (id: number) => deleteCourseOffering(id),
    onSuccess: () => invalidate(academicsKeys.offerings),
  });
}

/* ───────────────────────── enrollments ───────────────────────── */

/** Every enrollment of one offering (the class roster). */
export function useOfferingRoster(offeringId: number | null | undefined) {
  return useQuery({
    queryKey: academicsKeys.roster(offeringId ?? 0),
    enabled: !!offeringId,
    queryFn: () =>
      fetchAllPages<Enrollment>((page) =>
        listEnrollments({ course_offering: offeringId!, page, page_size: 200, ordering: "created_at" })
      ),
  });
}

export function useEnrollmentList(params: EnrollmentParams, enabled = true) {
  return useQuery({
    queryKey: ["academics", "enrollments", "list", params],
    enabled,
    queryFn: () => listEnrollments(params),
    placeholderData: keepPreviousData,
  });
}

export type BulkResult = { ok: number; failed: { id: number; message: string }[] };

function errorMessage(err: unknown): string {
  const data = (err as { response?: { data?: unknown } })?.response?.data;
  if (typeof data === "string") return data;
  if (data && typeof data === "object") {
    const first = Object.values(data as Record<string, unknown>)[0];
    if (Array.isArray(first)) return String(first[0]);
    if (first) return String(first);
  }
  return (err as Error)?.message ?? "";
}

/** Runs `fn` for each id one after another (keeps the server's seat check honest). */
async function runSequential(ids: number[], fn: (id: number) => Promise<unknown>): Promise<BulkResult> {
  const result: BulkResult = { ok: 0, failed: [] };
  for (const id of ids) {
    try {
      await fn(id);
      result.ok++;
    } catch (err) {
      result.failed.push({ id, message: errorMessage(err) });
    }
  }
  return result;
}

export function useEnrollStudents(offeringId: number) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ studentIds, status }: { studentIds: number[]; status: "active" | "pending" }) =>
      runSequential(studentIds, (student) =>
        createEnrollment({
          course_offering: offeringId as unknown as Enrollment["course_offering"],
          student,
          enrollment_source: "admin",
          status,
        })
      ),
    onSettled: () => invalidate(academicsKeys.enrollments, academicsKeys.offerings),
  });
}

export function useUpdateEnrollmentStatus() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ ids, status }: { ids: number[]; status: Enrollment["status"] }) =>
      runSequential(ids, (id) => partialUpdateEnrollment(id, { status })),
    onSettled: () => invalidate(academicsKeys.enrollments, academicsKeys.offerings),
  });
}

export function useRemoveEnrollments() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (ids: number[]) => runSequential(ids, (id) => deleteEnrollment(id)),
    onSettled: () => invalidate(academicsKeys.enrollments, academicsKeys.offerings),
  });
}

/** Debounced-by-caller user search for pickers (needs USER_MANAGEMENT). */
export function useUserSearch(q: string, enabled = true) {
  return useQuery({
    queryKey: academicsKeys.userSearch(q),
    enabled,
    queryFn: async () => (await listUsers({ search: q || undefined, page_size: 25, is_active: true }))?.results ?? [],
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  });
}

/* ───────────────────────── sessions & attendance ───────────────────────── */

export function useOfferingSessions(offeringId: number | null | undefined) {
  return useQuery({
    queryKey: academicsKeys.offeringSessions(offeringId ?? 0),
    enabled: !!offeringId,
    queryFn: () =>
      fetchAllPages<ClassSession>((page) =>
        listClassSessions({ course_offering: offeringId!, page, page_size: 200, ordering: "session_date" })
      ),
    select: (rows) =>
      [...rows].sort((a, b) => (a.session_date + a.start_time).localeCompare(b.session_date + b.start_time)),
  });
}

/** Every session between two dates (used for a whole term in the routine planner). */
export function useSessionsInRange(from?: string, to?: string, enabled = true) {
  return useQuery({
    queryKey: academicsKeys.rangeSessions(from, to),
    enabled: enabled && !!from && !!to,
    queryFn: () =>
      fetchAllPages<ClassSession>(
        (page) =>
          listClassSessions({
            session_date_after: from,
            session_date_before: to,
            page,
            page_size: 200,
            ordering: "session_date",
          }),
        50
      ),
    select: (rows) =>
      [...rows].sort((a, b) => (a.session_date + a.start_time).localeCompare(b.session_date + b.start_time)),
  });
}

export function useOfferingAttendance(offeringId: number | null | undefined) {
  return useQuery({
    queryKey: academicsKeys.offeringAttendance(offeringId ?? 0),
    enabled: !!offeringId,
    queryFn: () =>
      fetchAllPages<AttendanceRecord>(
        (page) => listAttendance({ course_offering: offeringId!, page, page_size: 200 }),
        100
      ),
  });
}

export type AttendanceChange = {
  sessionId: number;
  studentId: number;
  status: AttendanceStatus;
  recordId?: number;
};

export function useSaveAttendance(offeringId: number) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: async (changes: AttendanceChange[]) => {
      const result: BulkResult = { ok: 0, failed: [] };
      // Small parallel batches: fast for a full class, gentle on the server.
      for (let i = 0; i < changes.length; i += 8) {
        const batch = changes.slice(i, i + 8);
        const settled = await Promise.allSettled(
          batch.map((c) =>
            c.recordId
              ? partialUpdateAttendance(c.recordId, { status: c.status })
              : createAttendance({ class_session: c.sessionId, student: c.studentId, status: c.status })
          )
        );
        settled.forEach((s, idx) => {
          if (s.status === "fulfilled") result.ok++;
          else result.failed.push({ id: batch[idx].studentId, message: errorMessage(s.reason) });
        });
      }
      return result;
    },
    onSettled: () => invalidate(academicsKeys.offeringAttendance(offeringId)),
  });
}

/* ───────────────────────── routines ───────────────────────── */

export function useWeeklyRoutines(enabled = true) {
  return useQuery({
    queryKey: academicsKeys.routines,
    enabled,
    queryFn: () => fetchAllPages((page) => listWeeklyRoutines({ page, page_size: 200, ordering: "-created_at" })),
  });
}

export function useCreateRoutine() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ termId, name }: { termId: number; name: string }) =>
      createWeeklyRoutine({ academic_term: termId, name, is_published: false }),
    onSuccess: () => invalidate(academicsKeys.routines),
  });
}

export function usePublishRoutine() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ id, published }: { id: number; published: boolean }) =>
      updateWeeklyRoutine(id, { is_published: published }),
    onSuccess: () => invalidate(academicsKeys.routines),
  });
}

export function useSaveSlot() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ id, payload }: { id?: number; payload: Partial<RoutineSlot> }) =>
      id ? updateRoutineSlot(id, payload) : createRoutineSlot(payload),
    onSuccess: () => invalidate(academicsKeys.routines),
  });
}

export function useDeleteSlot() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (id: number) => deleteRoutineSlot(id),
    onSuccess: () => invalidate(academicsKeys.routines),
  });
}

export function useGenerateSessions() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ routineId, payload }: { routineId: number; payload: GenerateSessionsPayload }) =>
      generateSessionsForRoutine(routineId, payload),
    onSuccess: () => invalidate(academicsKeys.sessions),
  });
}

export function useCreateSession() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (payload: Partial<ClassSession>) => createClassSession(payload),
    onSuccess: () => invalidate(academicsKeys.sessions),
  });
}

export function useDeleteSession() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (id: number) => deleteClassSession(id),
    onSuccess: () => invalidate(academicsKeys.sessions, academicsKeys.attendance),
  });
}

/* ───────────────────────── assessments & results ───────────────────────── */

export function useOfferingAssessments(offeringId: number) {
  return useQuery({
    queryKey: academicsKeys.offeringAssessments(offeringId),
    queryFn: () =>
      fetchAllPages<Assessment>((page) =>
        listAssessments({ course_offering: offeringId, ordering: "assessment_date", ...({ page, page_size: 200 } as object) })
      ),
  });
}

export function useSaveAssessment(offeringId: number) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ id, payload }: { id?: number; payload: Partial<Assessment> }) =>
      id ? updateAssessment(id, payload) : createAssessment({ ...payload, course_offering: offeringId }),
    onSuccess: () => invalidate(academicsKeys.offeringAssessments(offeringId)),
  });
}

export function useDeleteAssessment(offeringId: number) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (id: number) => deleteAssessment(id),
    onSuccess: () => invalidate(academicsKeys.offeringAssessments(offeringId)),
  });
}

export function useAssessmentResults(assessmentId: number | null) {
  return useQuery({
    queryKey: academicsKeys.assessmentResults(assessmentId ?? 0),
    enabled: !!assessmentId,
    queryFn: () =>
      fetchAllPages<AssessmentResult>((page) =>
        listAssessmentResults({ assessment: assessmentId!, ...({ page, page_size: 200 } as object) })
      ),
  });
}

export type ResultEntry = { enrollment: number; marks: string; remarks: string; resultId?: number };

export function useSaveAssessmentResults(assessmentId: number) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: async (entries: ResultEntry[]) => {
      const result: BulkResult = { ok: 0, failed: [] };
      for (const e of entries) {
        const payload = {
          assessment: assessmentId,
          enrollment: e.enrollment,
          marks_obtained: e.marks,
          remarks: e.remarks || "",
        };
        try {
          if (e.resultId) await updateAssessmentResult(e.resultId, payload);
          else await createAssessmentResult(payload);
          result.ok++;
        } catch (err) {
          result.failed.push({ id: e.enrollment, message: errorMessage(err) });
        }
      }
      return result;
    },
    onSettled: () => invalidate(academicsKeys.assessmentResults(assessmentId)),
  });
}

export function useCourseResults(offeringId: number) {
  return useQuery({
    queryKey: academicsKeys.courseResults(offeringId),
    queryFn: async () => (await listCourseResults({ course_offering: offeringId }))?.results ?? [],
  });
}
