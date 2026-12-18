import Logo from "../components/Logo";
import { useEffect, useState, type FormEvent } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { supabase, callAdmin } from "../lib/supabase";
import { Spinner } from "../components/ui";

/** Opened from the link the teacher sends: the student chooses a password, then is signed in. */
export default function Welcome() {
  const { token = "" } = useParams();
  const nav = useNavigate();
  const [info, setInfo] = useState<{ ok: boolean; email?: string; full_name?: string; purpose?: string } | null>(null);
  const [pw, setPw] = useState(""); const [pw2, setPw2] = useState("");
  const [err, setErr] = useState<string | null>(null); const [busy, setBusy] = useState(false);

  useEffect(() => { callAdmin<typeof info>("link_info", { token }).then(setInfo).catch(() => setInfo({ ok: false })); }, [token]);

  async function submit(e: FormEvent) {
    e.preventDefault(); setErr(null);
    if (pw.length < 8) return setErr("Use at least 8 characters");
    if (pw !== pw2) return setErr("The two passwords are different");
    setBusy(true);
    try {
      const r = await callAdmin<{ email: string }>("redeem_link", { token, password: pw });
      await supabase.auth.signOut().catch(() => {});
      const { error } = await supabase.auth.signInWithPassword({ email: r.email, password: pw });
      if (error) throw new Error(error.message);
      nav("/", { replace: true });
    } catch (e: any) { setErr(e.message); setBusy(false); }
  }

  if (!info) return <Spinner />;
  const first = (info.full_name || "").split(" ")[0];
  return (
    <div className="auth">
      <div className="auth-art">
        <span className="blob" style={{ width: 380, height: 380, right: -90, top: -80, background: "#d45bb0" }} />
        <span className="blob" style={{ width: 300, height: 300, left: -60, bottom: -90, background: "#7c3aa6" }} />
        <div className="mark" style={{ position: "relative" }}><Logo /></div>
        <h2>Prepare before class, <em>shine</em> during it.</h2>
      </div>
      {info.ok ? (
        <form className="auth-form" onSubmit={submit}>
          <div className="eyebrow">IELTS Studio</div>
          <h1>{info.purpose === "invite" ? <>Welcome{first ? <>, <em>{first}</em></> : ""}</> : <>New <em>password</em></>}</h1>
          <p className="muted">{info.purpose === "invite" ? "Choose a password for your account." : "Choose a new password."} You will sign in with your email <b>{info.email}</b> and this password.</p>
          <input type="email" autoComplete="username" value={info.email} readOnly hidden />
          <label className="f">Password<span className="hint">At least 8 characters</span><input className={`input ${pw ? (pw.length >= 8 ? "good" : "bad") : ""}`} type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} required />
            {pw && pw.length < 8 && <span className="field-msg">{8 - pw.length} more character{8 - pw.length === 1 ? "" : "s"}</span>}</label>
          <label className="f">Repeat password<input className={`input ${pw2 ? (pw2 === pw ? "good" : "bad") : ""}`} type="password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} required />
            {pw2 && pw2 !== pw && <span className="field-msg">The two passwords are different</span>}
            {pw2 && pw2 === pw && pw.length >= 8 && <span className="field-msg ok">✓ Passwords match</span>}</label>
          {err && <div className="err">{err}</div>}
          <button className="btn fill" disabled={busy}>{busy ? "Saving…" : "Save and sign in"}</button>
        </form>
      ) : (
        <div className="auth-form">
          <div className="eyebrow">IELTS Studio</div>
          <h1>This link <em>doesn't work</em></h1>
          <p className="muted">It has expired (links work for 7 days) or it was already used. Ask your teacher for a new link — or sign in if you already have a password.</p>
          <button className="btn fill" onClick={() => nav("/", { replace: true })}>Go to sign in</button>
        </div>
      )}
    </div>
  );
}
