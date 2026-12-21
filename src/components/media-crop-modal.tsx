"use client";

import { useRef, useState } from "react";
import { ReactCrop, type Crop, type PixelCrop as LibPixelCrop } from "react-image-crop";
import "react-image-crop/dist/ReactCrop.css";
import { cropImageToBlob, type PixelCrop } from "@/lib/crop-image";

/**
 * A free-form crop step shown for each photo as it's added to an activity
 * entry (videos skip this). Unlike the avatar cropper, there's no fixed
 * aspect ratio -- the crop box starts covering the whole photo, and the
 * user can drag its corners/edges to any shape, or just use the photo
 * as-is.
 */
export function MediaCropModal({
  imageSrc,
  index,
  total,
  onCancelAll,
  onSkip,
  onSave,
}: {
  imageSrc: string;
  index: number;
  total: number;
  onCancelAll: () => void;
  onSkip: () => void;
  onSave: (blob: Blob) => void;
}) {
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [crop, setCrop] = useState<Crop>({ unit: "%", x: 0, y: 0, width: 100, height: 100 });
  const [completedCrop, setCompletedCrop] = useState<LibPixelCrop | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function handleImageLoad(e: React.SyntheticEvent<HTMLImageElement>) {
    const { width, height } = e.currentTarget;
    setCompletedCrop({ unit: "px", x: 0, y: 0, width, height });
  }

  async function handleSave() {
    const img = imgRef.current;
    if (!img || !completedCrop || completedCrop.width === 0 || completedCrop.height === 0) {
      onSkip();
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const scaleX = img.naturalWidth / img.width;
      const scaleY = img.naturalHeight / img.height;
      const pixelCrop: PixelCrop = {
        x: completedCrop.x * scaleX,
        y: completedCrop.y * scaleY,
        width: completedCrop.width * scaleX,
        height: completedCrop.height * scaleY,
      };
      const blob = await cropImageToBlob(imageSrc, pixelCrop);
      onSave(blob);
    } catch {
      setError("Couldn't process that photo. Try a different one.");
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[1300] flex items-center justify-center bg-inverse-surface/60 p-4">
      <div className="w-full max-w-lg rounded-xl bg-surface-container-lowest p-5 shadow-xl">
        <div className="flex items-center justify-between">
          <h2 className="font-headline-sm text-headline-sm text-on-surface">
            Crop photo{total > 1 ? ` (${index + 1}/${total})` : ""}
          </h2>
          <button
            type="button"
            onClick={onCancelAll}
            className="rounded-full p-1 text-outline hover:bg-surface-container-low hover:text-on-surface"
            aria-label="Cancel"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        <p className="mt-1 text-xs text-on-surface-variant">
          Drag the corners to crop, or leave it as-is to use the whole photo.
        </p>

        <div className="mt-3 flex max-h-[65vh] w-full items-center justify-center rounded-lg bg-surface-container">
          <ReactCrop crop={crop} onChange={(_, percentCrop) => setCrop(percentCrop)} onComplete={(c) => setCompletedCrop(c)}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              ref={imgRef}
              src={imageSrc}
              alt=""
              onLoad={handleImageLoad}
              style={{ maxHeight: "65vh", maxWidth: "100%", width: "auto", height: "auto", display: "block" }}
            />
          </ReactCrop>
        </div>

        {error && <p className="mt-3 text-sm text-error">{error}</p>}

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onSkip}
            disabled={saving}
            className="rounded-full border border-outline-variant px-4 py-2 font-label-md text-label-md font-semibold text-on-surface-variant disabled:opacity-50"
          >
            Use original
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="rounded-full bg-primary-container px-4 py-2 font-label-md text-label-md font-semibold text-on-primary disabled:opacity-50"
          >
            {saving ? "Saving..." : total > 1 ? "Next" : "Add photo"}
          </button>
        </div>
      </div>
    </div>
  );
}
