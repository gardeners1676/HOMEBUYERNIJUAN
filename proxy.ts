import { NextResponse, type NextRequest } from "next/server";
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from "@/lib/config";
import { createServerClient } from "@supabase/ssr";

const RESERVED = new Set(["www", "app", "api", "admin", "dashboard"]);

export async function proxy(req: NextRequest) {
  const url = req.nextUrl;
  const host = (req.headers.get("host") || "").split(":")[0].toLowerCase();
  const root = (process.env.ROOT_DOMAIN || "homebuyernijuan.ph").toLowerCase();

  // Agent mini-site: <slug>.homebuyernijuan.ph (or <slug>.localhost in dev) -> /sites/<slug>
  let sub: string | null = null;
  if (host.endsWith("." + root)) sub = host.slice(0, -(root.length + 1));
  else if (host.endsWith(".localhost")) sub = host.slice(0, -".localhost".length);
  if (sub && !RESERVED.has(sub) && /^[a-z0-9-]+$/.test(sub)) {
    const dest = new URL(`/sites/${sub}${url.pathname === "/" ? "" : url.pathname}`, req.url);
    dest.search = url.search;
    return NextResponse.rewrite(dest);
  }

  // Main domain home page -> static HomeBuyer ni Juan landing page
  if (url.pathname === "/") return NextResponse.rewrite(new URL("/landing.html", req.url));

  // Dashboard: refresh the Supabase session and require sign-in
  if (url.pathname.startsWith("/dashboard")) {
    let res = NextResponse.next({ request: req });
    const supabase = createServerClient(
      SUPABASE_URL,
      SUPABASE_PUBLISHABLE_KEY,
      {
        cookies: {
          getAll: () => req.cookies.getAll(),
          setAll: (list) => {
            list.forEach(({ name, value }) => req.cookies.set(name, value));
            res = NextResponse.next({ request: req });
            list.forEach(({ name, value, options }) => res.cookies.set(name, value, options));
          },
        },
      }
    );
    const { data } = await supabase.auth.getUser();
    if (!data.user) return NextResponse.redirect(new URL("/login", req.url));
    return res;
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api|auth|_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|svg|webp|ico|html|txt)$).*)"],
};
