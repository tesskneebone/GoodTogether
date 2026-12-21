"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { OpportunityCategory } from "@/types/database";
import { CATEGORIES } from "@/lib/constants";
import { parseMediaField } from "@/lib/media";

export async function logActivity(formData: FormData): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "You must be logged in." };

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();
  if (profile?.role !== "volunteer") {
    return { error: "Only volunteer accounts can log activities." };
  }

  const activityId = String(formData.get("activity_id") ?? "").trim() || null;
  const title = String(formData.get("title") ?? "").trim();
  const category = String(formData.get("category") ?? "") as OpportunityCategory;
  const orgName = String(formData.get("org_name") ?? "").trim() || null;
  const occurredAt = String(formData.get("occurred_at") ?? "");
  const hours = Number(formData.get("hours"));
  const note = String(formData.get("note") ?? "").trim() || null;
  const media = parseMediaField(formData.get("media"));
  const location = String(formData.get("location") ?? "").trim() || null;

  if (!title) return { error: "Add a title for what you did." };
  if (!CATEGORIES.includes(category)) return { error: "Choose a category." };
  if (!occurredAt) return { error: "Choose a date." };
  if (!Number.isFinite(hours) || hours <= 0 || hours > 24) {
    return { error: "Enter a valid number of hours (up to 24)." };
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const picked = new Date(`${occurredAt}T00:00:00`);
  if (Number.isNaN(picked.getTime())) return { error: "That date doesn't look right." };
  const diffDays = (today.getTime() - picked.getTime()) / 86_400_000;
  if (diffDays < 0) return { error: "That date is in the future." };
  if (diffDays > 31) return { error: "You can only log activities from the past month." };

  const row = {
    category,
    title,
    org_name: orgName,
    occurred_at: occurredAt,
    hours,
    note,
    media,
    location,
  };

  const { error } = activityId
    ? await supabase
        .from("logged_activities")
        .update(row)
        .eq("id", activityId)
        .eq("volunteer_id", user.id)
    : await supabase.from("logged_activities").insert({ ...row, volunteer_id: user.id });

  if (error) return { error: error.message };

  revalidatePath("/dashboard");
  revalidatePath("/feed");
  revalidatePath("/profile");
  revalidatePath("/leaderboard");
  return { error: null };
}

export async function deleteLoggedActivity(activityId: string): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "You must be logged in." };

  const id = activityId.trim();
  if (!id) return { error: "Missing activity." };

  const { error } = await supabase
    .from("logged_activities")
    .delete()
    .eq("id", id)
    .eq("volunteer_id", user.id);

  if (error) return { error: error.message };

  revalidatePath("/dashboard");
  revalidatePath("/feed");
  revalidatePath("/profile");
  revalidatePath("/leaderboard");
  return { error: null };
}
