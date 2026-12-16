import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

/** Queue the agent's active follow-up steps (day > 0) for a lead, counted from now. */
export async function scheduleFollowups(db: SupabaseClient, agentId: string, leadId: string) {
  const { data: steps } = await db
    .from("followup_steps").select("id, day_offset")
    .eq("agent_id", agentId).eq("active", true).gt("day_offset", 0);
  if (!steps?.length) return;
  const now = Date.now();
  await db.from("followup_jobs").upsert(
    steps.map((s) => ({
      agent_id: agentId, lead_id: leadId, step_id: s.id, status: "queued",
      due_at: new Date(now + s.day_offset * 86400000).toISOString(),
    })),
    { onConflict: "lead_id,step_id", ignoreDuplicates: true }
  );
}
