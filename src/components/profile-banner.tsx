import type { Badge } from "@/lib/badges";

const MIN_TROPHY_PX = 64;
const MAX_TROPHY_PX = 140;
const TROPHY_WIDTH_RATIO = 72 / 80; // matches the trophy SVG's viewBox aspect ratio

function sizeFor(target: number, minTarget: number, maxTarget: number): number {
  if (maxTarget <= minTarget) return Math.round((MIN_TROPHY_PX + MAX_TROPHY_PX) / 2);
  const t = (target - minTarget) / (maxTarget - minTarget);
  return Math.round(MIN_TROPHY_PX + t * (MAX_TROPHY_PX - MIN_TROPHY_PX));
}

/**
 * Reorders a descending-by-size list so the biggest lands in the middle
 * and sizes step down symmetrically toward both edges -- a trophy-shelf
 * "podium" arrangement instead of a strict left-to-right ramp.
 */
function arrangeByCenter<T>(sortedDescending: T[]): T[] {
  const result: T[] = [];
  sortedDescending.forEach((item, i) => {
    if (i === 0) result.push(item);
    else if (i % 2 === 1) result.unshift(item);
    else result.push(item);
  });
  return result;
}

/**
 * The gradient banner at the top of a profile: a trophy shelf showing
 * every earned badge at once, each rendered as a chubby little gold
 * trophy sized by how much "commitment" it represents (its hour
 * threshold), so a bigger milestone stands taller than a smaller one,
 * arranged tallest-in-the-middle like a podium. The banner only has a
 * *minimum* height (not a fixed one) and trophies wrap onto an
 * additional row as more are earned, so there's no cap on how many can
 * show, and sizes + the arrangement recompute automatically relative to
 * the current set -- nothing needs to be manually resized when a new
 * badge is earned.
 */
export function ProfileBanner({
  badges,
  minHeightClass = "min-h-[200px]",
}: {
  badges: Badge[];
  minHeightClass?: string;
}) {
  const targets = badges.map((b) => b.target);
  const minTarget = targets.length ? Math.min(...targets) : 0;
  const maxTarget = targets.length ? Math.max(...targets) : 0;
  const sortedDescending = [...badges].sort((a, b) => b.target - a.target);
  const arranged = arrangeByCenter(sortedDescending);

  return (
    <div
      className={`relative ${minHeightClass} overflow-hidden bg-gradient-to-br from-primary-container via-secondary-fixed to-tertiary-fixed`}
    >
      {/* soft decorative sheen + dot texture -- purely cosmetic, sits behind the shelf */}
      <div
        className="pointer-events-none absolute inset-0 opacity-30"
        style={{
          backgroundImage:
            "radial-gradient(circle at 15% 15%, rgba(255,255,255,0.35), transparent 45%), radial-gradient(rgba(255,255,255,0.35) 1px, transparent 1.5px)",
          backgroundSize: "auto, 18px 18px",
        }}
        aria-hidden="true"
      />

      {/* the shelf itself -- a thin glassy ledge the trophies rest on */}
      <div
        className="pointer-events-none absolute inset-x-4 bottom-6 h-2 rounded-full"
        style={{
          background: "linear-gradient(to bottom, rgba(255,255,255,0.7), rgba(255,255,255,0.15))",
          boxShadow: "0 10px 16px rgba(0,0,0,0.22)",
        }}
        aria-hidden="true"
      />

      <div className="relative flex flex-wrap content-end items-end justify-between gap-3 px-6 pb-8 pt-5 sm:gap-4">
        {arranged.map((badge, i) => {
          const h = sizeFor(badge.target, minTarget, maxTarget);
          const w = Math.round(h * TROPHY_WIDTH_RATIO);
          const isTop = badges.length > 1 && badge.target === maxTarget;
          const medallionSize = Math.round(h * 0.5);
          const gradientId = `trophy-gold-${badge.id}`;

          return (
            <div
              key={badge.id}
              title={`${badge.label} -- ${badge.description}`}
              className={`relative shrink-0 transition-transform duration-200 hover:-translate-y-1 hover:rotate-0 hover:scale-110 ${
                i % 2 === 0 ? "-rotate-2" : "rotate-2"
              }`}
              style={{ width: w, height: h }}
            >
              {/* contact shadow where the trophy meets the shelf */}
              <div
                className="absolute bottom-0 left-1/2 -translate-x-1/2 rounded-full bg-black/30 blur-[2px]"
                style={{ width: w * 0.72, height: Math.max(3, Math.round(h * 0.05)) }}
                aria-hidden="true"
              />

              {isTop && (
                <span
                  className="absolute -right-1 -top-2 select-none text-base drop-shadow-sm"
                  style={{ transform: "rotate(-10deg)" }}
                  aria-hidden="true"
                >
                  ✨
                </span>
              )}

              <svg
                viewBox="0 0 72 80"
                width={w}
                height={h}
                className="absolute inset-0"
                style={{ filter: "drop-shadow(0 3px 3px rgba(0,0,0,0.25))" }}
                aria-hidden="true"
              >
                <defs>
                  <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#FFF1C2" />
                    <stop offset="45%" stopColor="#F8CB5C" />
                    <stop offset="100%" stopColor="#DC9F2E" />
                  </linearGradient>
                </defs>
                {/* chubby round loop handles, like little ears */}
                <circle cx="10" cy="27" r="8" fill="none" stroke={`url(#${gradientId})`} strokeWidth="5" />
                <circle cx="62" cy="27" r="8" fill="none" stroke={`url(#${gradientId})`} strokeWidth="5" />
                {/* short, round-cornered pot for the cup */}
                <rect x="14" y="10" width="44" height="34" rx="16" fill={`url(#${gradientId})`} />
                <rect x="30" y="44" width="12" height="8" rx="3" fill={`url(#${gradientId})`} />
                <rect x="18" y="52" width="36" height="10" rx="5" fill={`url(#${gradientId})`} />
                <rect x="12" y="62" width="48" height="18" rx="5" fill={`url(#${gradientId})`} />
                {/* glossy highlight for a cartoon shine */}
                <ellipse cx="24" cy="20" rx="7" ry="4" fill="white" opacity="0.55" transform="rotate(-25 24 20)" />
              </svg>

              {/* medallion -- the badge's own icon/emoji, inset into the cup like an engraved plate */}
              <div
                className="absolute flex items-center justify-center rounded-full border-[3px] border-white/90 bg-white/95 shadow-sm"
                style={{
                  width: medallionSize,
                  height: medallionSize,
                  left: "50%",
                  top: h * 0.335,
                  transform: "translate(-50%, -50%)",
                }}
              >
                <span
                  className="pointer-events-none absolute rounded-full bg-white/70"
                  style={{ width: medallionSize * 0.22, height: medallionSize * 0.14, top: "16%", left: "20%" }}
                  aria-hidden="true"
                />
                {badge.icon ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={badge.icon}
                    alt=""
                    className="relative object-contain"
                    style={{ width: medallionSize * 0.78, height: medallionSize * 0.78 }}
                  />
                ) : (
                  <span className="relative" style={{ fontSize: medallionSize * 0.42 }}>
                    {badge.emoji}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
