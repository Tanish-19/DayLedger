"use client";

import { useEffect, useState } from "react";
import { Bell, X } from "lucide-react";
import { kolkataNow } from "@/lib/dates";
import { Button } from "./ui/button";

export function Reminder({ time, lastDate }: { time: string; lastDate: string | undefined }) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const tick = () => {
      const now = kolkataNow();
      let dismissed: string | null = null;
      try { dismissed = localStorage.getItem("dayledger-reminder-dismissed"); } catch {}
      setVisible(now.time >= time.slice(0, 5) && lastDate !== now.date && dismissed !== now.date);
    };
    tick();
    const interval = window.setInterval(tick, 30_000);
    window.addEventListener("focus", tick);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", tick);
    };
  }, [lastDate, time]);
  if (!visible) return null;
  return <div className="notice reminder"><Bell size={18} /><span>Have any expenses to log for today?</span><Button type="button" variant="ghost" aria-label="Dismiss today’s reminder" onClick={() => {
    try { localStorage.setItem("dayledger-reminder-dismissed", kolkataNow().date); } catch {}
    setVisible(false);
  }}><X size={17} /></Button></div>;
}
