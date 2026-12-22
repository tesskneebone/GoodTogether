import { createAdminClient } from "@/lib/supabase/admin";
import { getCategoryPhoto } from "@/lib/unsplash";
import { mapWithConcurrency } from "@/lib/scrape/concurrency";
import type { OpportunityCategory } from "@/types/database";

// Matches the scraper import's own lookup concurrency -- bounded so a
// big backfill doesn't blow through Unsplash's rate limit in one go.
const PHOTO_LOOKUP_CONCURRENCY = 5;

export interface BackfillSummary {
  checked: number;
  filled: number;
  stillMissing: number;
  errors: string[];
  unsplashKeyConfigured: boolean;
}

/**
 * Finds opportunities with no photo yet (image_url is null) -- whether
 * posted by an org before Unsplash was configured, imported before a key
 * existed, or simply a category/title Unsplash had no match for -- and
 * looks one up for each via the same getCategoryPhoto() used when an
 * opportunity is first created or imported. Rows Unsplash still has no
 * match for (including ones that hit the free tier's hourly rate limit
 * partway through a big backfill) stay null and are picked up again next
 * run, since this always re-queries for whatever is still missing.
 */
export async function backfillOpportunityPhotos(limit = 100): Promise<BackfillSummary> {
  const supabase = createAdminClient();
  const summary: BackfillSummary = {
    checked: 0,
    filled: 0,
    stillMissing: 0,
    errors: [],
    unsplashKeyConfigured: Boolean(process.env.UNSPLASH_ACCESS_KEY),
  };

  const { data: rows, error } = await supabase
    .from("opportunities")
    .select("id, category, title")
    .is("image_url", null)
    .limit(limit);

  if (error) {
    summary.errors.push(`lookup failed: ${error.message}`);
    return summary;
  }
  if (!rows || rows.length === 0) return summary;

  summary.checked = rows.length;

  await mapWithConcurrency(rows, PHOTO_LOOKUP_CONCURRENCY, async (row) => {
    const photo = await getCategoryPhoto(row.category as OpportunityCategory, row.title);
    if (!photo) {
      summary.stillMissing += 1;
      return;
    }

    const { error: updateError } = await supabase
      .from("opportunities")
      .update({
        image_url: photo.url,
        image_credit: photo.credit,
        image_credit_url: photo.creditUrl,
      })
      .eq("id", row.id);

    if (updateError) {
      summary.errors.push(`update failed for ${row.id}: ${updateError.message}`);
    } else {
      summary.filled += 1;
    }
  });

  return summary;
}
