import { Icon, useToast } from "./ui";

export type Invite = { token: string; expires: string; email: string; name?: string; purpose: "invite" | "reset" };

export const inviteLink = (token: string) => `${location.origin}${location.pathname}#/welcome/${token}`;

export function inviteText(i: Invite) {
  const first = (i.name || "").trim().split(" ")[0];
  const until = new Date(i.expires).toLocaleDateString("en-GB", { day: "numeric", month: "long" });
  return i.purpose === "invite"
    ? `Hi${first ? ` ${first}` : ""}! Your IELTS Studio account is ready.\n\n1. Open this link and choose your password (the link works until ${until}):\n${inviteLink(i.token)}\n\n2. After that, sign in at ${location.origin}${location.pathname} with your email ${i.email} and your password.`
    : `Hi${first ? ` ${first}` : ""}! Here is a link to set a new password for IELTS Studio (it works until ${until}):\n${inviteLink(i.token)}\n\nThen sign in with your email ${i.email} and the new password.`;
}

/** The one-time link for a student, with ready-made message and share buttons. */
export function InviteBox({ invite }: { invite: Invite }) {
  const toast = useToast();
  const text = inviteText(invite);
  const link = inviteLink(invite.token);
  return (
    <div className="stack">
      <p>Send this message to <b>{invite.name || invite.email}</b>. They open the link, choose their own password, and from then on sign in with <b>{invite.email}</b>.</p>
      <div className="invite-msg">{text}</div>
      <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
        <button className="btn fill sm" onClick={() => { navigator.clipboard.writeText(text); toast("Message copied"); }}>{Icon.copy} Copy message</button>
        <a className="btn quiet sm" href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener">WhatsApp</a>
        <a className="btn quiet sm" href={`https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent(text.replace(link, "").trim())}`} target="_blank" rel="noopener">Telegram</a>
        <button className="btn quiet sm" onClick={() => { navigator.clipboard.writeText(link); toast("Link copied"); }}>Copy link only</button>
      </div>
      <p className="muted small">The link works once, for 7 days. Lost it or it expired? Open the student and press “Password link” for a new one — the old link stops working.</p>
    </div>
  );
}
