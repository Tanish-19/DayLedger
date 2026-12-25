"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

export function ViewerGate({ granted }: { granted: boolean }) {
  const router = useRouter();
  const attempted = useRef(false);
  const [status, setStatus] = useState(granted ? "" : "Open the private link shared with you.");
  useEffect(() => {
    if (attempted.current) return;
    const token = window.location.hash.slice(1);
    if (!token) return;
    attempted.current = true;
    async function connect() {
      setStatus("Checking your private link…");
      try {
        const response = await fetch("/api/viewer", {
          method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token }),
        });
        const result = await response.json();
        setStatus(response.ok ? "" : result.message || "This viewing link is unavailable.");
        if (response.ok) router.refresh();
      } catch {
        setStatus("Could not open this link. Reconnect and reload the page.");
      }
    }
    void connect();
  }, [router]);
  return status && <p role="status" className="muted">{status}</p>;
}
