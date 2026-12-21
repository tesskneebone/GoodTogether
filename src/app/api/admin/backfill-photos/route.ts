import { NextResponse } from "next/server";
import { backfillOpportunityPhotos } from "@/lib/photos/backfill-opportunity-photos";

// Same time budget as the scrape cron route -- plenty for a few hundred
// rows at this endpoint's bounded concurrency.
export const maxDuration = 60;

/**
 * One-off/rerunnable admin endpoint that fills in photos for any
 * opportunity that doesn't have one yet (see src/lib/unsplash.ts for why
 * that happens -- most commonly UNSPLASH_ACCESS_KEY not being configured
 * when the listing was first created or imported).
 *
 * Guarded the same way as /api/cron/scrape: set CRON_SECRET in Vercel's
 * environment variables and pass it as a bearer token, e.g.
 *   curl -H "Authorization: Bearer <CRON_SECRET>" \
 *     "https://goodtogether.vercel.app/api/admin/backfill-photos"
 *
 * Pass ?limit=N to change how many rows are processed in one call
 * (default 100). If `stillMissing` comes back high, that's most likely
 * Unsplash's free-tier hourly rate limit rather than genuinely having no
 * match -- just re-run it again in a bit; it always re-queries for
 * whatever is still missing.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return NextResponse.json({ error: "CRON_SECRET is not configured" }, { status: 500 });
  }

  const authHeader = request.headers.get("authorization");
  if (authHeader !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const limitParam = Number(searchParams.get("limit"));
  const limit = Number.isFinite(limitParam) && limitParam > 0 ? limitParam : 100;

  const summary = await backfillOpportunityPhotos(limit);
  return NextResponse.json({ ranAt: new Date().toISOString(), ...summary });
}
