import Logo from "../components/Logo";
import ParticleOrb from "../components/ParticleOrb";
import { useEffect, useState, type FormEvent } from "react";
import { supabase, toLoginEmail, callAdmin } from "../lib/supabase";

function Art() {
  return (
    <div className="auth-art">
      <span className="blob" style={{ width: 380, height: 380, right: -90, top: -80, background: "#d45bb0" }} />
      <span className="blob" style={{ width: 300, height: 300, left: -60, bottom: -90, background: "#7c3aa6" }} />
      <span className="blob b3" style={{ width: 260, height: 260, left: "40%", top: "35%", background: "#f2a6d3" }} />
      <ParticleOrb />
      <div className="mark" style={{ position: "relative" }}><Logo /></div>
      <h2>Prepare before class, <em>shine</em> during it.</h2>
      <div className="secs"><span>Writing</span><span>Speaking</span><span>Listening</span><span>Reading</span></div>
    </div>
  );
}

export default function Login() {
  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [needsSetup, setNeedsSetup] = useState(false);

  useEffect(() => { callAdmin<{ hasAdmin: boolean }>("status").then((r) => setNeedsSetup(!r.hasAdmin)).catch(() => {}); }, []);

  async function submit(e: FormEvent) {
    e.preventDefault(); setBusy(true); setErr(null);
    const { error } = await supabase.auth.signInWithPassword({ email: toLoginEmail(login), password });
    if (error) setErr(error.message === "Invalid login credentials" ? "Wrong email or password" : error.message);
    setBusy(false);
  }

  if (needsSetup) return <Setup onDone={() => setNeedsSetup(false)} />;
  return (
    <div className="auth">
      <Art />
      <form className="auth-form" onSubmit={submit}>
        <div className="eyebrow">IELTS Studio</div>
        <h1>Welcome <em>back</em></h1>
        <p className="muted">Sign in with your email and password.</p>
        <label className="f">Email<input className="input" autoComplete="username" inputMode="email" placeholder="you@example.com" value={login} onChange={(e) => setLogin(e.target.value)} required /></label>
        <label className="f">Password<input className="input" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required /></label>
        {err && <div className="err">{err}</div>}
        <button className="btn fill" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
        <p className="muted small" style={{ marginTop: 4 }}>Forgot your password, or no password yet? Ask your teacher for a link. Had a login name before? It still works here.</p>
      </form>
    </div>
  );
}

function Setup({ onDone }: { onDone: () => void }) {
  const [f, setF] = useState({ full_name: "Gulsezim Khalen", email: "", password: "", setup_code: "" });
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault(); setBusy(true); setErr(null);
    try {
      await callAdmin("setup", f);
      await supabase.auth.signInWithPassword({ email: f.email, password: f.password });
      onDone();
    } catch (e: any) { setErr(e.message); }
    setBusy(false);
  }
  const set = (k: keyof typeof f) => (e: any) => setF({ ...f, [k]: e.target.value });
  return (
    <div className="auth">
      <Art />
      <form className="auth-form" onSubmit={submit}>
        <div className="eyebrow">First launch</div>
        <h1>Create the <em>teacher</em> account</h1>
        <p className="muted">This screen appears only once. After that, only you can create student logins.</p>
        <label className="f">Your name<input className="input" value={f.full_name} onChange={set("full_name")} required /></label>
        <label className="f">Email (your login)<input className="input" type="email" value={f.email} onChange={set("email")} required /></label>
        <label className="f">Password<span className="hint">At least 8 characters</span><input className="input" type="password" minLength={8} value={f.password} onChange={set("password")} required /></label>
        <label className="f">Setup code<span className="hint">The one-time code you received with the platform</span><input className="input" value={f.setup_code} onChange={set("setup_code")} required /></label>
        {err && <div className="err">{err}</div>}
        <button className="btn fill" disabled={busy}>{busy ? "Creating…" : "Create account"}</button>
      </form>
    </div>
  );
}
