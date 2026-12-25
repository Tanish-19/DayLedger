"use client";

import { useLinkStatus } from "next/link";

export function NavigationStatus() {
  const { pending } = useLinkStatus();
  if (!pending) return null;
  return <span className="nav-pending" role="status"><span className="sr-only">Loading page</span></span>;
}
