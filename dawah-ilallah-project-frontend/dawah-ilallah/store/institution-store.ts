import { create } from "zustand";
import {
    listInstitutions,
    Institution,
    InstitutionParams,
    listDepartments,
    Department,
    DepartmentParams
} from "@/lib/api/institutions";

interface InstitutionStore {
    institutions: Institution[];
    totalCount: number;
    isLoading: boolean;
    error: string | null;

    searchQuery: string;
    sortField: keyof Institution;
    sortOrder: "asc" | "desc";
    currentPage: number;
    rowsPerPage: number;

    institutionOptions: Institution[];
    isOptionsLoading: boolean;
    optionsError: string | null;

    setInstitutions: (institutions: Institution[]) => void;
    setTotalCount: (count: number) => void;
    setIsLoading: (loading: boolean) => void;
    setError: (error: string | null) => void;

    setSearchQuery: (query: string) => void;
    setSortField: (field: keyof Institution) => void;
    setSortOrder: (order: "asc" | "desc") => void;
    setRowsPerPage: (rows: number) => void;

    fetchInstitutions: () => Promise<void>;
    fetchInstitutionOptions: () => Promise<void>;
    upsertInstitution: (institution: Institution) => void;
    removeInstitution: (id: number) => void;

    // Departments
    departments: Department[];
    deptTotalCount: number;
    deptIsLoading: boolean;
    deptError: string | null;

    deptSearchQuery: string;
    deptCurrentPage: number;
    deptRowsPerPage: number;

    setDeptSearchQuery: (query: string) => void;
    setDeptCurrentPage: (page: number) => void;
    setDeptRowsPerPage: (rows: number) => void;

    fetchDepartments: (institutionId?: number) => Promise<void>;
}

export const useInstitutionStore = create<InstitutionStore>((set, get) => ({
    institutions: [],
    totalCount: 0,
    isLoading: false,
    error: null,

    searchQuery: "",
    sortField: "name",
    sortOrder: "asc",
    currentPage: 1,
    rowsPerPage: 10,

    institutionOptions: [],
    isOptionsLoading: false,
    optionsError: null,

    setInstitutions: (institutions) => set({ institutions }),
    setTotalCount: (totalCount) => set({ totalCount }),
    setIsLoading: (isLoading) => set({ isLoading }),
    setError: (error) => set({ error }),

    setSearchQuery: (query) => set({ searchQuery: query, currentPage: 1 }),
    setSortField: (field) => set({ sortField: field }),
    setSortOrder: (order) => set({ sortOrder: order }),
    setCurrentPage: (page: number) => set({ currentPage: page }),
    setRowsPerPage: (rows: number) => set({ rowsPerPage: rows, currentPage: 1 }),

    fetchInstitutions: async () => {
        const { searchQuery, sortField, sortOrder, currentPage, rowsPerPage } = get();
        set({ isLoading: true, error: null });
        try {
            const params: InstitutionParams = {
                page: currentPage,
                page_size: rowsPerPage,
                search: searchQuery || undefined,
                ordering: `${sortOrder === "desc" ? "-" : ""}${sortField}`,
            };
            console.log("Fetching institutions with params:", params);
            const data = await listInstitutions(params);
            console.log("Fetched institutions data:", data);
            set({ institutions: data.results, totalCount: data.count });
        } catch (err: any) {
            console.error("Error fetching institutions:", err);
            set({ error: err?.message || "Failed to fetch institutions" });
        } finally {
            set({ isLoading: false });
        }
    },

    fetchInstitutionOptions: async () => {
        set({ isOptionsLoading: true, optionsError: null });
        try {
            console.log("Fetching institution options...");
            const data = await listInstitutions({ page: 1, page_size: 200 });
            console.log("Fetched institution options data:", data);
            set({ institutionOptions: data.results });
        } catch (err: any) {
            console.error("Error fetching institution options:", err);
            set({ optionsError: err?.message || "Failed to fetch institution options" });
        } finally {
            set({ isOptionsLoading: false });
        }
    },

    upsertInstitution: (institution) =>
        set((state) => {
            const institutions = state.institutions || [];
            const idx = institutions.findIndex((i) => i?.id === institution?.id);
            if (idx === -1) {
                return { institutions: [institution, ...institutions] };
            }
            const next = [...institutions];
            next[idx] = institution;
            return { institutions: next };
        }),

    removeInstitution: (id) =>
        set((state) => ({
            institutions: state.institutions?.filter((i) => i.id !== id) || [],
            totalCount: Math.max(0, state.totalCount - 1),
        })),

    // Departments
    departments: [],
    deptTotalCount: 0,
    deptIsLoading: false,
    deptError: null,

    deptSearchQuery: "",
    deptCurrentPage: 1,
    deptRowsPerPage: 10,

    setDeptSearchQuery: (query) => set({ deptSearchQuery: query, deptCurrentPage: 1 }),
    setDeptCurrentPage: (page) => set({ deptCurrentPage: page }),
    setDeptRowsPerPage: (rows) => set({ deptRowsPerPage: rows, deptCurrentPage: 1 }),

    fetchDepartments: async (institutionId) => {
        const { deptSearchQuery, deptCurrentPage, deptRowsPerPage } = get();
        set({ deptIsLoading: true, deptError: null });
        try {
            const params: DepartmentParams = {
                institution: institutionId,
                page: deptCurrentPage,
                page_size: deptRowsPerPage,
                search: deptSearchQuery || undefined,
            };
            const data = await listDepartments(params);
            set({ departments: data.results, deptTotalCount: data.count });
        } catch (err: any) {
            set({ deptError: err?.message || "Failed to fetch departments" });
        } finally {
            set({ deptIsLoading: false });
        }
    },
}));
