"use client";

import { useCallback, useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { sendHeartbeat, type HeartbeatPayload, type OutlineLesson } from "@/lib/api/learning";
import { learningKeys, patchOutlineProgress } from "@/lib/queries/learning";
import type { TickInfo } from "./video-player";

const HEARTBEAT_EVERY = 15; // seconds of activity between beats
const AUTO_COMPLETE = 0.9;

/**
 * Batches playback/reading time into throttle-friendly heartbeats: one
 * request per ~15s of activity, plus a flush on pause, lesson change and
 * when the 90% mark is crossed (the server marks the lesson complete).
 */
export function useLessonTracker(
  courseId: number,
  lesson: OutlineLesson,
  { onCompleted }: { onCompleted?: () => void } = {}
) {
  const qc = useQueryClient();
  const state = useRef({
    delta: 0,
    sinceSend: 0,
    position: lesson.progress.last_position_seconds,
    duration: 0,
    sentPosition: lesson.progress.last_position_seconds,
    completed: lesson.progress.status === "completed",
    inflight: false,
  });
  const onCompletedRef = useRef(onCompleted);
  useEffect(() => {
    onCompletedRef.current = onCompleted;
  });

  const flush = useCallback(
    (extra?: Partial<HeartbeatPayload>) => {
      const s = state.current;
      const moved = Math.abs(s.position - s.sentPosition) >= 2;
      if (lesson.locked || (!s.delta && !moved && !extra)) return;
      const payload: HeartbeatPayload = {
        content: lesson.id,
        delta_seconds: Math.round(s.delta),
        ...(s.duration > 0
          ? { position_seconds: Math.round(s.position), duration_seconds: Math.round(s.duration) }
          : {}),
        ...extra,
      };
      s.delta = 0;
      s.sinceSend = 0;
      s.sentPosition = s.position;
      s.inflight = true;
      sendHeartbeat(payload)
        .then((row) => {
          patchOutlineProgress(qc, courseId, row);
          if (row.status === "completed" && !s.completed) {
            s.completed = true;
            qc.invalidateQueries({ queryKey: learningKeys.continue });
            onCompletedRef.current?.();
          }
          qc.invalidateQueries({ queryKey: learningKeys.stats });
        })
        .catch(() => undefined) // progress is best-effort; the next beat retries
        .finally(() => {
          s.inflight = false;
        });
    },
    [courseId, lesson.id, lesson.locked, qc]
  );

  /** Media players call this once a second. */
  const onTick = useCallback(
    ({ position, duration, playing }: TickInfo) => {
      const s = state.current;
      s.position = position;
      if (duration > 0) s.duration = duration;
      if (!playing) return;
      s.delta += 1;
      s.sinceSend += 1;
      const crossed = !s.completed && s.duration > 0 && position / s.duration >= AUTO_COMPLETE;
      if ((s.sinceSend >= HEARTBEAT_EVERY || crossed) && !s.inflight) flush();
    },
    [flush]
  );

  const onPause = useCallback(
    ({ position, duration }: TickInfo) => {
      state.current.position = position;
      if (duration > 0) state.current.duration = duration;
      flush();
    },
    [flush]
  );

  /** Reading lessons: credit visible time and report how far the reader scrolled (capped below auto-complete). */
  const onReadTick = useCallback(
    (scrollPercent: number) => {
      const s = state.current;
      if (typeof document !== "undefined" && document.visibilityState !== "visible") return;
      s.delta += 1;
      s.sinceSend += 1;
      if (s.sinceSend >= HEARTBEAT_EVERY * 2 && !s.inflight) {
        flush({ progress_percent: Math.min(80, Math.max(0, Math.round(scrollPercent))) });
      }
    },
    [flush]
  );

  // Flush whatever is left when the lesson changes or the player unmounts.
  useEffect(() => () => flush(), [flush]);

  return { onTick, onPause, onReadTick, flush };
}
