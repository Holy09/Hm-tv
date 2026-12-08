"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { Heart, LogOut, Shield } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { useFavourites } from "@/lib/data";
import { supabase, supabaseConfigured } from "@/lib/supabase";
import { LOGO_URL } from "@/lib/genres";

type Mode = "login" | "register" | "forgot";

export default function AccountPage() {
  const { loading, session, profile, isAdmin, signOut, refreshProfile } = useAuth();
  const { ids: favs } = useFavourites();
  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [editName, setEditName] = useState<string | null>(null);
  const [newPass, setNewPass] = useState("");

  if (!supabaseConfigured()) {
    return (
      <main className="page" style={{ maxWidth: 520 }}>
        <h1 className="pageTitle">Account</h1>
        <div className="empty"><strong>Accounts aren&apos;t switched on yet</strong><p>The Supabase keys still need adding in Vercel.</p></div>
      </main>
    );
  }

  if (loading) return <main className="page" style={{ maxWidth: 520 }}><div className="skel" style={{ height: 280 }} /></main>;

  if (session) {
    const saveName = async () => {
      if (!editName?.trim()) return;
      setBusy(true);
      const { error } = await supabase().from("profiles").update({ display_name: editName.trim() }).eq("id", session.user.id);
      setBusy(false);
      if (error) setError(error.message);
      else {
        setEditName(null);
        refreshProfile();
      }
    };
    return (
      <main className="page" style={{ maxWidth: 560 }}>
        <h1 className="pageTitle">Account</h1>
        <div className="card" style={{ display: "grid", gap: 16 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <span className="avatar" style={{ width: 56, height: 56, fontSize: "1.4rem" }}>{(profile?.display_name ?? "?")[0]?.toUpperCase()}</span>
            <div style={{ flex: 1, minWidth: 0 }}>
              {editName === null ? (
                <>
                  <h2 style={{ fontSize: "1.4rem" }}>{profile?.display_name ?? "…"}</h2>
                  <p className="muted" style={{ margin: 0, overflow: "hidden", textOverflow: "ellipsis" }}>{session.user.email}</p>
                </>
              ) : (
                <div style={{ display: "flex", gap: 8 }}>
                  <input className="input" value={editName} onChange={(e) => setEditName(e.target.value)} aria-label="Display name" maxLength={60} />
                  <button className="btn sm" onClick={saveName} disabled={busy}>Save</button>
                </div>
              )}
            </div>
            {editName === null && <button className="btn outline sm" onClick={() => setEditName(profile?.display_name ?? "")}>Edit name</button>}
          </div>
          {isAdmin && <p style={{ margin: 0, display: "flex", alignItems: "center", gap: 6, color: "var(--primary)", fontWeight: 600 }}><Shield size={16} /> Admin</p>}
          {error && <p className="err">{error}</p>}
          <Link href="/live" className="btn secondary" style={{ justifyContent: "flex-start" }}><Heart size={18} /> {favs.length} favourite channel{favs.length === 1 ? "" : "s"}</Link>
          {isAdmin && <Link href="/admin" className="btn"><Shield size={18} /> Manage movies and channels</Link>}
          <details>
            <summary style={{ cursor: "pointer", minHeight: 44, display: "flex", alignItems: "center", fontWeight: 600 }}>Change password</summary>
            <div style={{ display: "flex", gap: 8 }}>
              <input className="input" type="password" autoComplete="new-password" placeholder="New password (8+ characters)" value={newPass} onChange={(e) => setNewPass(e.target.value)} />
              <button className="btn sm" disabled={busy || newPass.length < 8} onClick={async () => {
                setBusy(true); setError(null); setInfo(null);
                const { error } = await supabase().auth.updateUser({ password: newPass });
                setBusy(false);
                if (error) setError(error.message); else { setNewPass(""); setInfo("Password changed."); }
              }}>Save</button>
            </div>
          </details>
          {info && <p style={{ margin: 0, color: "var(--primary)" }}>{info}</p>}
          <button className="btn outline" onClick={() => signOut()}><LogOut size={18} /> Log out</button>
        </div>
      </main>
    );
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setBusy(true);
    const sb = supabase();
    try {
      if (mode === "login") {
        const { error } = await sb.auth.signInWithPassword({ email, password });
        if (error) throw error;
      } else if (mode === "register") {
        if (password.length < 8) throw new Error("Use at least 8 characters for your password.");
        const { data, error } = await sb.auth.signUp({ email, password, options: { data: { display_name: name.trim() || email.split("@")[0] }, emailRedirectTo: `${window.location.origin}/account` } });
        if (error) throw error;
        if (!data.session) setInfo("Check your email and tap the link to confirm your account, then log in.");
      } else {
        const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/account` });
        if (error) throw error;
        setInfo("If that email has an account, a reset link is on its way.");
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="page" style={{ maxWidth: 440 }}>
      <div style={{ textAlign: "center", margin: "12px 0 20px" }}>
        <img src={LOGO_URL} alt="H.M TV" width={88} height={88} style={{ borderRadius: 20 }} />
        <h1 className="pageTitle" style={{ marginTop: 12 }}>{mode === "login" ? "Welcome back" : mode === "register" ? "Create your account" : "Reset password"}</h1>
        <p className="muted" style={{ margin: 0 }}>Keep your favourite channels on every device.</p>
      </div>
      <form className="card form" onSubmit={submit}>
        {mode === "register" && (
          <label className="field">Your name<input className="input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={60} /></label>
        )}
        <label className="field">Email<input className="input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" /></label>
        {mode !== "forgot" && (
          <label className="field">Password<input className="input" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={mode === "login" ? "current-password" : "new-password"} minLength={mode === "register" ? 8 : undefined} /></label>
        )}
        {error && <p className="err">{error}</p>}
        {info && <p style={{ margin: 0, color: "var(--primary)" }}>{info}</p>}
        <button className="btn" type="submit" disabled={busy}>{busy ? "Please wait…" : mode === "login" ? "Log in" : mode === "register" ? "Create account" : "Send reset link"}</button>
        {mode === "login" && <button type="button" className="btn ghost sm" onClick={() => setMode("forgot")}>Forgot password?</button>}
      </form>
      <p style={{ textAlign: "center", marginTop: 16 }} className="muted">
        {mode === "register" ? "Already have an account? " : "New to H.M TV? "}
        <button type="button" className="btn ghost sm" style={{ color: "var(--primary)", display: "inline-flex" }} onClick={() => { setMode(mode === "register" ? "login" : "register"); setError(null); setInfo(null); }}>
          {mode === "register" ? "Log in" : "Create an account"}
        </button>
      </p>
    </main>
  );
}
