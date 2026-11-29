import { create } from "zustand";
import {
    listAssignments,
    createAssignment,
    updateAssignment,
    deleteAssignment,
    listSubmissions,
    createSubmission,
    gradeSubmission,
    Assignment,
    AssignmentSubmission,
    SubmitAssignmentPayload,
} from "@/lib/api/assignments";

interface AssignmentStore {
    assignments: Assignment[];
    submissions: AssignmentSubmission[];
    isLoading: boolean;
    error: string | null;

    fetchAssignments: (offeringId: number) => Promise<void>;
    fetchAllAssignments: (offeringIds: number[]) => Promise<void>;
    addAssignment: (payload: Partial<Assignment>) => Promise<void>;
    editAssignment: (id: number, payload: Partial<Assignment>) => Promise<void>;
    removeAssignment: (id: number) => Promise<void>;

    fetchSubmissions: (assignmentId: number) => Promise<void>;
    fetchSubmissionsForAssignments: (assignmentIds: number[]) => Promise<void>;
    gradeStudentSubmission: (id: number, marks: string, feedback: string) => Promise<void>;
    submitAssignment: (payload: SubmitAssignmentPayload) => Promise<void>;
}

export const useAssignmentStore = create<AssignmentStore>((set, get) => ({
    assignments: [],
    submissions: [],
    isLoading: false,
    error: null,

    fetchAssignments: async (offeringId) => {
        set({ isLoading: true, error: null });
        try {
            const data = await listAssignments({ course_offering: offeringId, page_size: 100 });
            set({ assignments: data?.results || [] });
        } catch (e: any) {
            set({ error: e?.message || "Failed to fetch assignments" });
        } finally {
            set({ isLoading: false });
        }
    },

    fetchAllAssignments: async (offeringIds) => {
        set({ isLoading: true, error: null });
        try {
            const results = await Promise.all(
                offeringIds.map((id) => listAssignments({ course_offering: id, page_size: 50 }))
            );
            const allAssignments: Assignment[] = [];
            results.forEach((data) => { if (data?.results) allAssignments.push(...data.results); });
            set({ assignments: allAssignments });
        } catch (e: any) {
            set({ error: e?.message || "Failed to fetch all assignments" });
        } finally {
            set({ isLoading: false });
        }
    },

    addAssignment: async (payload) => {
        set({ isLoading: true, error: null });
        try {
            const newAssignment = await createAssignment(payload);
            if (newAssignment) set((state) => ({ assignments: [newAssignment, ...state.assignments] }));
        } catch (e: any) {
            set({ error: e?.message || "Failed to create assignment" });
            throw e;
        } finally {
            set({ isLoading: false });
        }
    },

    editAssignment: async (id, payload) => {
        set({ isLoading: true, error: null });
        try {
            const updated = await updateAssignment(id, payload);
            if (updated) set((state) => ({ assignments: state.assignments.map((a) => (a.id === id ? updated : a)) }));
        } catch (e: any) {
            set({ error: e?.message || "Failed to update assignment" });
            throw e;
        } finally {
            set({ isLoading: false });
        }
    },

    removeAssignment: async (id) => {
        set({ isLoading: true, error: null });
        try {
            await deleteAssignment(id);
            set((state) => ({ assignments: state.assignments.filter((a) => a.id !== id) }));
        } catch (e: any) {
            set({ error: e?.message || "Failed to delete assignment" });
            throw e;
        } finally {
            set({ isLoading: false });
        }
    },

    fetchSubmissions: async (assignmentId) => {
        set({ isLoading: true, error: null });
        try {
            const data = await listSubmissions({ assignment: assignmentId, page_size: 1000 });
            set({ submissions: data?.results || [] });
        } catch (e: any) {
            set({ error: e?.message || "Failed to fetch submissions" });
        } finally {
            set({ isLoading: false });
        }
    },

    fetchSubmissionsForAssignments: async (assignmentIds) => {
        if (assignmentIds.length === 0) return;
        set({ isLoading: true, error: null });
        try {
            const results = await Promise.all(
                assignmentIds.map((id) => listSubmissions({ assignment: id, page_size: 100 }))
            );
            const fetched: AssignmentSubmission[] = [];
            results.forEach((data) => { if (data?.results) fetched.push(...data.results); });
            set((state) => ({
                submissions: [
                    ...state.submissions.filter((s) => !assignmentIds.includes(s.assignment)),
                    ...fetched,
                ],
            }));
        } catch (e: any) {
            set({ error: e?.message || "Failed to fetch submissions" });
        } finally {
            set({ isLoading: false });
        }
    },

    gradeStudentSubmission: async (id, marks, feedback) => {
        set({ isLoading: true, error: null });
        try {
            const updated = await gradeSubmission(id, { marks_obtained: marks.trim() === "" ? null : marks, feedback });
            if (updated) set((state) => ({ submissions: state.submissions.map((s) => (s.id === id ? updated : s)) }));
        } catch (e: any) {
            set({ error: e?.message || "Failed to grade submission" });
            throw e;
        } finally {
            set({ isLoading: false });
        }
    },

    submitAssignment: async (payload) => {
        set({ isLoading: true, error: null });
        try {
            const created = await createSubmission(payload);
            if (created) set((state) => ({ submissions: [created, ...state.submissions.filter((s) => s.id !== created.id)] }));
        } catch (e: any) {
            set({ error: e?.message || "Failed to submit assignment" });
            throw e;
        } finally {
            set({ isLoading: false });
        }
    },
}));
