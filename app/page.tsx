import { redirect } from "next/navigation";

// The proxy serves /landing.html at "/"; this is only a fallback.
export default function Home() {
  redirect("/landing.html");
}
