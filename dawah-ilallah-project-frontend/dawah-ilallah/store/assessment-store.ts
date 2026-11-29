import { create } from "zustand";
import {
    Assessment,
    AssessmentResult,
    CourseResult,
    listAssessments,
    createAssessment,
    updateAssessment,
    deleteAssessment,
    listAssessmentResults,
    createAssessmentResult,
    updateAssessmentResult,
    bulkCreateAssessmentResults,
    listCourseResults,
    calculateCourseResults,
    publishCourseResults
} from "@/lib/api/assessments";

interface AssessmentStore {
    assessments: Assessment[];
    assessmentResults: AssessmentResult[];
    courseResults: CourseResult[];
    isLoading: boolean;
    error: string | null;

    fetchAssessments: (offeringId?: number) => Promise<void>;
    addAssessment: (payload: Partial<Assessment>) => Promise<void>;
    editAssessment: (id: number, payload: Partial<Assessment>) => Promise<void>;
    removeAssessment: (id: number) => Promise<void>;

    fetchAssessmentResults: (assessmentId?: number, enrollmentId?: number) => Promise<void>;
    saveAssessmentResult: (payload: Partial<AssessmentResult>) => Promise<void>;
    saveBulkResults: (payload: Partial<AssessmentResult>[]) => Promise<void>;

    fetchCourseResults: (params: { enrollment?: number, course_offering?: number }) => Promise<void>;
    calculateResults: (offeringId: number) => Promise<void>;
    publishResults: (offeringId: number) => Promise<void>;
}

export const useAssessmentStore = create<AssessmentStore>((set, get) => ({
    assessments: [],
    assessmentResults: [],
    courseResults: [],
    isLoading: false,
    error: null,

    fetchAssessments: async (offeringId) => {
        set({ isLoading: true, error: null });
        try {
            const data = await listAssessments(offeringId ? { course_offering: offeringId } : undefined);
            set({ assessments: data?.results || [], isLoading: false });
        } catch (e: any) {
            set({ error: e.message || "Failed to fetch assessments", isLoading: false });
        }
    },

    addAssessment: async (payload) => {
        set({ isLoading: true, error: null });
        try {
            const newAssessment = await createAssessment(payload);
            if (newAssessment) {
                set({ assessments: [...get().assessments, newAssessment], isLoading: false });
            }
        } catch (e: any) {
            set({ error: e.message || "Failed to create assessment", isLoading: false });
        }
    },

    editAssessment: async (id, payload) => {
        set({ isLoading: true, error: null });
        try {
            const updated = await updateAssessment(id, payload);
            if (updated) {
                set({
                    assessments: get().assessments.map(a => a.id === id ? updated : a),
                    isLoading: false
                });
            }
        } catch (e: any) {
            set({ error: e.message || "Failed to update assessment", isLoading: false });
        }
    },

    removeAssessment: async (id) => {
        set({ isLoading: true, error: null });
        try {
            await deleteAssessment(id);
            set({
                assessments: get().assessments.filter(a => a.id !== id),
                isLoading: false
            });
        } catch (e: any) {
            set({ error: e.message || "Failed to delete assessment", isLoading: false });
        }
    },

    fetchAssessmentResults: async (assessmentId, enrollmentId) => {
        set({ isLoading: true, error: null });
        try {
            const data = await listAssessmentResults({ assessment: assessmentId, enrollment: enrollmentId });
            set({ assessmentResults: data?.results || [], isLoading: false });
        } catch (e: any) {
            set({ error: e.message || "Failed to fetch results", isLoading: false });
        }
    },

    saveAssessmentResult: async (payload) => {
        set({ isLoading: true, error: null });
        try {
            let result;
            const existing = get().assessmentResults.find(r => r.assessment === payload.assessment && r.enrollment === payload.enrollment);

            if (existing) {
                result = await updateAssessmentResult(existing.id, payload);
            } else {
                result = await createAssessmentResult(payload);
            }

            if (result) {
                const results = get().assessmentResults;
                const idx = results.findIndex(r => r.id === result.id);
                if (idx > -1) {
                    results[idx] = result;
                    set({ assessmentResults: [...results], isLoading: false });
                } else {
                    set({ assessmentResults: [...results, result], isLoading: false });
                }
            }
        } catch (e: any) {
            set({ error: e.message || "Failed to save result", isLoading: false });
        }
    },

    saveBulkResults: async (payloads) => {
        set({ isLoading: true, error: null });
        try {
            await bulkCreateAssessmentResults(payloads);
            // Refresh results for the current assessment if one is active
            if (payloads.length > 0 && payloads[0].assessment) {
                const data = await listAssessmentResults({ assessment: payloads[0].assessment });
                set({ assessmentResults: data?.results || [], isLoading: false });
            } else {
                set({ isLoading: false });
            }
        } catch (e: any) {
            set({ error: e.message || "Failed to save bulk results", isLoading: false });
        }
    },

    fetchCourseResults: async (params) => {
        set({ isLoading: true, error: null });
        try {
            const data = await listCourseResults(params);
            set({ courseResults: data?.results || [], isLoading: false });
        } catch (e: any) {
            set({ error: e.message || "Failed to fetch course results", isLoading: false });
        }
    },

    calculateResults: async (offeringId) => {
        set({ isLoading: true, error: null });
        try {
            await calculateCourseResults(offeringId);
            const data = await listCourseResults({ course_offering: offeringId });
            set({ courseResults: data?.results || [], isLoading: false });
        } catch (e: any) {
            set({ error: e.message || "Failed to calculate results", isLoading: false });
        }
    },

    publishResults: async (offeringId) => {
        set({ isLoading: true, error: null });
        try {
            await publishCourseResults(offeringId);
            const data = await listCourseResults({ course_offering: offeringId });
            set({ courseResults: data?.results || [], isLoading: false });
        } catch (e: any) {
            set({ error: e.message || "Failed to publish results", isLoading: false });
        }
    }
}));
