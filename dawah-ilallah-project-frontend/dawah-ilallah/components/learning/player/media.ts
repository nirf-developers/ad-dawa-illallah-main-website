import type { OutlineLesson } from "@/lib/api/learning";

export type MediaSource =
  | { kind: "youtube"; id: string }
  | { kind: "file"; url: string }
  | { kind: "pdf"; url: string }
  | { kind: "none" };

const YT_PATTERNS = [
  /youtu\.be\/([\w-]{6,})/,
  /youtube(?:-nocookie)?\.com\/(?:embed|shorts|live|v)\/([\w-]{6,})/,
  /youtube\.com\/.*[?&]v=([\w-]{6,})/,
];

export function youtubeId(url: string | null | undefined): string | null {
  if (!url) return null;
  for (const re of YT_PATTERNS) {
    const m = url.match(re);
    if (m) return m[1];
  }
  return null;
}

export function isPdf(url: string | null | undefined) {
  return !!url && /\.pdf($|[?#])/i.test(url);
}

/**
 * Lessons store media two ways: the `videos` app's upload pipeline (a
 * YouTube id on the related Video row), or a URL typed into
 * `CourseContent.file_url` (YouTube link, direct file, or a PDF).
 */
export function lessonMedia(lesson: OutlineLesson): MediaSource {
  if (lesson.video?.youtube_video_id) return { kind: "youtube", id: lesson.video.youtube_video_id };
  const url = lesson.file_url?.trim();
  if (!url) return { kind: "none" };
  const yt = youtubeId(url);
  if (yt) return { kind: "youtube", id: yt };
  if (isPdf(url)) return { kind: "pdf", url };
  if (lesson.content_type === "video" || /\.(mp4|webm|ogg|ogv|mov|m4v|m3u8|mp3|m4a|wav)($|[?#])/i.test(url)) {
    return { kind: "file", url };
  }
  return { kind: "none" };
}

export function formatClock(total: number) {
  const s = Math.max(0, Math.floor(total || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${sec}` : `${m}:${sec}`;
}

/** Links mentioned in a lesson's markdown body, for the Resources tab. */
export function extractLinks(markdown: string | null | undefined): { title: string; url: string }[] {
  if (!markdown) return [];
  const out = new Map<string, string>();
  for (const m of markdown.matchAll(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g)) out.set(m[2], m[1]);
  for (const m of markdown.matchAll(/(?<![(\[])(https?:\/\/[^\s)<>"']+)/g)) if (!out.has(m[1])) out.set(m[1], m[1]);
  return [...out].map(([url, title]) => ({ url, title }));
}
