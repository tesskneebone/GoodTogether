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

interface CropJob {
  file: File;
  previewUrl: string;
}

export function useMediaUploader(userId: string, initial: MediaItem[] = []) {
  const [items, setItems] = useState<MediaItem[]>(initial);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cropQueue, setCropQueue] = useState<CropJob[]>([]);
  const [cropBatchTotal, setCropBatchTotal] = useState(0);
  const supabase = createClient();

  async function uploadItem(
    data: File | Blob,
    kind: "image" | "video",
    ext: string
  ): Promise<MediaItem | null> {
    const path = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const { error: uploadError } = await supabase.storage.from(MEDIA_BUCKET).upload(path, data, {
      cacheControl: "3600",
      contentType: data.type || (kind === "image" ? "image/jpeg" : "video/mp4"),
    });
    if (uploadError) return null;
    const { data: pub } = supabase.storage.from(MEDIA_BUCKET).getPublicUrl(path);
    return { url: pub.publicUrl, type: kind };
  }

  async function addFiles(fileList: FileList | null) {
    const files = Array.from(fileList ?? []);
    if (files.length === 0) return;
    setError(null);

    const remaining = MAX_MEDIA_ITEMS - items.length - cropQueue.length;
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

    const images = valid.filter((f) => mediaKindFor(f) === "image");
    const videos = valid.filter((f) => mediaKindFor(f) === "video");

    if (videos.length > 0) {
      setUploading(true);
      const uploaded = await Promise.all(
        videos.map((file) => uploadItem(file, "video", file.name.split(".").pop() ?? "mp4"))
      );
      setUploading(false);
      const succeeded = uploaded.filter((x): x is MediaItem => x !== null);
      if (succeeded.length < videos.length) setError("Some files failed to upload -- try again.");
      if (succeeded.length > 0) setItems((prev) => [...prev, ...succeeded]);
    }

    if (images.length > 0) {
      const jobs = images.map((file) => ({ file, previewUrl: URL.createObjectURL(file) }));
      setCropBatchTotal((prevTotal) => (cropQueue.length === 0 ? jobs.length : prevTotal + jobs.length));
      setCropQueue((prev) => [...prev, ...jobs]);
    }
  }

  const pendingCrop =
    cropQueue.length > 0
      ? {
          previewUrl: cropQueue[0].previewUrl,
          index: cropBatchTotal - cropQueue.length,
          total: cropBatchTotal,
        }
      : null;

  async function finishCurrentCrop(result: Blob | "original" | "cancel-all") {
    const [current, ...rest] = cropQueue;
    if (!current) return;
    URL.revokeObjectURL(current.previewUrl);

    if (result === "cancel-all") {
      rest.forEach((job) => URL.revokeObjectURL(job.previewUrl));
      setCropQueue([]);
      setCropBatchTotal(0);
      return;
    }

    setCropQueue(rest);
    if (rest.length === 0) setCropBatchTotal(0);

    setUploading(true);
    const data: File | Blob = result === "original" ? current.file : result;
    const ext = result === "original" ? current.file.name.split(".").pop() ?? "jpg" : "jpg";
    const uploaded = await uploadItem(data, "image", ext);
    setUploading(false);

    if (uploaded) {
      setItems((prev) => [...prev, uploaded]);
    } else {
      setError("Some files failed to upload -- try again.");
    }
  }

  function removeAt(index: number) {
    setItems((prev) => prev.filter((_, i) => i !== index));
  }

  function reset(next: MediaItem[] = []) {
    setItems(next);
    setError(null);
  }

  return {
    items,
    uploading,
    error,
    addFiles,
    removeAt,
    reset,
    pendingCrop,
    saveCrop: (blob: Blob) => finishCurrentCrop(blob),
    skipCrop: () => finishCurrentCrop("original"),
    cancelCrop: () => finishCurrentCrop("cancel-all"),
  };
}
