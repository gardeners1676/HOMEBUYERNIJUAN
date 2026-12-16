// Public Supabase settings. These are safe to ship: the publishable key only
// grants what Row Level Security allows. Env vars override them.
export const SUPABASE_URL =
  process.env.NEXT_PUBLIC_SUPABASE_URL || "https://abceafmiuaumtymffbpv.supabase.co";
export const SUPABASE_PUBLISHABLE_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || "sb_publishable_52nV49IaOr-aWXiuhHR_4A_Y9U1ynY7";
