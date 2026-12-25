import type { Metadata } from "next";

export const metadata: Metadata = { manifest: "/view/manifest.webmanifest" };
export default function LedgerLayout({ children }: { children: React.ReactNode }) { return children; }
