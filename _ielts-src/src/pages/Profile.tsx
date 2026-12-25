import { useEffect, useRef, useState } from "react";
import { supabase } from "../lib/supabase";
import { useAuth } from "../auth";
import ShortcutsCard from "../components/ShortcutsCard";
import { ZONES, myTz, offset } from "../lib/tz";
import { BANDS, type Profile as P } from "../lib/types";
import { Avatar, Icon, Spinner, useToast } from "../components/ui";

export default function Profile() {
  const { profile, isAdmin, ielts, refreshProfile } = useAuth();
  const toast = useToast();
  const [f, setF] = useState<Partial<P>>({});
  const [pw, setPw] = useState({ a: "", b: "" });
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  useEffect(() => { if (profile) setF(profile); }, [profile?.id]); // not on every refresh, or unsaved fields would be lost
  if (!profile) return <Spinner />;

  async function save() {
    setBusy(true);
    const { error } = await supabase.from("profiles").update({
      full_name: f.full_name, bio: f.bio, phone: f.phone, timezone: f.timezone || null, target_band: f.target_band ?? null,
    }).eq("id", profile!.id);
    setBusy(false);
    if (error) return toast(error.message);
    await refreshProfile(); toast("Profile saved");
  }
  async function avatar(file?: File) {
    if (!file) return;
    const path = `${profile!.id}/avatar-${Date.now()}.${file.name.split(".").pop()}`;
    const { error } = await supabase.storage.from("avatars").upload(path, file, { upsert: true });
    if (error) return toast(error.message);
    const url = supabase.storage.from("avatars").getPublicUrl(path).data.publicUrl;
    await supabase.from("profiles").update({ avatar_url: url }).eq("id", profile!.id);
    await refreshProfile(); toast("Photo updated");
  }
  async function changePw() {
    if (pw.a.length < 6) return toast("At least 6 characters");
    if (pw.a !== pw.b) return toast("Passwords don't match");
    const { error } = await supabase.auth.updateUser({ password: pw.a });
    if (error) return toast(error.message);
    setPw({ a: "", b: "" }); toast("Password changed");
  }

  return (
    <div style={{ maxWidth: 860 }}>
      <div className="page-head"><div><div className="eyebrow">Account</div><h1>{isAdmin ? <>Teacher <em>profile</em></> : <>My <em>profile</em></>}</h1></div></div>
      <div className="card" style={{ marginBottom: 22 }}>
        <div className="row" style={{ gap: 24, alignItems: "flex-start" }}>
          <div className="stack" style={{ alignItems: "center" }}>
            <Avatar p={profile} lg />
            <button className="btn quiet sm" onClick={() => fileRef.current?.click()}>{Icon.upload} Photo</button>
            <input ref={fileRef} hidden type="file" accept="image/*" onChange={(e) => avatar(e.target.files?.[0])} />
          </div>
          <div className="stack" style={{ flex: 1 }}>
            <div className="grid g2">
              <label className="f">Full name<input className="input" value={f.full_name ?? ""} onChange={(e) => setF({ ...f, full_name: e.target.value })} /></label>
              <label className="f">Login<input className="input" disabled value={profile.username ?? profile.email ?? ""} /></label>
              <label className="f">Phone / Telegram<input className="input" value={f.phone ?? ""} onChange={(e) => setF({ ...f, phone: e.target.value })} /></label>
              <label className="f">Time zone<span className="hint">Times on the site follow your device's clock ({myTz().replace(/_/g, " ")}). Your teacher sees class times in your local time too.</span>
                <select className="input" value={f.timezone ?? myTz()} onChange={(e) => setF({ ...f, timezone: e.target.value })}>
                  {ZONES.map((z) => <option key={z} value={z}>{z.replace(/_/g, " ")} ({offset(z)})</option>)}
                </select></label>
              {!isAdmin && ielts && <label className="f">Target band
                <select className="input" value={f.target_band ?? ""} onChange={(e) => setF({ ...f, target_band: e.target.value ? +e.target.value : null })}>
                  <option value="">—</option>{BANDS.map((b) => <option key={b} value={b}>{b.toFixed(1)}</option>)}
                </select></label>}
            </div>
            <label className="f">{isAdmin ? "About me (students see this)" : "About me"}<textarea className="input" value={f.bio ?? ""} onChange={(e) => setF({ ...f, bio: e.target.value })} /></label>
            <div><button className="btn fill" disabled={busy} onClick={save}>Save profile</button></div>
          </div>
        </div>
      </div>
      {!isAdmin && ielts && profile.current_band && (
        <div className="card plain row" style={{ marginBottom: 22 }}>
          <span className="band">{Number(profile.current_band).toFixed(1)}</span>
          <div><b>Latest writing band</b><div className="muted small">{profile.target_band ? `Target ${Number(profile.target_band).toFixed(1)}` : "Set a target band above"}</div></div>
        </div>
      )}
      {isAdmin && <ShortcutsCard />}
      {isAdmin && <JulYeraCard />}
      <div className="card plain">
        <h3 style={{ marginBottom: 12 }}>Change password</h3>
        <div className="grid g2">
          <label className="f">New password<span className="hint">At least 8 characters</span><input className="input" type="password" autoComplete="new-password" value={pw.a} onChange={(e) => setPw({ ...pw, a: e.target.value })} /></label>
          <label className="f">Repeat the new password<input className={`input ${pw.b ? (pw.b === pw.a ? "good" : "bad") : ""}`} type="password" autoComplete="new-password" value={pw.b} onChange={(e) => setPw({ ...pw, b: e.target.value })} />{pw.b && pw.b !== pw.a && <span className="field-msg bad">The two passwords don't match yet</span>}</label>
        </div>
        <button className="btn sm" style={{ marginTop: 12 }} onClick={changePw}>{Icon.key} Update password</button>
      </div>
    </div>
  );
}

function JulYeraCard() {
  const { profile, refreshProfile } = useAuth();
  const toast = useToast();
  const [tg, setTg] = useState(profile?.julyera_telegram_id ? String(profile.julyera_telegram_id) : "");
  const [connected, setConnected] = useState<boolean | null>(null);
  const [key, setKey] = useState("");
  useEffect(() => { supabase.rpc("julyera_connected").then(({ data }) => setConnected(!!data)); }, []);
  async function saveTg() {
    const v = tg.trim();
    if (v && !/^\d{5,15}$/.test(v)) return toast("Telegram ID is a number, e.g. 123456789");
    const { error } = await supabase.from("profiles").update({ julyera_telegram_id: v ? +v : null }).eq("id", profile!.id);
    if (error) return toast(error.message);
    await refreshProfile(); toast(v ? "Classes and checks will go to your JulYera" : "JulYera turned off for you");
  }
  async function newKey() {
    const { data, error } = await supabase.rpc("generate_julyera_secret");
    if (error) return toast(error.message);
    setKey(String(data)); setConnected(true);
  }
  return (
    <div className="card plain" style={{ marginBottom: 22 }}>
      <h3 style={{ marginBottom: 6 }}>JulYera assistant</h3>
      <p className="muted small" style={{ marginBottom: 12 }}>Every class you schedule and every essay a student submits for checking appears in JulYera as its own task, with a reminder. Changes and cancellations follow automatically.</p>
      <div className="row" style={{ gap: 10, flexWrap: "wrap" }}>
        <input className="input" style={{ maxWidth: 240 }} inputMode="numeric" placeholder="Your Telegram ID" value={tg} onChange={(e) => setTg(e.target.value)} />
        <button className="btn sm" onClick={saveTg}>Save</button>
        <span className="muted small">{connected === null ? "" : connected ? "✓ Platform linked to JulYera" : "Not linked yet"}</span>
      </div>
      <p className="muted small" style={{ marginTop: 8 }}>Send /start to the JulYera bot; your Telegram ID is the number in your JulYera profile (or ask @userinfobot).</p>
      {profile?.is_owner && (
        <div style={{ marginTop: 14 }}>
          <button className="btn quiet sm" onClick={newKey}>{connected ? "Make a new link key" : "Create link key"}</button>
          {key && <div style={{ marginTop: 10, padding: 12, borderRadius: 12, background: "var(--paper-2)" }}>
            <div className="small"><b>Link key</b> (shown once): put it on Render as <code>IELTS_SYNC_SECRET</code> for JulYera.</div>
            <code style={{ wordBreak: "break-all", userSelect: "all" }}>{key}</code>
            <div><button className="btn sm" style={{ marginTop: 8 }} onClick={() => { navigator.clipboard?.writeText(key); toast("Copied"); }}>Copy</button></div>
          </div>}
        </div>
      )}
    </div>
  );
}
