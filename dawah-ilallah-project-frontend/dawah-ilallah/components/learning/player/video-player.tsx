"use client";

import { useEffect, useImperativeHandle, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ExternalLink, VideoOff } from "lucide-react";

import type { MediaSource } from "./media";

export type PlayerHandle = {
  seek: (seconds: number) => void;
  togglePlay: () => void;
  currentTime: () => number;
  focus: () => void;
};

export type TickInfo = { position: number; duration: number; playing: boolean };

type Props = {
  source: Extract<MediaSource, { kind: "youtube" } | { kind: "file" }>;
  title: string;
  startAt?: number;
  /** Called about once a second with the playhead. */
  onTick: (info: TickInfo) => void;
  /** Called on pause / end so progress can be flushed right away. */
  onPause?: (info: TickInfo) => void;
  onEnded?: () => void;
  ref?: React.Ref<PlayerHandle>;
};

/* ── Minimal YouTube IFrame API typings ── */
type YTPlayer = {
  playVideo(): void;
  pauseVideo(): void;
  seekTo(s: number, allowSeekAhead: boolean): void;
  getCurrentTime(): number;
  getDuration(): number;
  getPlayerState(): number;
  destroy(): void;
  getIframe(): HTMLIFrameElement;
};
type YTNamespace = {
  Player: new (
    el: HTMLElement,
    opts: {
      videoId: string;
      width?: string;
      height?: string;
      playerVars?: Record<string, string | number>;
      events?: {
        onReady?: () => void;
        onStateChange?: (e: { data: number }) => void;
        onError?: () => void;
      };
    }
  ) => YTPlayer;
  PlayerState: { PLAYING: number; PAUSED: number; ENDED: number };
};
declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let ytApi: Promise<YTNamespace> | null = null;
function loadYouTubeApi(): Promise<YTNamespace> {
  if (typeof window === "undefined") return Promise.reject(new Error("no window"));
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (!ytApi) {
    ytApi = new Promise((resolve, reject) => {
      const previous = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        previous?.();
        if (window.YT) resolve(window.YT);
      };
      const s = document.createElement("script");
      s.src = "https://www.youtube.com/iframe_api";
      s.async = true;
      s.onerror = () => {
        ytApi = null;
        reject(new Error("YouTube API failed to load"));
      };
      document.head.appendChild(s);
    });
  }
  return ytApi;
}

