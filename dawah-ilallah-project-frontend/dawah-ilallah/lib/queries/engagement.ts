"use client";

import { useEffect, useState } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  acceptAnswer, createAnnouncement, createAnswer, createQuestion, createReview, deleteAnnouncement,
  deleteAnswer, deleteNotification, deleteQuestion, deleteReview, getAnnouncementTargets, getMyReview,
  getPreferences, getReviewSummary, getUnreadCount, hideAnswer, hideQuestion, hideReview, listAnnouncements,
  listNotifications, listQuestions, listReviews, markAllAnnouncementsSeen, markAllNotificationsRead, markAnnouncementSeen,
  markNotificationRead, markNotificationUnread, toggleAnswerUpvote, toggleQuestionUpvote, updateAnnouncement,
  updateAnswer, updatePreferences, updateQuestion, updateReview,
  type AnnouncementFilters, type AnnouncementInput, type NotificationFilters, type QAOrdering,
} from "@/lib/api/engagement";

export const engagementKeys = {
  all: ["engagement"] as const,
  notifications: ["engagement", "notifications"] as const,
  notificationList: (f: NotificationFilters) => ["engagement", "notifications", "list", f] as const,
  unreadCount: ["engagement", "notifications", "unread-count"] as const,
  preferences: ["engagement", "preferences"] as const,
  announcements: ["engagement", "announcements"] as const,
  announcementList: (f: AnnouncementFilters) => ["engagement", "announcements", "list", f] as const,
  announcementTargets: ["engagement", "announcements", "targets"] as const,
  questions: (contentId: number) => ["engagement", "questions", contentId] as const,
  questionList: (contentId: number, ordering: QAOrdering) => ["engagement", "questions", contentId, ordering] as const,
  reviews: (courseId: number) => ["engagement", "reviews", courseId] as const,
  reviewList: (courseId: number, page: number, rating?: number) =>
    ["engagement", "reviews", courseId, "list", page, rating ?? 0] as const,
  reviewSummary: (courseId: number) => ["engagement", "reviews", courseId, "summary"] as const,
  myReview: (courseId: number) => ["engagement", "reviews", courseId, "mine"] as const,
};

/** true while the browser tab is visible - used to pause polling. */
function usePageVisible() {
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    if (typeof document === "undefined") return;
    const update = () => setVisible(document.visibilityState !== "hidden");
    update();
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  }, []);
  return visible;
}

/* ── Notifications ─────────────────────────────────────────────────────── */

export function useUnreadCount(enabled = true) {
  const visible = usePageVisible();
  return useQuery({
    queryKey: engagementKeys.unreadCount,
    queryFn: getUnreadCount,
    enabled,
    refetchInterval: visible ? 60_000 : false,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
    staleTime: 30_000,
  });
}

export function useNotifications(f: NotificationFilters, enabled = true) {
  return useQuery({
    queryKey: engagementKeys.notificationList(f),
    queryFn: () => listNotifications(f),
    enabled,
    placeholderData: keepPreviousData,
  });
}

function useInvalidateNotifications() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: engagementKeys.notifications });
}

export function useMarkNotificationRead() {
  const invalidate = useInvalidateNotifications();
  return useMutation({ mutationFn: markNotificationRead, onSuccess: invalidate });
}

export function useMarkNotificationUnread() {
  const invalidate = useInvalidateNotifications();
  return useMutation({ mutationFn: markNotificationUnread, onSuccess: invalidate });
}

export function useMarkAllNotificationsRead() {
  const invalidate = useInvalidateNotifications();
  return useMutation({ mutationFn: markAllNotificationsRead, onSuccess: invalidate });
}

export function useDeleteNotification() {
  const invalidate = useInvalidateNotifications();
  return useMutation({ mutationFn: deleteNotification, onSuccess: invalidate });
}

export function usePreferences() {
  return useQuery({ queryKey: engagementKeys.preferences, queryFn: getPreferences });
}

export function useUpdatePreferences() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: updatePreferences,
    onSuccess: (data) => qc.setQueryData(engagementKeys.preferences, data),
  });
}

/* ── Announcements ─────────────────────────────────────────────────────── */

export function useAnnouncements(f: AnnouncementFilters = {}, enabled = true) {
  return useQuery({
    queryKey: engagementKeys.announcementList(f),
    queryFn: () => listAnnouncements(f),
    enabled,
    placeholderData: keepPreviousData,
  });
}

export function useAnnouncementTargets(enabled = true) {
  return useQuery({
    queryKey: engagementKeys.announcementTargets,
    queryFn: getAnnouncementTargets,
    enabled,
    staleTime: 5 * 60_000,
  });
}

function useInvalidateAnnouncements() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: engagementKeys.announcements });
}

export function useCreateAnnouncement() {
  const invalidate = useInvalidateAnnouncements();
  return useMutation({ mutationFn: (input: AnnouncementInput) => createAnnouncement(input), onSuccess: invalidate });
}

