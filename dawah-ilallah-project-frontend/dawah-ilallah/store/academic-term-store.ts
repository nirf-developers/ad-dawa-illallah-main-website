import { create } from "zustand";
export type { AcademicTerm, AcademicTermParams } from "@/lib/api/academic-terms";
import { listAcademicTerms, deleteAcademicTerm, partialUpdateAcademicTerm, AcademicTerm, AcademicTermParams } from "@/lib/api/academic-terms";

interface AcademicTermStore {
    terms: AcademicTerm[];
    totalCount: number;
    isLoading: boolean;
    error: string | null;

    searchQuery: string;
    sortField: keyof AcademicTerm;
    sortOrder: "asc" | "desc";
    currentPage: number;
    rowsPerPage: number;

    setTerms: (terms: AcademicTerm[]) => void;
    setTotalCount: (count: number) => void;
    setIsLoading: (loading: boolean) => void;
    setError: (error: string | null) => void;

    setSearchQuery: (query: string) => void;
    setSortField: (field: keyof AcademicTerm) => void;
    setSortOrder: (order: "asc" | "desc") => void;
    setCurrentPage: (page: number) => void;
    setRowsPerPage: (rows: number) => void;

    fetchTerms: () => Promise<void>;
    upsertTerm: (term: AcademicTerm) => void;
    removeTerm: (id: number) => void;
    setAsCurrent: (id: number) => Promise<void>;
}

export const useAcademicTermStore = create<AcademicTermStore>((set, get) => ({
    terms: [],
    totalCount: 0,
    isLoading: false,
    error: null,

    searchQuery: "",
    sortField: "start_date",
    sortOrder: "desc",
    currentPage: 1,
    rowsPerPage: 10,

    setTerms: (terms) => set({ terms }),
    setTotalCount: (totalCount) => set({ totalCount }),
    setIsLoading: (isLoading) => set({ isLoading }),
    setError: (error) => set({ error }),

    setSearchQuery: (query) => set({ searchQuery: query, currentPage: 1 }),
    setSortField: (field) => set({ sortField: field }),
    setSortOrder: (order) => set({ sortOrder: order }),
    setCurrentPage: (page) => set({ currentPage: page }),
    setRowsPerPage: (rows) => set({ rowsPerPage: rows, currentPage: 1 }),

    fetchTerms: async () => {
        const { searchQuery, sortField, sortOrder, currentPage, rowsPerPage } = get();
        set({ isLoading: true, error: null });
        try {
            const params: AcademicTermParams = {
                page: currentPage,
                page_size: rowsPerPage,
                search: searchQuery || undefined,
                ordering: `${sortOrder === "desc" ? "-" : ""}${sortField}`,
            };
            const data = await listAcademicTerms(params);
            set({ terms: data.results, totalCount: data.count });
        } catch (err: any) {
            set({ error: err.message || "Failed to fetch academic terms" });
        } finally {
            set({ isLoading: false });
        }
    },

    upsertTerm: (term) =>
        set((state) => {
            const idx = state.terms.findIndex((t) => t.id === term.id);
            if (idx === -1) {
                // If it's a new term and we are setting it as current, we might need to refresh anyway
                // but for now let's just add it or replace it.
                if (term.is_current) {
                    // Unset current status from others if this one is current
                    const updatedTerms = state.terms.map(t => ({ ...t, is_current: false }));
                    return { terms: [term, ...updatedTerms] };
                }
                return { terms: [term, ...state.terms] };
            }

            let next = [...state.terms];
            if (term.is_current) {
                next = next.map(t => ({ ...t, is_current: t.id === term.id }));
            } else {
                next[idx] = term;
            }
            return { terms: next };
        }),

    removeTerm: (id) =>
        set((state) => ({
            terms: state.terms.filter((t) => t.id !== id),
            totalCount: Math.max(0, state.totalCount - 1),
        })),

    setAsCurrent: async (id: number) => {
        set({ isLoading: true, error: null });
        try {
            const updatedTerm = await partialUpdateAcademicTerm(id, { is_current: true });
            // The backend should handle unsetting other terms as current.
            // We should probably just refresh the list to be safe, or update client state.
            set((state) => ({
                terms: state.terms.map((t) => ({
                    ...t,
                    is_current: t.id === id,
                })),
            }));
        } catch (err: any) {
            set({ error: err.message || "Failed to set term as current" });
        } finally {
            set({ isLoading: false });
        }
    },
}));
