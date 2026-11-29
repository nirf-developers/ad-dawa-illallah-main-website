"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import * as api from "@/lib/api/catalog";
import type { Params } from "@/lib/api/catalog";

export const catalogKeys = {
  all: ["catalog"] as const,
  listings: (p?: Params) => ["catalog", "listings", p ?? {}] as const,
  listing: (slug: string) => ["catalog", "listing", slug] as const,
  facets: ["catalog", "facets"] as const,
  instructions: ["catalog", "payment-instructions"] as const,
  requests: (p?: Params) => ["catalog", "requests", p ?? {}] as const,
  requestSummary: ["catalog", "requests", "summary"] as const,
  payments: (p?: Params) => ["catalog", "payments", p ?? {}] as const,
  paymentSummary: (p?: Params) => ["catalog", "payments", "summary", p ?? {}] as const,
  receipt: (id: number) => ["catalog", "receipt", id] as const,
  manageListings: ["catalog", "manage", "listings"] as const,
  courseOptions: ["catalog", "manage", "course-options"] as const,
  coupons: ["catalog", "coupons"] as const,
  publicCourses: ["catalog", "public-courses"] as const,
};

/* Public */
export const useListings = (params?: Params) =>
  useQuery({ queryKey: catalogKeys.listings(params), queryFn: () => api.listListings(params), placeholderData: keepPreviousData });
export const useListing = (slug: string | null) =>
  useQuery({ queryKey: catalogKeys.listing(slug ?? ""), queryFn: () => api.getListing(slug!), enabled: Boolean(slug) });
export const useFacets = () => useQuery({ queryKey: catalogKeys.facets, queryFn: api.getFacets, staleTime: 5 * 60_000 });

/* Student */
export const usePaymentInstructions = (enabled = true) =>
  useQuery({ queryKey: catalogKeys.instructions, queryFn: () => api.listPaymentInstructions(), enabled });
export const useRequests = (params?: Params, enabled = true) =>
  useQuery({
    queryKey: catalogKeys.requests(params),
    queryFn: () => api.listRequests(params),
    enabled,
    placeholderData: keepPreviousData,
  });
/** One request, refreshed by the same invalidation as the lists (key lives under ["catalog", "requests"]). */
export const useRequestDetail = (id: number | null) =>
  useQuery({ queryKey: ["catalog", "requests", "detail", id ?? 0], queryFn: () => api.getRequest(id!), enabled: Boolean(id) });
export const useRequestSummary = (enabled = true) =>
  useQuery({ queryKey: catalogKeys.requestSummary, queryFn: api.getRequestSummary, enabled });
export const useReceipt = (paymentId: number | null) =>
  useQuery({ queryKey: catalogKeys.receipt(paymentId ?? 0), queryFn: () => api.getReceipt(paymentId!), enabled: Boolean(paymentId) });

/** Invalidate everything enrollment/payment related after a mutation. */
function useInvalidateCatalog() {
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: ["catalog", "requests"] });
    qc.invalidateQueries({ queryKey: ["catalog", "payments"] });
    qc.invalidateQueries({ queryKey: ["catalog", "listing"] });
    qc.invalidateQueries({ queryKey: ["me"] });
  };
}

export function useApply() {
  const done = useInvalidateCatalog();
  return useMutation({ mutationFn: api.applyForCourse, onSuccess: done });
}
export function useCancelRequest() {
  const done = useInvalidateCatalog();
  return useMutation({ mutationFn: api.cancelRequest, onSuccess: done });
}
export function useSubmitPayment() {
  const done = useInvalidateCatalog();
  return useMutation({
    mutationFn: ({ id, body }: { id: number; body: api.PaymentSubmit }) => api.submitPayment(id, body),
    onSuccess: done,
  });
}

/* Staff */
export const usePayments = (params?: Params, enabled = true) =>
  useQuery({
    queryKey: catalogKeys.payments(params),
    queryFn: () => api.listPayments(params),
    enabled,
    placeholderData: keepPreviousData,
  });
export const usePaymentSummary = (params?: Params, enabled = true) =>
  useQuery({ queryKey: catalogKeys.paymentSummary(params), queryFn: () => api.getPaymentSummary(params), enabled });

export function useApproveRequest() {
  const done = useInvalidateCatalog();
  return useMutation({
    mutationFn: ({ id, reason }: { id: number; reason?: string }) => api.approveRequest(id, reason),
    onSuccess: done,
  });
}
export function useRejectRequest() {
  const done = useInvalidateCatalog();
  return useMutation({
    mutationFn: ({ id, reason }: { id: number; reason?: string }) => api.rejectRequest(id, reason),
    onSuccess: done,
  });
}
export function useBulkApprove() {
  const done = useInvalidateCatalog();
  return useMutation({ mutationFn: api.bulkApprove, onSuccess: done });
}
export function useVerifyPayment() {
  const done = useInvalidateCatalog();
  return useMutation({ mutationFn: api.verifyPayment, onSuccess: done });
}
export function useRejectPayment() {
  const done = useInvalidateCatalog();
  return useMutation({
    mutationFn: ({ id, reason }: { id: number; reason?: string }) => api.rejectPayment(id, reason),
    onSuccess: done,
  });
}
export function useRecordPayment() {
  const done = useInvalidateCatalog();
  return useMutation({ mutationFn: api.recordPayment, onSuccess: done });
}

/* Catalog management */
export const useManageListings = (enabled = true) =>
  useQuery({ queryKey: catalogKeys.manageListings, queryFn: () => api.listManageListings(), enabled });
export const useCourseOptions = (enabled = true) =>
  useQuery({ queryKey: catalogKeys.courseOptions, queryFn: api.listCourseOptions, enabled });
export const useCoupons = (enabled = true) =>
  useQuery({ queryKey: catalogKeys.coupons, queryFn: api.listCoupons, enabled });
export const usePublicCourses = (enabled = true) =>
  useQuery({ queryKey: catalogKeys.publicCourses, queryFn: () => api.listPublicCourses(), enabled });

function useManageMutation<TArg, TRes>(fn: (arg: TArg) => Promise<TRes>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => qc.invalidateQueries({ queryKey: catalogKeys.all }),
  });
}
export const useSaveListing = () => useManageMutation(api.saveListing);
export const useDeleteListing = () => useManageMutation(api.deleteListing);
export const useSaveCoupon = () => useManageMutation(api.saveCoupon);
export const useDeleteCoupon = () => useManageMutation(api.deleteCoupon);
export const useSaveInstruction = () => useManageMutation(api.savePaymentInstruction);
export const useDeleteInstruction = () => useManageMutation(api.deletePaymentInstruction);
export const useSavePublicCourse = () => useManageMutation(api.savePublicCourse);
export const useDeletePublicCourse = () => useManageMutation(api.deletePublicCourse);
