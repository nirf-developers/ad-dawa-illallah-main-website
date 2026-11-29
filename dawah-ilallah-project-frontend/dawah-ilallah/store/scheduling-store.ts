import { create } from "zustand";
import {
    listWeeklyRoutines,
    createWeeklyRoutine,
    updateWeeklyRoutine,
    deleteWeeklyRoutine,
    generateSessionsForRoutine,
    listRoutineSlots,
    createRoutineSlot,
    updateRoutineSlot,
    deleteRoutineSlot,
    listClassSessions,
    createClassSession,
    updateClassSession,
    deleteClassSession,
    WeeklyRoutine,
    RoutineSlot,
    ClassSession,
    SessionParams,
    GenerateSessionsPayload,
    GenerateSessionsResult,
} from "@/lib/api/scheduling";

interface SchedulingStore {
    routines: WeeklyRoutine[];
    isRoutineLoading: boolean;
    routineError: string | null;

    slots: RoutineSlot[];
    isSlotLoading: boolean;

    sessions: ClassSession[];
    totalSessions: number;
    isSessionLoading: boolean;
    sessionError: string | null;

    isGenerating: boolean;

    fetchRoutines: () => Promise<void>;
    getRoutineForTerm: (termId: number) => WeeklyRoutine | undefined;
    createRoutineForTerm: (termId: number, name: string) => Promise<WeeklyRoutine | undefined>;
    setRoutinePublished: (id: number, isPublished: boolean) => Promise<void>;
    removeRoutine: (id: number) => Promise<void>;

    fetchSlots: (weeklyRoutineId: number) => Promise<void>;
    clearSlots: () => void;
    addSlot: (payload: Partial<RoutineSlot>) => Promise<void>;
    editSlot: (id: number, payload: Partial<RoutineSlot>) => Promise<void>;
    removeSlot: (id: number) => Promise<void>;

    fetchSessions: (params: SessionParams) => Promise<void>;
    upsertSession: (session: Partial<ClassSession>) => Promise<void>;
    removeSession: (id: number) => Promise<void>;

    generateFromRoutine: (routineId: number, payload?: GenerateSessionsPayload) => Promise<GenerateSessionsResult | undefined>;
}

export const useSchedulingStore = create<SchedulingStore>((set, get) => ({
    routines: [],
    isRoutineLoading: false,
    routineError: null,

    slots: [],
    isSlotLoading: false,

    sessions: [],
    totalSessions: 0,
    isSessionLoading: false,
    sessionError: null,

    isGenerating: false,

    fetchRoutines: async () => {
        set({ isRoutineLoading: true, routineError: null });
        try {
            const data = await listWeeklyRoutines({ ordering: "-created_at" });
            set({ routines: data?.results || [] });
        } catch (e: any) {
            set({ routineError: e?.message || "Failed to fetch routines" });
        } finally {
            set({ isRoutineLoading: false });
        }
    },

    getRoutineForTerm: (termId) => get().routines.find((r) => r.academic_term === termId),

    createRoutineForTerm: async (termId, name) => {
        set({ isRoutineLoading: true, routineError: null });
        try {
            const routine = await createWeeklyRoutine({ academic_term: termId, name, is_published: false });
            if (routine) set((state) => ({ routines: [...state.routines, routine] }));
            return routine;
        } catch (e: any) {
            set({ routineError: e?.response?.data?.detail || e?.message || "Failed to create routine" });
            throw e;
        } finally {
            set({ isRoutineLoading: false });
        }
    },

    setRoutinePublished: async (id, isPublished) => {
        try {
            const updated = await updateWeeklyRoutine(id, { is_published: isPublished });
            if (updated) {
                set((state) => ({ routines: state.routines.map((r) => (r.id === id ? updated : r)) }));
            }
        } catch (e: any) {
            set({ routineError: e?.message || "Failed to update routine" });
            throw e;
        }
    },

    removeRoutine: async (id) => {
        try {
            await deleteWeeklyRoutine(id);
            set((state) => ({ routines: state.routines.filter((r) => r.id !== id) }));
        } catch (e: any) {
            set({ routineError: e?.message || "Failed to delete routine" });
            throw e;
        }
    },

    fetchSlots: async (weeklyRoutineId) => {
        set({ isSlotLoading: true });
        try {
            const data = await listRoutineSlots({ weekly_routine: weeklyRoutineId, ordering: "weekday,start_time" });
            set({ slots: data?.results || [] });
        } catch (e: any) {
            console.error("Failed to fetch routine slots", e);
        } finally {
            set({ isSlotLoading: false });
        }
    },

    clearSlots: () => set({ slots: [] }),

    addSlot: async (payload) => {
        set({ isSlotLoading: true });
        try {
            const slot = await createRoutineSlot(payload);
            if (slot) set((state) => ({ slots: [...state.slots, slot] }));
        } catch (e: any) {
            throw e;
        } finally {
            set({ isSlotLoading: false });
        }
    },

    editSlot: async (id, payload) => {
        set({ isSlotLoading: true });
        try {
            const slot = await updateRoutineSlot(id, payload);
            if (slot) set((state) => ({ slots: state.slots.map((s) => (s.id === id ? slot : s)) }));
        } catch (e: any) {
            throw e;
        } finally {
            set({ isSlotLoading: false });
        }
    },

    removeSlot: async (id) => {
        set({ isSlotLoading: true });
        try {
            await deleteRoutineSlot(id);
            set((state) => ({ slots: state.slots.filter((s) => s.id !== id) }));
        } catch (e: any) {
            throw e;
        } finally {
            set({ isSlotLoading: false });
        }
    },

    fetchSessions: async (params) => {
        set({ isSessionLoading: true, sessionError: null });
        try {
            const data = await listClassSessions({ page_size: 1000, ordering: "session_date,start_time", ...params });
            set({ sessions: data?.results || [], totalSessions: data?.count || 0 });
        } catch (e: any) {
            set({ sessionError: e?.message || "Failed to fetch sessions" });
        } finally {
            set({ isSessionLoading: false });
        }
    },

    upsertSession: async (session) => {
        set({ isSessionLoading: true });
        try {
            let saved: ClassSession | undefined;
            if (session.id) {
                saved = await updateClassSession(session.id, session);
            } else {
                saved = await createClassSession(session);
            }
            if (saved) {
                set((state) => {
                    const idx = state.sessions.findIndex((s) => s.id === saved!.id);
                    if (idx > -1) {
                        const next = [...state.sessions];
                        next[idx] = saved!;
                        return { sessions: next };
                    }
                    return { sessions: [...state.sessions, saved!] };
                });
            }
        } catch (e: any) {
            throw e;
        } finally {
            set({ isSessionLoading: false });
        }
    },

    removeSession: async (id) => {
        set({ isSessionLoading: true });
        try {
            await deleteClassSession(id);
            set((state) => ({ sessions: state.sessions.filter((s) => s.id !== id) }));
        } catch (e: any) {
            set({ sessionError: e?.message });
            throw e;
        } finally {
            set({ isSessionLoading: false });
        }
    },

    generateFromRoutine: async (routineId, payload) => {
        set({ isGenerating: true, sessionError: null });
        try {
            const result = await generateSessionsForRoutine(routineId, payload);
            return result;
        } catch (e: any) {
            set({ sessionError: e?.response?.data?.non_field_errors?.[0] || e?.response?.data?.detail || e?.message || "Failed to generate sessions" });
            throw e;
        } finally {
            set({ isGenerating: false });
        }
    },
}));