export function useUpdateAnnouncement() {
  const invalidate = useInvalidateAnnouncements();
  return useMutation({
    mutationFn: ({ id, input }: { id: number; input: Partial<AnnouncementInput> }) => updateAnnouncement(id, input),
    onSuccess: invalidate,
  });
}

export function useDeleteAnnouncement() {
  const invalidate = useInvalidateAnnouncements();
  return useMutation({ mutationFn: deleteAnnouncement, onSuccess: invalidate });
}

export function useMarkAnnouncementSeen() {
  const invalidate = useInvalidateAnnouncements();
  return useMutation({ mutationFn: markAnnouncementSeen, onSuccess: invalidate });
}

export function useMarkAllAnnouncementsSeen() {
  const invalidate = useInvalidateAnnouncements();
  return useMutation({ mutationFn: markAllAnnouncementsSeen, onSuccess: invalidate });
}

/* ── Lesson Q&A ────────────────────────────────────────────────────────── */

export function useQuestions(contentId: number, ordering: QAOrdering) {
  return useQuery({
    queryKey: engagementKeys.questionList(contentId, ordering),
    queryFn: () => listQuestions(contentId, ordering),
    enabled: Number.isFinite(contentId) && contentId > 0,
    placeholderData: keepPreviousData,
    retry: (count, err) => {
      const status = (err as { response?: { status?: number } })?.response?.status;
      return status !== 403 && status !== 404 && count < 2;
    },
  });
}

export function useQAMutations(contentId: number) {
  const qc = useQueryClient();
  const onSuccess = () => qc.invalidateQueries({ queryKey: engagementKeys.questions(contentId) });
  return {
    ask: useMutation({ mutationFn: createQuestion, onSuccess }),
    editQuestion: useMutation({
      mutationFn: ({ id, title, body }: { id: number; title: string; body: string }) =>
        updateQuestion(id, { title, body }),
      onSuccess,
    }),
    deleteQuestion: useMutation({ mutationFn: deleteQuestion, onSuccess }),
    upvoteQuestion: useMutation({ mutationFn: toggleQuestionUpvote, onSuccess }),
    hideQuestion: useMutation({
      mutationFn: ({ id, hidden }: { id: number; hidden: boolean }) => hideQuestion(id, hidden),
      onSuccess,
    }),
    accept: useMutation({
      mutationFn: ({ questionId, answerId }: { questionId: number; answerId: number | null }) =>
        acceptAnswer(questionId, answerId),
      onSuccess,
    }),
    answer: useMutation({ mutationFn: createAnswer, onSuccess }),
    editAnswer: useMutation({
      mutationFn: ({ id, body }: { id: number; body: string }) => updateAnswer(id, body),
      onSuccess,
    }),
    deleteAnswer: useMutation({ mutationFn: deleteAnswer, onSuccess }),
    upvoteAnswer: useMutation({ mutationFn: toggleAnswerUpvote, onSuccess }),
    hideAnswer: useMutation({
      mutationFn: ({ id, hidden }: { id: number; hidden: boolean }) => hideAnswer(id, hidden),
      onSuccess,
    }),
  };
}

/* ── Reviews ───────────────────────────────────────────────────────────── */

export function useReviewSummary(courseId: number) {
  return useQuery({
    queryKey: engagementKeys.reviewSummary(courseId),
    queryFn: () => getReviewSummary(courseId),
    enabled: courseId > 0,
  });
}

export function useReviews(courseId: number, page: number, rating?: number) {
  return useQuery({
    queryKey: engagementKeys.reviewList(courseId, page, rating),
    queryFn: () => listReviews(courseId, { page, rating }),
    enabled: courseId > 0,
    placeholderData: keepPreviousData,
  });
}

export function useMyReview(courseId: number, enabled: boolean) {
  return useQuery({
    queryKey: engagementKeys.myReview(courseId),
    queryFn: () => getMyReview(courseId),
    enabled: enabled && courseId > 0,
    retry: false,
  });
}

export function useReviewMutations(courseId: number) {
  const qc = useQueryClient();
  const onSuccess = () => qc.invalidateQueries({ queryKey: engagementKeys.reviews(courseId) });
  return {
    create: useMutation({
      mutationFn: (input: { rating: number; text: string }) => createReview({ course: courseId, ...input }),
      onSuccess,
    }),
    update: useMutation({
      mutationFn: ({ id, rating, text }: { id: number; rating: number; text: string }) =>
        updateReview(id, { rating, text }),
      onSuccess,
    }),
    remove: useMutation({ mutationFn: deleteReview, onSuccess }),
    hide: useMutation({
      mutationFn: ({ id, hidden }: { id: number; hidden: boolean }) => hideReview(id, hidden),
      onSuccess,
    }),
  };
}
