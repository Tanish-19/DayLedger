import type { Metadata } from "next";

export const metadata: Metadata = { manifest: "/admin/manifest.webmanifest" };
export default function LedgerLayout({ children }: { children: React.ReactNode }) { return children; }
