"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { updateActivityExtras, type ActivityExtrasKind } from "@/lib/actions/activity-extras";
import { MAX_MEDIA_ITEMS, MEDIA_ACCEPT, type MediaItem } from "@/lib/media";
import { useMediaUploader } from "@/lib/use-media-uploader";
import { MediaCropModal } from "@/components/media-crop-modal";

export function EditActivityButton({
  kind,
  id,
  userId,
  computedHours,
  initialHoursOverride,
  initialNote,
  initialMedia,
  variant = "pill",
}: {
  kind: ActivityExtrasKind;
  id: string;
  userId: string;
  computedHours: number;
  initialHoursOverride: number | null;
  initialNote: string | null;
  initialMedia: MediaItem[];
  variant?: "pill" | "icon";
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      {variant === "icon" ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Edit"
          className="w-7 h-7 flex items-center justify-center rounded-full text-outline hover:bg-surface-container-low flex-shrink-0"
        >
          <span className="material-symbols-outlined text-[18px]">edit</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="flex items-center gap-1 rounded-full border border-outline-variant px-3 py-1 font-label-md text-label-md text-on-surface-variant transition hover:border-outline hover:text-on-surface"
        >
          <span className="material-symbols-outlined text-[16px]">edit</span>
          Edit
        </button>
      )}
      {open && (
        <EditActivityModal
          kind={kind}
          id={id}
          userId={userId}
          computedHours={computedHours}
          initialHoursOverride={initialHoursOverride}
          initialNote={initialNote}
          initialMedia={initialMedia}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}

function EditActivityModal({
  kind,
  id,
  userId,
  computedHours,
  initialHoursOverride,
  initialNote,
  initialMedia,
  onClose,
}: {
  kind: ActivityExtrasKind;
  id: string;
  userId: string;
  computedHours: number;
  initialHoursOverride: number | null;
  initialNote: string | null;
  initialMedia: MediaItem[];
  onClose: () => void;
}) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isPending, startTransition] = useTransition();
  const [hours, setHours] = useState(String(initialHoursOverride ?? computedHours));
  const [note, setNote] = useState(initialNote ?? "");
  const media = useMediaUploader(userId, initialMedia);
  const [error, setError] = useState<string | null>(null);

  function handleSave() {
    setError(null);
    const formData = new FormData();
    formData.set("kind", kind);
    formData.set("id", id);
    formData.set("note", note);
    formData.set("media", JSON.stringify(media.items));
    formData.set("hours_override", hours);

    startTransition(async () => {
      const result = await updateActivityExtras(formData);
      if (result.error) {
        setError(result.error);
        return;
      }
      onClose();
      router.refresh();
    });
  }

  return (
    <>
    <div className="fixed inset-0 z-[1200] flex items-center justify-center bg-inverse-surface/60 p-4">
      <div className="w-full max-w-md rounded-xl bg-surface-container-lowest p-5 shadow-xl">
        <div className="flex items-center justify-between">
          <h2 className="font-headline-sm text-headline-sm text-on-surface">Edit entry</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1 text-outline hover:bg-surface-container-low hover:text-on-surface"
            aria-label="Cancel"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        <div className="mt-4 space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-on-surface-variant">Hours</label>
            <input
              type="number"
              min="0.25"
              max="24"
              step="0.25"
              value={hours}
              onChange={(e) => setHours(e.target.value)}
              className="w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-3 py-2 text-sm text-on-surface focus:border-secondary focus:outline-none focus:ring-1 focus:ring-secondary"
            />
            <p className="mt-1 text-xs text-outline">
              Defaults to the opportunity&apos;s posted duration ({computedHours} hr
              {computedHours === 1 ? "" : "s"}) -- adjust if you actually spent more or less time.
            </p>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-on-surface-variant">
              Comment (optional)
            </label>
            <textarea
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Say something about how it went..."
              className="w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-3 py-2 text-sm text-on-surface focus:border-secondary focus:outline-none focus:ring-1 focus:ring-secondary"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-on-surface-variant">
              Photos &amp; videos (optional)
            </label>
            <div className="flex flex-wrap gap-2">
              {media.items.map((item, i) => (
                <div key={item.url} className="relative h-20 w-20 overflow-hidden rounded-lg bg-surface-container">
                  {item.type === "video" ? (
                    <>
                      {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
                      <video src={item.url} className="h-full w-full object-cover" muted />
                      <span className="absolute inset-0 flex items-center justify-center bg-black/15">
                        <span className="material-symbols-outlined text-[22px] text-white">play_circle</span>
                      </span>
                    </>
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={item.url} alt="" className="h-full w-full object-cover" />
                  )}
                  <button
                    type="button"
                    onClick={() => media.removeAt(i)}
                    className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-inverse-surface text-inverse-on-surface"
                    aria-label="Remove"
                  >
                    <span className="material-symbols-outlined text-[14px]">close</span>
                  </button>
                </div>
              ))}
              {media.items.length < MAX_MEDIA_ITEMS && (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={media.uploading}
                  className="flex h-20 w-20 flex-col items-center justify-center gap-1 rounded-lg border border-outline-variant text-on-surface-variant disabled:opacity-50"
                >
                  <span className="material-symbols-outlined text-[18px]">add_photo_alternate</span>
                  <span className="text-[11px] font-medium">
                    {media.uploading ? "..." : "Add"}
                  </span>
                </button>
              )}
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept={MEDIA_ACCEPT}
              multiple
              className="hidden"
              onChange={(e) => {
                void media.addFiles(e.target.files);
                e.target.value = "";
              }}
            />
            <p className="mt-1.5 text-xs text-outline">
              {media.items.length}/{MAX_MEDIA_ITEMS} added &middot; photos up to 8MB, videos up to 50MB
            </p>
            {media.error && <p className="mt-1 text-sm text-error">{media.error}</p>}
          </div>
        </div>

        {error && <p className="mt-3 text-sm text-error">{error}</p>}

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={isPending}
            className="rounded-full border border-outline-variant px-4 py-2 font-label-md text-label-md font-semibold text-on-surface-variant disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={isPending || media.uploading}
            className="rounded-full bg-primary-container px-4 py-2 font-label-md text-label-md font-semibold text-on-primary disabled:opacity-50"
          >
            {isPending ? "Saving..." : "Save changes"}
          </button>
        </div>
      </div>
    </div>
    {media.pendingCrop && (
      <MediaCropModal
        key={media.pendingCrop.previewUrl}
        imageSrc={media.pendingCrop.previewUrl}
        index={media.pendingCrop.index}
        total={media.pendingCrop.total}
        onCancelAll={media.cancelCrop}
        onSkip={media.skipCrop}
        onSave={media.saveCrop}
      />
    )}
    </>
  );
}
