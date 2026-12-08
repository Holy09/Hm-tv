import { createClient } from "@supabase/supabase-js";

/** Checks the caller's Supabase token and that their profile is an admin. */
export async function requireAdmin(request: Request): Promise<{ ok: true } | { ok: false; status: number; error: string }> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return { ok: false, status: 500, error: "Supabase isn't configured on the server." };
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return { ok: false, status: 401, error: "Please log in first." };
  const sb = createClient(url, key, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false },
  });
  const { data: userData, error } = await sb.auth.getUser(token);
  if (error || !userData.user) return { ok: false, status: 401, error: "Please log in again." };
  const { data: profile } = await sb.from("profiles").select("role").eq("id", userData.user.id).single();
  if (profile?.role !== "admin") return { ok: false, status: 403, error: "Only admins can do this." };
  return { ok: true };
}
