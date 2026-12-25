"use client";

import { useEffect, useState } from "react";
import { Moon, Sun, Monitor, Download, WifiOff } from "lucide-react";
import { Button } from "./ui/button";

const schemeKey = "dayledger-theme";
type Scheme = "light" | "dark" | "system";
const modes = [{ name: "light", Icon: Sun }, { name: "dark", Icon: Moon }, { name: "system", Icon: Monitor }] as const;
type InstallPrompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
let availablePrompt: InstallPrompt | undefined;

export function Runtime() {
  const [offline, setOffline] = useState(false);
  const [toast, setToast] = useState("");
  useEffect(() => {
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      void navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
    const change = () => setOffline(!navigator.onLine);
    let timer = 0;
    const announce = (event: Event) => {
      const message = (event as CustomEvent<string>).detail;
      setToast(message);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setToast(""), 4200);
    };
    const install = (event: Event) => {
      event.preventDefault();
      availablePrompt = event as InstallPrompt;
      window.dispatchEvent(new Event("dayledger-install"));
    };
    const installed = () => {
      availablePrompt = undefined;
      window.dispatchEvent(new Event("dayledger-install"));
    };
    change();
    window.addEventListener("offline", change);
    window.addEventListener("dayledger-toast", announce);
    window.addEventListener("online", change);
    window.addEventListener("beforeinstallprompt", install);
    window.addEventListener("appinstalled", installed);
    return () => {
      window.removeEventListener("offline", change);
      window.removeEventListener("dayledger-toast", announce);
      window.clearTimeout(timer);
      window.removeEventListener("online", change);
      window.removeEventListener("beforeinstallprompt", install);
      window.removeEventListener("appinstalled", installed);
    };
  }, []);
  return <>{offline && <div className="offline-status" role="status"><WifiOff size={17} /> You’re offline. Reconnect to view current records or submit changes.</div>}{toast && <div className="toast" role="status">{toast}</div>}</>;
}

export function Appearance() {
  const [scheme, setScheme] = useState<Scheme>("system");
  useEffect(() => {
    const observer = new MutationObserver(() => setScheme((document.documentElement.dataset.theme || "system") as Scheme));
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    queueMicrotask(() => setScheme((document.documentElement.dataset.theme || "system") as Scheme));
    return () => observer.disconnect();
  }, []);
  function change(value: Scheme) {
    document.documentElement.setAttribute("data-theme", value);
    try { localStorage.setItem(schemeKey, value); } catch {}
  }
  return <div className="theme-switch" aria-label="App appearance">{modes.map(({ name, Icon }) =>
    <Button key={name} type="button" variant="outline" aria-pressed={name === scheme} onClick={() => change(name)}><Icon size={17} />{name}</Button>)}</div>;
}
export function InstallApp() {
  const [prompt, setPrompt] = useState(false);
  const [standalone, setStandalone] = useState(false);
  useEffect(() => {
    const update = () => {
      setPrompt(Boolean(availablePrompt));
      setStandalone(window.matchMedia("(display-mode: standalone)").matches || Boolean((navigator as Navigator & { standalone?: boolean }).standalone));
    };
    update();
    window.addEventListener("dayledger-install", update);
    return () => window.removeEventListener("dayledger-install", update);
  }, []);
  async function install() {
    await availablePrompt?.prompt();
    await availablePrompt?.userChoice;
    availablePrompt = undefined;
    setPrompt(false);
  }
  if (standalone) return <p className="muted">DayLedger is installed on this device.</p>;
  return prompt ? <Button type="button" variant="outline" onClick={install}><Download size={17} /> Install DayLedger</Button> :
    <p className="muted">On iPhone, open Safari’s Share menu and choose Add to Home Screen. On other devices, look for Install app in your browser menu.</p>;
}
