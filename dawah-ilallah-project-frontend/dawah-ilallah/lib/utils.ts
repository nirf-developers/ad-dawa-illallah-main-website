import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/** Returns the value only if it is a usable image URL (http(s) or root-relative); junk like "string" → undefined. */
export function safeImageSrc(src?: string | null): string | undefined {
  if (!src) return undefined
  const s = src.trim()
  return /^https?:\/\//i.test(s) || s.startsWith("/") ? s : undefined
}
