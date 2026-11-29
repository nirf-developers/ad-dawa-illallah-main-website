import { create } from "zustand";
import {
    listModules,
    createModule,
    updateModule,
    deleteModule,
    listContents,
    createContent,
    updateContent,
    deleteContent,
    CourseModule,
    CourseContent
} from "@/lib/api/course-modules";

interface CourseContentStore {
    modules: CourseModule[];
    isLoading: boolean;
    error: string | null;

    currentCourseId: number | null;

    // Actions
    setModules: (modules: CourseModule[]) => void;
    setCurrentCourseId: (id: number | null) => void;

    fetchModules: (courseId: number) => Promise<void>;
    addModule: (module: Partial<CourseModule>) => Promise<void>;
    editModule: (id: number, module: Partial<CourseModule>) => Promise<void>;
    removeModule: (id: number) => Promise<void>;

    // Content Actions usually happen within the context of a module, 
    // but we might need to update the module's content list locally
    addContent: (moduleId: number, content: Partial<CourseContent>) => Promise<void>;
    editContent: (moduleId: number, contentId: number, content: Partial<CourseContent>) => Promise<void>;
    removeContent: (moduleId: number, contentId: number) => Promise<void>;

    // Reorder Helper (Optimistic)
    // reorderModules: (newOrder: CourseModule[]) => void;
}

export const useCourseContentStore = create<CourseContentStore>((set, get) => ({
    modules: [],
    isLoading: false,
    error: null,
    currentCourseId: null,

    setModules: (modules) => set({ modules }),
    setCurrentCourseId: (id) => set({ currentCourseId: id }),

    fetchModules: async (courseId) => {
        set({ isLoading: true, error: null, currentCourseId: courseId });
        try {
            const data = await listModules({ course: courseId, ordering: "order" });

            // Handle pagination if API returns { results: [], count: ... }
            const modulesList = Array.isArray(data) ? data : (data as any)?.results || [];

            set({ modules: modulesList });
        } catch (e: any) {
            set({ error: e?.message || "Failed to fetch modules" });
        } finally {
            set({ isLoading: false });
        }
    },

    addModule: async (payload) => {
        set({ isLoading: true });
        try {
            const newModule = await createModule(payload);
            set((state) => ({ modules: [...state.modules, newModule] }));
        } catch (e: any) {
            set({ error: e?.message || "Failed to create module" });
            throw e;
        } finally {
            set({ isLoading: false });
        }
    },

    editModule: async (id, payload) => {
        set({ isLoading: true });
        try {
            const updated = await updateModule(id, payload);
            set((state) => ({
                modules: state.modules.map((m) => m.id === id ? { ...m, ...updated } : m)
            }));
        } catch (e: any) {
            set({ error: e?.message || "Failed to update module" });
            throw e;
        } finally {
            set({ isLoading: false });
        }
    },

    removeModule: async (id) => {
        set({ isLoading: true });
        try {
            await deleteModule(id);
            set((state) => ({
                modules: state.modules.filter((m) => m.id !== id)
            }));
        } catch (e: any) {
            set({ error: e?.message || "Failed to delete module" });
        } finally {
            set({ isLoading: false });
        }
    },

    addContent: async (moduleId, payload) => {
        set({ isLoading: true });
        try {
            const newContent = await createContent({ ...payload, module: moduleId });
            // We need to find the module and append content
            set((state) => ({
                modules: state.modules.map((m) => {
                    if (m.id === moduleId) {
                        // If contents are not loaded, we might just append? 
                        // Or if we rely on "contents" array existing.
                        const currentContents = m.contents || [];
                        return { ...m, contents: [...currentContents, newContent], contents_count: (m.contents_count || 0) + 1 };
                    }
                    return m;
                })
            }));
        } catch (e: any) {
            set({ error: e?.message || "Failed to create content" });
            throw e;
        } finally {
            set({ isLoading: false });
        }
    },

    editContent: async (moduleId, contentId, payload) => {
        set({ isLoading: true });
        try {
            const updated = await updateContent(contentId, payload);
            set((state) => ({
                modules: state.modules.map((m) => {
                    if (m.id === moduleId) {
                        return {
                            ...m,
                            contents: m.contents?.map((c) => c.id === contentId ? { ...c, ...updated } : c) || []
                        };
                    }
                    return m;
                })
            }));
        } catch (e: any) {
            set({ error: e?.message || "Failed to update content" });
            throw e;
        } finally {
            set({ isLoading: false });
        }
    },

    removeContent: async (moduleId, contentId) => {
        set({ isLoading: true });
        try {
            await deleteContent(contentId);
            set((state) => ({
                modules: state.modules.map((m) => {
                    if (m.id === moduleId) {
                        return {
                            ...m,
                            contents: m.contents?.filter((c) => c.id !== contentId) || [],
                            contents_count: Math.max(0, (m.contents_count || 0) - 1)
                        };
                    }
                    return m;
                })
            }));
        } catch (e: any) {
            set({ error: e?.message || "Failed to delete content" });
        } finally {
            set({ isLoading: false });
        }
    }
}));
