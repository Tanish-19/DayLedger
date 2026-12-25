"use client";

import { useState } from "react";
import { Copy, Share2 } from "lucide-react";
import { ActionForm } from "./action-form";
import { Button } from "./ui/button";

export function ViewerLink({ active }: { active: boolean }) {
  const [url, setUrl] = useState("");
  const [feedback, setFeedback] = useState("");
  const [share, setShare] = useState(false);
  return <>
    <p className="muted">{active ? "A private viewing link is active. Creating a new link immediately revokes the previous one." : "Create a private link your family can open without an account."}</p>
    <ActionForm intent="viewer-renew" label={active ? "Regenerate viewing link" : "Create viewing link"} confirm={active ? "Create a new link and revoke the current one?" : undefined} onSuccess={result => { setUrl(result.url ?? ""); setShare(Boolean(navigator.share)); setFeedback(""); }} />
    {url && active && <div className="link-result"><label>Private viewing link<input readOnly value={url} onFocus={event => event.currentTarget.select()} /></label><p className="muted">Copy this link now. For security, DayLedger only keeps its hash.</p>
      <div className="button-row"><Button type="button" variant="outline" onClick={async () => {
        try { await navigator.clipboard.writeText(url); setFeedback("Link copied."); } catch { setFeedback("Select and copy the link above."); }
      }}><Copy size={16} />Copy link</Button>
      {share && <Button type="button" variant="outline" onClick={async () => {
        try { await navigator.share({ title: "DayLedger family access", url }); } catch { /* Share can be cancelled. */ }
      }}><Share2 size={16} />Share link</Button>}</div>
      {feedback && <p role="status" className="muted">{feedback}</p>}
    </div>}
    {active && <ActionForm intent="viewer-revoke" label="Revoke viewing link" danger confirm="Revoke family access immediately?" onSuccess={() => setUrl("")} />}
  </>;
}
