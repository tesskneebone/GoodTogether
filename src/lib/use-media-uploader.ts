"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import {
  MAX_IMAGE_BYTES,
  MAX_MEDIA_ITEMS,
  MAX_VIDEO_BYTES,
  MEDIA_BUCKET,
  mediaKindFor,
  type MediaItem,
} from "@/lib/media";

/**
 * Shared upload logic for the "photos & videos" picker on both the log
 * -activity form and the edit-entry modal. Each caller renders its own
 * markup (they use different design systems) but shares this for
 * validating, uploading to Supabase storage, and tracking the list.
 */
export function useMediaUploader(userId: string, initial: MediaItem[] = []) {
  const [items, setItems] = useState<MediaItem[]>(initial);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const supabase = createClient();

  async function addFiles(fileList: FileList | null) {
    const files = Array.from(fileList ?? []);
    if (files.length === 0) return;
    setError(null);

    const remaining = MAX_MEDIA_ITEMS - items.length;
    if (remaining <= 0) {
      setError(`You can add up to ${MAX_MEDIA_ITEMS} photos/videos per entry.`);
      return;
    }

    const valid: File[] = [];
    let rejectedType = false;
    let rejectedSize: "image" | "video" | null = null;
    for (const file of files.slice(0, remaining)) {
      const kind = mediaKindFor(file);
      if (!kind) {
        rejectedType = true;
        continue;
      }
      const limit = kind === "image" ? MAX_IMAGE_BYTES : MAX_VIDEO_BYTES;
      if (file.size > limit) {
        rejectedSize = kind;
        continue;
      }
      valid.push(file);
    }
    if (rejectedSize) {
      setError(rejectedSize === "image" ? "Photos must be under 8MB." : "Videos must be under 50MB.");
    } else if (rejectedType) {
      setError("Only photos and videos are supported.");
    }
    if (valid.length === 0) return;

    setUploading(true);
    const uploaded = await Promise.all(
      valid.map(async (file) => {
        const kind = mediaKindFor(file)!;
        const ext = file.name.split(".").pop() ?? (kind === "image" ? "jpg" : "mp4");
        const path = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
        const { error: uploadError } = await supabase.storage
          .from(MEDIA_BUCKET)
          .upload(path, file, { cacheControl: "3600" });
        if (uploadError) return null;
        const { data } = supabase.storage.from(MEDIA_BUCKET).getPublicUrl(path);
        return { url: data.publicUrl, type: kind } satisfies MediaItem;
      })
    );
    setUploading(false);

    const succeeded = uploaded.filter((x): x is MediaItem => x !== null);
    if (succeeded.length < valid.length) {
      setError("Some files failed to upload -- try again.");
    }
    if (succeeded.length > 0) {
      setItems((prev) => [...prev, ...succeeded]);
    }
  }

  function removeAt(index: number) {
    setItems((prev) => prev.filter((_, i) => i !== index));
  }

  function reset(next: MediaItem[] = []) {
    setItems(next);
    setError(null);
  }

  return { items, uploading, error, addFiles, removeAt, reset };
}
