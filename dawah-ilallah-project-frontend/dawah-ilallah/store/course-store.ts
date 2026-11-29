import { create } from "zustand";
import {
    listCourses,
    Course,
    CourseParams,
    createCourse,
    updateCourse,
    deleteCourse
} from "@/lib/api/courses";

interface CourseStore {
    courses: Course[];
    totalCount: number;
    isLoading: boolean;
    error: string | null;

    searchQuery: string;
    sortField: keyof Course;
    sortOrder: "asc" | "desc";
    currentPage: number;
    rowsPerPage: number;

    // Filters
    levelFilter: string;
    statusFilter: string;

    setCourses: (courses: Course[]) => void;
    setTotalCount: (count: number) => void;
    setIsLoading: (loading: boolean) => void;
    setError: (error: string | null) => void;

    setSearchQuery: (query: string) => void;
    setSortField: (field: keyof Course) => void;
    setSortOrder: (order: "asc" | "desc") => void;
    setCurrentPage: (page: number) => void;
    setRowsPerPage: (rows: number) => void;

    setLevelFilter: (level: string) => void;
    setStatusFilter: (status: string) => void;

    fetchCourses: (institutionId?: number) => Promise<void>;
    upsertCourse: (course: Course) => void;
    removeCourse: (id: number) => void;
}

export const useCourseStore = create<CourseStore>((set, get) => ({
    courses: [],
    totalCount: 0,
    isLoading: false,
    error: null,

    searchQuery: "",
    sortField: "title",
    sortOrder: "asc",
    currentPage: 1,
    rowsPerPage: 10,

    levelFilter: "all",
    statusFilter: "all",

    setCourses: (courses) => set({ courses }),
    setTotalCount: (totalCount) => set({ totalCount }),
    setIsLoading: (isLoading) => set({ isLoading }),
    setError: (error) => set({ error }),

    setSearchQuery: (query) => set({ searchQuery: query, currentPage: 1 }),
    setSortField: (field) => set({ sortField: field }),
    setSortOrder: (order) => set({ sortOrder: order }),
    setCurrentPage: (page) => set({ currentPage: page }),
    setRowsPerPage: (rows) => set({ rowsPerPage: rows, currentPage: 1 }),

    setLevelFilter: (level) => set({ levelFilter: level, currentPage: 1 }),
    setStatusFilter: (status) => set({ statusFilter: status, currentPage: 1 }),

    fetchCourses: async (institutionId) => {
        const { searchQuery, sortField, sortOrder, currentPage, rowsPerPage, levelFilter, statusFilter } = get();
        set({ isLoading: true, error: null });
        try {
            const params: CourseParams = {
                page: currentPage,
                page_size: rowsPerPage,
                search: searchQuery || undefined,
                ordering: `${sortOrder === "desc" ? "-" : ""}${sortField}`,
                institution: institutionId,
                level: levelFilter !== "all" ? levelFilter : undefined,
                is_active: statusFilter !== "all" ? (statusFilter === "active") : undefined
            };
            const data = await listCourses(params);
            set({ courses: data?.results || [], totalCount: data?.count || 0 });
        } catch (err: any) {
            set({ error: err?.message || "Failed to fetch courses" });
        } finally {
            set({ isLoading: false });
        }
    },

    upsertCourse: (course) =>
        set((state) => {
            const courses = state.courses || [];
            const idx = courses.findIndex((c) => c.id === course.id);
            if (idx === -1) {
                return { courses: [course, ...courses] };
            }
            const next = [...courses];
            next[idx] = course;
            return { courses: next };
        }),

    removeCourse: (id) =>
        set((state) => ({
            courses: state.courses.filter((c) => c.id !== id),
            totalCount: Math.max(0, state.totalCount - 1),
        })),
}));
