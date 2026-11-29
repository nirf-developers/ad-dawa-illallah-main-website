import { create } from "zustand";
import {
    listAttendance,
    createAttendance,
    updateAttendance,
    AttendanceRecord,
    AttendanceParams
} from "@/lib/api/attendance";

interface AttendanceStore {
    records: AttendanceRecord[];
    isLoading: boolean;
    error: string | null;

    // We might need to map by student ID for easy access in the grid
    recordsByStudent: Record<number, AttendanceRecord>;

    fetchAttendance: (sessionId: number) => Promise<void>;
    markAttendance: (payload: Partial<AttendanceRecord>) => Promise<void>;
    bulkMarkAttendance: (payloads: Partial<AttendanceRecord>[]) => Promise<void>;
}

export const useAttendanceStore = create<AttendanceStore>((set, get) => ({
    records: [],
    recordsByStudent: {},
    isLoading: false,
    error: null,

    fetchAttendance: async (sessionId) => {
        set({ isLoading: true, error: null });
        try {
            // Fetch all records for this session
            const data = await listAttendance({ class_session: sessionId, page_size: 1000 });
            const records = data?.results || [];

            const recordsByStudent: Record<number, AttendanceRecord> = {};
            records.forEach(r => {
                recordsByStudent[r.student] = r;
            });

            set({ records, recordsByStudent });
        } catch (e: any) {
            set({ error: e?.message || "Failed to fetch attendance" });
        } finally {
            set({ isLoading: false });
        }
    },

    markAttendance: async (payload) => {
        // Optimistic update
        // This is tricky because we might need to create new or update existing.
        // We need to check if we already have a record for this student/session.
        // But payload might not have ID if it's new.
        // We rely on the caller passing ID if known, or we check recordsByStudent.

        const { recordsByStudent } = get();
        const existing = payload.student ? recordsByStudent[payload.student] : null;

        set({ isLoading: true });
        try {
            let result: AttendanceRecord;
            if (existing && existing.id) {
                result = await updateAttendance(existing.id, payload);
            } else {
                result = await createAttendance(payload);
            }

            // Update state
            set((state) => {
                const newRecordsByStudent = { ...state.recordsByStudent, [result.student]: result };
                const newRecords = Object.values(newRecordsByStudent);
                return { records: newRecords, recordsByStudent: newRecordsByStudent };
            });
        } catch (e: any) {
            set({ error: e?.message || "Failed to mark attendance" });
            throw e;
        } finally {
            set({ isLoading: false });
        }
    },

    bulkMarkAttendance: async (payloads) => {
        set({ isLoading: true });
        try {
            // Process in parallel
            await Promise.all(payloads.map(async (p) => {
                const { recordsByStudent } = get();
                const existing = p.student ? recordsByStudent[p.student] : null;
                if (existing && existing.id) {
                    return updateAttendance(existing.id, p);
                } else {
                    return createAttendance(p);
                }
            }));

            // Refetch to be sure of state
            if (payloads.length > 0 && payloads[0].class_session) {
                get().fetchAttendance(payloads[0].class_session);
            }
        } catch (e: any) {
            set({ error: e?.message || "Failed to bulk mark attendance" });
        } finally {
            set({ isLoading: false });
        }
    }
}));
