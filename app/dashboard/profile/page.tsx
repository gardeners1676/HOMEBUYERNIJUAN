import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Agent } from "@/lib/types";
import ProfileForm from "./ProfileForm";

export default async function Profile() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data } = await supabase.from("agents").select("*").eq("user_id", user.id).maybeSingle();
  if (!data) redirect("/dashboard");
  const agent = data as Agent;
  return (
    <div className="card">
      <h1>Agent profile</h1>
      <p className="muted">Ito ang lalabas sa mini-site mo: <a href={`/sites/${agent.slug}`} target="_blank">/sites/{agent.slug}</a></p>
      <ProfileForm agent={agent} />
    </div>
  );
}
