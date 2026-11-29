import { create } from "zustand";
import {
    listEnrollments,
    createEnrollment,
    updateEnrollment,
    deleteEnrollment,
    Enrollment,
    EnrollmentParams,
    getMyCourses
} from "@/lib/api/enrollments";

interface EnrollmentStore {
    enrollments: Enrollment[];
    totalPages: number; // Changed from totalCount because API returns total pages
    isLoading: boolean;
    error: string | null;

    searchQuery: string;
    sortField: string;
    sortOrder: "asc" | "desc";
    currentPage: number;
    rowsPerPage: number;

    // Context Filters
    currentOfferingId: number | null;
    statusFilter: string;

    setEnrollments: (enrollments: Enrollment[]) => void;
    setTotalPages: (count: number) => void;
    setIsLoading: (loading: boolean) => void;
    setError: (error: string | null) => void;

    setSearchQuery: (query: string) => void;
    setSortField: (field: string) => void;
    setSortOrder: (order: "asc" | "desc") => void;
    setCurrentPage: (page: number) => void;
    setRowsPerPage: (rows: number) => void;

    setCurrentOfferingId: (id: number | null) => void;
    setStatusFilter: (status: string) => void;

    fetchEnrollments: (offeringId?: number) => Promise<void>;
    fetchMyCourses: (status?: string) => Promise<void>;
    enrollStudent: (offeringId: number, studentId: number) => Promise<void>;
    updateEnrollmentStatus: (id: number, status: string) => Promise<void>;
    removeEnrollment: (id: number) => Promise<void>;
}

export const useEnrollmentStore = create<EnrollmentStore>((set, get) => ({
    enrollments: [],
    totalPages: 0,
    isLoading: false,
    error: null,

    searchQuery: "",
    sortField: "student__full_name",
    sortOrder: "asc",
    currentPage: 1,
    rowsPerPage: 10,

    currentOfferingId: null,
    statusFilter: "all",

    setEnrollments: (enrollments) => set({ enrollments }),
    setTotalPages: (totalPages) => set({ totalPages }),
    setIsLoading: (isLoading) => set({ isLoading }),
    setError: (error) => set({ error }),

    setSearchQuery: (query) => set({ searchQuery: query, currentPage: 1 }),
    setSortField: (field) => set({ sortField: field }),
    setSortOrder: (order) => set({ sortOrder: order }),
    setCurrentPage: (page) => set({ currentPage: page }),
    setRowsPerPage: (rows) => set({ rowsPerPage: rows, currentPage: 1 }),

    setCurrentOfferingId: (id) => set({ currentOfferingId: id, currentPage: 1 }),
    setStatusFilter: (status) => set({ statusFilter: status, currentPage: 1 }),

    fetchEnrollments: async (offeringId) => {
        const { searchQuery, sortField, sortOrder, currentPage, rowsPerPage, currentOfferingId, statusFilter } = get();

        // Use passed ID or store ID
        const targetOfferingId = offeringId !== undefined ? offeringId : currentOfferingId;

        if (!targetOfferingId) {
            // If no offering context, maybe fetch all? Or clear? 
            // Let's allow fetching all if no ID provided, or just return empty if strictly strictly per offering.
            // For now, let's fetch based on params.
        }

        set({ isLoading: true, error: null });
        try {
            const ordering = `${sortOrder === "desc" ? "-" : ""}${sortField}`;
            const params: EnrollmentParams = {
                page: currentPage,
                page_size: rowsPerPage,
                ordering,
                course_offering: targetOfferingId || undefined,
                search: searchQuery || undefined,
                status: statusFilter !== "all" ? statusFilter : undefined
            };

            const data = await listEnrollments(params);
            set({ enrollments: data?.results || [], totalPages: data?.count || 0 });
        } catch (err: any) {
            set({ error: err?.message || "Failed to fetch enrollments" });
        } finally {
            set({ isLoading: false });
        }
    },

    fetchMyCourses: async (status) => {
        set({ isLoading: true, error: null });
        try {
            const data = await getMyCourses(status);
            set({ enrollments: data?.results || [], totalPages: data?.count || 0 });
        } catch (err: any) {
            set({ error: err?.message || "Failed to fetch your courses" });
        } finally {
            set({ isLoading: false });
        }
    },

    enrollStudent: async (offeringId, studentId) => {
        set({ isLoading: true, error: null });
        try {
            const newEnrollment = await createEnrollment({
                course_offering: offeringId as any,
                student: studentId,
                status: "active", // Defaulting to active for admin enrollment
                remarks: "Enrolled by admin"
            });

            // Optimistic update or refresh
            const { enrollments, totalPages } = get();
            set({
                enrollments: [newEnrollment, ...enrollments],
                totalPages: totalPages // Assuming simplistic addition doesn't change page count immediately or we reload
            });
        } catch (err: any) {
            const msg = err.response?.data?.detail || err.message || "Failed to enroll student";
            set({ error: msg });
            throw err; // Re-throw for UI to handle
        } finally {
            set({ isLoading: false });
        }
    },

    updateEnrollmentStatus: async (id, status) => {
        // Optimistic update
        set((state) => ({
            enrollments: state.enrollments.map(e => e.id === id ? { ...e, status: status as any } : e)
        }));

        try {
            await updateEnrollment(id, { status: status as any });
        } catch (err: any) {
            // Revert on failure
            const { fetchEnrollments } = get();
            fetchEnrollments();
            set({ error: err?.message || "Failed to update status" });
        }
    },

    removeEnrollment: async (id) => {
        set({ isLoading: true, error: null });
        try {
            await deleteEnrollment(id);
            set((state) => ({
                enrollments: state.enrollments.filter(e => e.id !== id),
            }));
        } catch (err: any) {
            set({ error: err?.message || "Failed to delete enrollment" });
        } finally {
            set({ isLoading: false });
        }
    }
}));
