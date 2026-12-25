import { LedgerPage } from "@/components/ledger-page";
import type { Query } from "@/lib/query";

export const dynamic = "force-dynamic";
export default async function AdminPage({ params, searchParams }: {
  params: Promise<{ section?: string[] }>; searchParams: Promise<Query>;
}) {
  return <LedgerPage segments={(await params).section ?? []} query={await searchParams} viewer={false} />;
}
