"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";

import {
  getAnalyticsOverview,
  getAuditLogFacets,
  getGradingQueue,
  getRoster,
  getTeachingOverview,
  listAuditLogs,
  type AuditLogParams,
  type GradingQueueParams,
  type OverviewParams,
} from "@/lib/api/analytics";

/** Query keys in one place so grading / attendance mutations elsewhere can invalidate them. */
export const analyticsKeys = {
  all: ["analytics"] as const,
  teaching: (all: boolean) => ["analytics", "teaching", { all }] as const,
  roster: (offeringId: number | string) => ["analytics", "roster", String(offeringId)] as const,
  gradingQueue: (params: GradingQueueParams) => ["analytics", "grading-queue", params] as const,
  overview: (params: OverviewParams) => ["analytics", "overview", params] as const,
  auditLogs: (params: AuditLogParams) => ["analytics", "audit-logs", params] as const,
  auditFacets: ["analytics", "audit-logs", "facets"] as const,
};

export function useTeachingOverview(all = false, enabled = true) {
  return useQuery({
    queryKey: analyticsKeys.teaching(all),
    queryFn: () => getTeachingOverview({ all }),
    enabled,
    staleTime: 60_000,
  });
}

export function useRoster(offeringId: number | string) {
  return useQuery({
    queryKey: analyticsKeys.roster(offeringId),
    queryFn: () => getRoster(offeringId),
    staleTime: 60_000,
  });
}

export function useGradingQueue(params: GradingQueueParams, enabled = true) {
  return useQuery({
    queryKey: analyticsKeys.gradingQueue(params),
    queryFn: () => getGradingQueue(params),
    enabled,
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  });
}

export function useAnalyticsOverview(params: OverviewParams, enabled = true) {
  return useQuery({
    queryKey: analyticsKeys.overview(params),
    queryFn: () => getAnalyticsOverview(params),
    enabled,
    placeholderData: keepPreviousData,
    staleTime: 5 * 60_000,
  });
}

export function useAuditLogs(params: AuditLogParams) {
  return useQuery({
    queryKey: analyticsKeys.auditLogs(params),
    queryFn: () => listAuditLogs(params),
    placeholderData: keepPreviousData,
  });
}

export function useAuditLogFacets() {
  return useQuery({
    queryKey: analyticsKeys.auditFacets,
    queryFn: getAuditLogFacets,
    staleTime: 5 * 60_000,
  });
}
