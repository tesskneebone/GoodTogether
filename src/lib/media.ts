// Shared types and helpers for the multi-photo/video attachments on
// logged activities, signups, and saved opportunities. See
// supabase/migrations/019_activity_media.sql for the `media` jsonb
// column this backs, and use-media-uploader.ts for the upload flow.

export interface MediaItem {
  url: string;
  type: "image" | "video";
}

export const MAX_MEDIA_ITEMS = 6;
export const MAX_IMAGE_BYTES = 8 * 1024 * 1024; // 8MB
export const MAX_VIDEO_BYTES = 50 * 1024 * 1024; // 50MB
export const MEDIA_BUCKET = "activity-media";
export const MEDIA_ACCEPT =
  "image/jpeg,image/png,image/webp,image/gif,video/mp4,video/quicktime,video/webm";

export function mediaKindFor(file: File): "image" | "video" | null {
  if (file.type.startsWith("image/")) return "image";
  if (file.type.startsWith("video/")) return "video";
  return null;
}

function isMediaItem(value: unknown): value is MediaItem {
  if (!value || typeof value !== "object") return false;
  const item = value as Record<string, unknown>;
  return (
    typeof item.url === "string" &&
    item.url.length > 0 &&
    (item.type === "image" || item.type === "video")
  );
}

/**
 * Normalizes whatever the `media` jsonb column (or a raw FormData value)
 * holds into a validated, length-capped MediaItem[]. Falls back to the
 * legacy single `photo_url` column when `media` is empty, so rows that
 * predate this feature (or a migration that hasn't run yet) still show
 * their one photo.
 */
export function normalizeMedia(media: unknown, legacyPhotoUrl?: string | null): MediaItem[] {
  const raw = Array.isArray(media) ? media : [];
  const items = raw.filter(isMediaItem).slice(0, MAX_MEDIA_ITEMS);
  if (items.length > 0) return items;
  if (legacyPhotoUrl) return [{ url: legacyPhotoUrl, type: "image" }];
  return [];
}

/** Parses the JSON-encoded `media` field a form submits, for server actions. */
export function parseMediaField(raw: FormDataEntryValue | null): MediaItem[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(String(raw));
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isMediaItem).slice(0, MAX_MEDIA_ITEMS);
  } catch {
    return [];
  }
}
