"use client";

import { useState } from "react";
import type { MediaItem } from "@/lib/media";

/**
 * Renders an activity's attached photos/videos in the feed. The layout
 * adapts to how many items there are, Strava-style:
 *  - 1 item: shown at its own aspect ratio inside a height-bounded,
 *    letterboxed frame (object-contain) — never force-cropped.
 *  - 2-4 items: a hero item on top with the rest in a row/grid below.
 *  - 5+ items: a hero item on top plus a 3-column grid of the next few,
 *    with a "+N" overlay on the last visible tile if there are more.
 * Video tiles show a play icon and (once loaded) their duration.
 */

function VideoThumb({ url, showDuration }: { url: string; showDuration?: boolean }) {
  const [duration, setDuration] = useState<string | null>(null);

  return (
    <div className="relative h-full w-full">
      {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
      <video
        src={url}
        muted
        playsInline
        preload="metadata"
        className="h-full w-full object-cover"
        onLoadedMetadata={(e) => {
          const d = e.currentTarget.duration;
          if (Number.isFinite(d) && d > 0) {
            const m = Math.floor(d / 60);
            const s = Math.round(d % 60)
              .toString()
              .padStart(2, "0");
            setDuration(`${m}:${s}`);
          }
        }}
      />
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/10">
        <span className="material-symbols-outlined text-4xl text-white drop-shadow-md">
          play_circle
        </span>
      </div>
      {showDuration && duration && (
        <span className="absolute bottom-1.5 right-1.5 rounded bg-black/70 px-1.5 py-0.5 text-[11px] font-medium text-white">
          {duration}
        </span>
      )}
    </div>
  );
}

function Tile({ item, showDuration }: { item: MediaItem; showDuration?: boolean }) {
  return (
    <div className="h-full w-full overflow-hidden bg-surface-container">
      {item.type === "video" ? (
        <VideoThumb url={item.url} showDuration={showDuration} />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={item.url} alt="" className="h-full w-full object-cover" />
      )}
    </div>
  );
}

const GAP = "gap-0.5";
const MAX_GRID_TILES = 5;

export function ActivityMedia({ items }: { items: MediaItem[] }) {
  if (items.length === 0) return null;

  // A single item is never cropped: show it at its own aspect ratio inside
  // a height-bounded, letterboxed frame.
  if (items.length === 1) {
    const [item] = items;
    return (
      <div className="mt-1 flex h-72 w-full items-center justify-center overflow-hidden bg-surface-container sm:h-[420px]">
        {item.type === "video" ? (
          // eslint-disable-next-line jsx-a11y/media-has-caption
          <video src={item.url} controls playsInline className="h-full w-full object-contain" />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={item.url} alt="" className="h-full w-full object-contain" />
        )}
      </div>
    );
  }

  const [hero, ...rest] = items;
  const visible = rest.slice(0, MAX_GRID_TILES);
  const overflow = rest.length - visible.length;

  // 2 items: side-by-side, equal width.
  if (items.length === 2) {
    return (
      <div className={`mt-1 grid h-72 w-full grid-cols-2 ${GAP} sm:h-[420px]`}>
        <Tile item={hero} showDuration />
        <Tile item={rest[0]} showDuration />
      </div>
    );
  }

  // 3 items: hero on top, two below.
  if (items.length === 3) {
    return (
      <div className={`mt-1 flex w-full flex-col ${GAP}`}>
        <div className="h-56 w-full sm:h-72">
          <Tile item={hero} showDuration />
        </div>
        <div className={`grid h-32 grid-cols-2 ${GAP} sm:h-40`}>
          <Tile item={rest[0]} showDuration />
          <Tile item={rest[1]} showDuration />
        </div>
      </div>
    );
  }

  // 4+ items: hero on top, 3-column grid below, "+N" overlay if more remain.
  return (
    <div className={`mt-1 flex w-full flex-col ${GAP}`}>
      <div className="h-56 w-full sm:h-72">
        <Tile item={hero} showDuration />
      </div>
      <div className={`grid grid-cols-3 ${GAP}`}>
        {visible.map((item, i) => {
          const isLast = i === visible.length - 1 && overflow > 0;
          return (
            <div key={`${item.url}-${i}`} className="relative h-24 sm:h-32">
              <Tile item={item} showDuration={!isLast} />
              {isLast && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/55">
                  <span className="text-xl font-semibold text-white">+{overflow}</span>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
