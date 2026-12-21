export interface GalleryPhoto {
  id: string;
  url: string;
  type: "image" | "video";
  alt: string;
}

export function ProfileGallery({ photos }: { photos: GalleryPhoto[] }) {
  if (photos.length === 0) {
    return (
      <div className="rounded-xl bg-surface-container-lowest p-8 text-center text-on-surface-variant shadow-sm">
        No photos yet. Add one next time you log or edit an activity.
      </div>
    );
  }

  return (
    <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4">
      {photos.map((photo) => (
        <div key={photo.id} className="relative aspect-square overflow-hidden rounded-lg bg-surface-container">
          {photo.type === "video" ? (
            <>
              {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
              <video src={photo.url} className="h-full w-full object-cover" muted />
              <span className="absolute inset-0 flex items-center justify-center bg-black/15">
                <span className="material-symbols-outlined text-[22px] text-white">play_circle</span>
              </span>
            </>
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={photo.url} alt={photo.alt} className="h-full w-full object-cover" />
          )}
        </div>
      ))}
    </div>
  );
}