function YouTubePlayer({ id, title, startAt = 0, onTick, onPause, onEnded, ref }: Props & { id: string }) {
  const t = useTranslations("learning.player");
  const host = useRef<HTMLDivElement>(null);
  const player = useRef<YTPlayer | null>(null);
  const [failed, setFailed] = useState(false);
  const cb = useRef({ onTick, onPause, onEnded });
  useEffect(() => {
    cb.current = { onTick, onPause, onEnded };
  });

  useImperativeHandle(ref, () => ({
    seek: (s) => {
      player.current?.seekTo(s, true);
      player.current?.playVideo();
    },
    togglePlay: () => {
      const p = player.current;
      if (!p) return;
      if (p.getPlayerState() === 1) p.pauseVideo();
      else p.playVideo();
    },
    currentTime: () => player.current?.getCurrentTime() ?? 0,
    focus: () => player.current?.getIframe()?.focus(),
  }));

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setInterval> | undefined;
    const el = document.createElement("div");
    host.current?.appendChild(el);

    const info = (): TickInfo => {
      const p = player.current;
      return {
        position: p?.getCurrentTime?.() ?? 0,
        duration: p?.getDuration?.() ?? 0,
        playing: p?.getPlayerState?.() === 1,
      };
    };

    loadYouTubeApi()
      .then((YT) => {
        if (cancelled) return;
        player.current = new YT.Player(el, {
          videoId: id,
          width: "100%",
          height: "100%",
          playerVars: { start: Math.floor(startAt), rel: 0, modestbranding: 1, playsinline: 1 },
          events: {
            onReady: () => {
              const iframe = player.current?.getIframe();
              if (iframe) {
                iframe.title = title;
                iframe.className = "absolute inset-0 size-full";
              }
              timer = setInterval(() => cb.current.onTick(info()), 1000);
            },
            onStateChange: (e) => {
              if (e.data === YT.PlayerState.PAUSED) cb.current.onPause?.(info());
              if (e.data === YT.PlayerState.ENDED) {
                cb.current.onPause?.(info());
                cb.current.onEnded?.();
              }
            },
            onError: () => setFailed(true),
          },
        });
      })
      .catch(() => !cancelled && setFailed(true));

    return () => {
      cancelled = true;
      if (timer) clearInterval(timer);
      if (player.current) {
        try {
          cb.current.onPause?.(info());
          player.current.destroy();
        } catch {
          /* already gone */
        }
      }
      player.current = null;
      el.remove();
    };
    // startAt is read once per lesson on purpose; the player is rebuilt only when the video changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  if (failed) {
    return (
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center text-white/80">
        <VideoOff className="size-8" aria-hidden />
        <p className="text-sm">{t("video_error")}</p>
        <a
          href={`https://www.youtube.com/watch?v=${id}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 text-sm font-medium underline underline-offset-4"
        >
          {t("open_on_youtube")} <ExternalLink className="size-3.5" aria-hidden />
        </a>
      </div>
    );
  }
  return <div ref={host} className="absolute inset-0 [&>div]:size-full" />;
}

function FilePlayer({ url, title, startAt = 0, onTick, onPause, onEnded, ref }: Props & { url: string }) {
  const t = useTranslations("learning.player");
  const video = useRef<HTMLVideoElement>(null);
  const [failed, setFailed] = useState(false);
  const cb = useRef({ onTick, onPause, onEnded });
  useEffect(() => {
    cb.current = { onTick, onPause, onEnded };
  });

  useImperativeHandle(ref, () => ({
    seek: (s) => {
      if (!video.current) return;
      video.current.currentTime = s;
      void video.current.play().catch(() => undefined);
    },
    togglePlay: () => {
      const v = video.current;
      if (!v) return;
      if (v.paused) void v.play().catch(() => undefined);
      else v.pause();
    },
    currentTime: () => video.current?.currentTime ?? 0,
    focus: () => video.current?.focus(),
  }));

  useEffect(() => {
    const v = video.current;
    if (!v) return;
    const info = (): TickInfo => ({
      position: v.currentTime,
      duration: Number.isFinite(v.duration) ? v.duration : 0,
      playing: !v.paused && !v.ended,
    });
    const timer = setInterval(() => cb.current.onTick(info()), 1000);
    const pause = () => cb.current.onPause?.(info());
    const ended = () => cb.current.onEnded?.();
    v.addEventListener("pause", pause);
    v.addEventListener("ended", ended);
    return () => {
      clearInterval(timer);
      v.removeEventListener("pause", pause);
      v.removeEventListener("ended", ended);
      cb.current.onPause?.(info());
    };
  }, []);

  if (failed) {
    return (
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center text-white/80">
        <VideoOff className="size-8" aria-hidden />
        <p className="text-sm">{t("video_error")}</p>
        <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-sm font-medium underline underline-offset-4">
          {t("open_file")} <ExternalLink className="size-3.5" aria-hidden />
        </a>
      </div>
    );
  }

  return (
    <video
      ref={video}
      src={url}
      title={title}
      controls
      playsInline
      preload="metadata"
      className="absolute inset-0 size-full bg-black"
      onLoadedMetadata={(e) => {
        if (startAt > 0 && startAt < (e.currentTarget.duration || Infinity) - 3) e.currentTarget.currentTime = startAt;
      }}
      onError={() => setFailed(true)}
    />
  );
}

export function VideoPlayer(props: Props) {
  return (
    <div className="relative size-full bg-black">
      {props.source.kind === "youtube" ? (
        <YouTubePlayer key={props.source.id} id={props.source.id} {...props} />
      ) : (
        <FilePlayer key={props.source.url} url={props.source.url} {...props} />
      )}
    </div>
  );
}
