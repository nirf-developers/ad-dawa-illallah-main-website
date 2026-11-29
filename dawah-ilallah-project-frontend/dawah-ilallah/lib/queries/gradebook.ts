"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
    bulkGrade,
    calculateResults,
    getAssignmentGrading,
    getLeaderboard,
    getLeaderboardPreference,
    getMyBoard,
    getOfferingMatrix,
    listGradebookOfferings,
    publishResults,
    resubmit,
    returnForRevision,
    setLeaderboardPreference,
    type BulkGradeEntry,
    type LeaderboardParams,
} from "@/lib/api/gradebook";

export const gradebookKeys = {
    all: ["gradebook"] as const,
    me: ["gradebook", "me"] as const,
    offerings: ["gradebook", "offerings"] as const,
    matrix: (id: number) => ["gradebook", "matrix", id] as const,
    grading: (id: number) => ["gradebook", "grading", id] as const,
    leaderboard: (p: LeaderboardParams) => ["gradebook", "leaderboard", p] as const,
    preference: ["gradebook", "leaderboard-preference"] as const,
};

export const useMyBoard = (enabled = true) =>
    useQuery({ queryKey: gradebookKeys.me, queryFn: getMyBoard, enabled });

export const useGradebookOfferings = (enabled = true) =>
    useQuery({ queryKey: gradebookKeys.offerings, queryFn: listGradebookOfferings, enabled });

export const useOfferingMatrix = (id: number | null) =>
    useQuery({
        queryKey: gradebookKeys.matrix(id ?? 0),
        queryFn: () => getOfferingMatrix(id as number),
        enabled: id !== null,
    });

export const useAssignmentGrading = (id: number) =>
    useQuery({ queryKey: gradebookKeys.grading(id), queryFn: () => getAssignmentGrading(id) });

export const useLeaderboard = (params: LeaderboardParams, enabled = true) =>
    useQuery({
        queryKey: gradebookKeys.leaderboard(params),
        queryFn: () => getLeaderboard(params),
        enabled,
    });

export const useLeaderboardPreference = (enabled = true) =>
    useQuery({ queryKey: gradebookKeys.preference, queryFn: getLeaderboardPreference, enabled });

export function useSetLeaderboardPreference() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: setLeaderboardPreference,
        onSuccess: (data) => {
            qc.setQueryData(gradebookKeys.preference, data);
            qc.invalidateQueries({ queryKey: ["gradebook", "leaderboard"] });
        },
    });
}

export function useBulkGrade(assignmentId: number) {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: (grades: BulkGradeEntry[]) => bulkGrade(grades),
        onSuccess: () => {
            qc.invalidateQueries({ queryKey: gradebookKeys.grading(assignmentId) });
            qc.invalidateQueries({ queryKey: ["gradebook", "matrix"] });
        },
    });
}

export function useReturnForRevision(assignmentId: number) {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: ({ id, note }: { id: number; note: string }) => returnForRevision(id, note),
        onSuccess: () => qc.invalidateQueries({ queryKey: gradebookKeys.grading(assignmentId) }),
    });
}

export function useResubmit() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: ({ id, ...payload }: { id: number; text_answer?: string; attachment_file_id?: number }) =>
            resubmit(id, payload),
        onSuccess: () => {
            qc.invalidateQueries({ queryKey: ["student", "assignments"] });
            qc.invalidateQueries({ queryKey: gradebookKeys.me });
        },
    });
}

export function useCourseResultActions(offeringId: number) {
    const qc = useQueryClient();
    const done = () => qc.invalidateQueries({ queryKey: gradebookKeys.matrix(offeringId) });
    return {
        calculate: useMutation({ mutationFn: () => calculateResults(offeringId), onSuccess: done }),
        publish: useMutation({ mutationFn: () => publishResults(offeringId), onSuccess: done }),
    };
}
