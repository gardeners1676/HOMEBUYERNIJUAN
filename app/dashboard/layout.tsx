import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "./actions";
import "./dash.css";

export default async function DashLayout({ children }: LayoutProps<"/dashboard">) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: agent } = user
    ? await supabase.from("agents").select("slug, full_name").eq("user_id", user.id).maybeSingle()
    : { data: null };
  const root = process.env.ROOT_DOMAIN ?? "homebuyernijuan.ph";
  return (
    <div className="shell">
      <aside className="side">
        <div className="brand"><i>H</i>HomeBuyer ni Juan</div>
        <Link href="/dashboard">Lead Inbox</Link>
        <Link href="/dashboard/followups">Auto Follow-Up</Link>
        <Link href="/dashboard/profile">Agent profile</Link>
        <Link href="/dashboard/account">Account</Link>
        {agent && <a href={process.env.SITE_ON_SUBDOMAIN ? `https://${agent.slug}.${root}` : `/sites/${agent.slug}`} target="_blank">Mini-site ko</a>}
        <form action={signOut}><button type="submit" style={{ marginTop: 8 }}>Log out</button></form>
      </aside>
      <main className="page">
        {agent ? children : (
          <div className="card">
            <h1>Wala pang agent profile</h1>
            <p className="muted">Naka-login ka bilang <b>{user?.email}</b>, pero wala pang agent profile na naka-link sa email na ito. I-send mo ang email na ito kay Claude para ma-link.</p>
          </div>
        )}
      </main>
    </div>
  );
}
