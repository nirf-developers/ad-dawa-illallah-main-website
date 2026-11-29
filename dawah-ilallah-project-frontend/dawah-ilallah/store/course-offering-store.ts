import { create } from "zustand";
import {
    listCourseOfferings,
    CourseOffering,
    CourseOfferingParams
} from "@/lib/api/course-offerings";

interface CourseOfferingStore {
    offerings: CourseOffering[];
    totalCount: number;
    isLoading: boolean;
    error: string | null;

    searchQuery: string;
    sortField: string;
    sortOrder: "asc" | "desc";
    currentPage: number;
    rowsPerPage: number;

    // Filters
    termFilter: string;
    statusFilter: string;

    setOfferings: (offerings: CourseOffering[]) => void;
    setTotalCount: (count: number) => void;
    setIsLoading: (loading: boolean) => void;
    setError: (error: string | null) => void;

    setSearchQuery: (query: string) => void;
    setSortField: (field: string) => void;
    setSortOrder: (order: "asc" | "desc") => void;
    setCurrentPage: (page: number) => void;
    setRowsPerPage: (rows: number) => void;

    setTermFilter: (termId: string) => void;
    setStatusFilter: (status: string) => void;

    fetchOfferings: (institutionId?: number) => Promise<void>;
    upsertOffering: (offering: CourseOffering) => void;
    removeOffering: (id: number) => void;
}

export const useCourseOfferingStore = create<CourseOfferingStore>((set, get) => ({
    offerings: [],
    totalCount: 0,
    isLoading: false,
    error: null,

    searchQuery: "",
    sortField: "created_at",
    sortOrder: "desc",
    currentPage: 1,
    rowsPerPage: 10,

    termFilter: "all",
    statusFilter: "all",

    setOfferings: (offerings) => set({ offerings }),
    setTotalCount: (totalCount) => set({ totalCount }),
    setIsLoading: (isLoading) => set({ isLoading }),
    setError: (error) => set({ error }),

    setSearchQuery: (query) => set({ searchQuery: query, currentPage: 1 }),
    setSortField: (field) => set({ sortField: field }),
    setSortOrder: (order) => set({ sortOrder: order }),
    setCurrentPage: (page) => set({ currentPage: page }),
    setRowsPerPage: (rows) => set({ rowsPerPage: rows, currentPage: 1 }),

    setTermFilter: (termId) => set({ termFilter: termId, currentPage: 1 }),
    setStatusFilter: (status) => set({ statusFilter: status, currentPage: 1 }),

    fetchOfferings: async (institutionId) => {
        const { searchQuery, sortField, sortOrder, currentPage, rowsPerPage, termFilter, statusFilter } = get();
        set({ isLoading: true, error: null });
        try {
            const ordering = `${sortOrder === "desc" ? "-" : ""}${sortField}`;
            const params: CourseOfferingParams = {
                page: currentPage,
                page_size: rowsPerPage,
                ordering,
                institution: institutionId,
                search: searchQuery || undefined,
                term: termFilter !== "all" ? Number(termFilter) : undefined,
                status: statusFilter !== "all" ? statusFilter : undefined
            };

            const data = await listCourseOfferings(params);
            set({ offerings: data?.results || [], totalCount: data?.count || 0 });
        } catch (err: any) {
            set({ error: err?.message || "Failed to fetch course offerings" });
        } finally {
            set({ isLoading: false });
        }
    },

    upsertOffering: (offering) =>
        set((state) => {
            const offerings = state.offerings || [];
            const idx = offerings.findIndex((o) => o.id === offering.id);
            if (idx === -1) {
                return { offerings: [offering, ...offerings] };
            }
            const next = [...offerings];
            next[idx] = offering;
            return { offerings: next };
        }),

    removeOffering: (id) =>
        set((state) => ({
            offerings: state.offerings.filter((o) => o.id !== id),
            totalCount: Math.max(0, state.totalCount - 1),
        })),
}));
