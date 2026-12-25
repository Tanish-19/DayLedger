import { adminAccess, viewerAccess } from "@/lib/access";
import { signedReceipt } from "@/lib/receipts";
import { uuid } from "@/lib/validation";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const id = uuid.safeParse(searchParams.get("id"));
  const access = searchParams.get("scope") === "viewer" ? await viewerAccess() : await adminAccess();
  if (!access || !id.success) return new Response("Receipt unavailable.", { status: 404 });
  const { data } = await access.db.from("receipts").select("object_path,mime_type,filename")
    .eq("owner_id", access.owner).eq("expense_id", id.data).maybeSingle();
  if (!data) return new Response("Receipt unavailable.", { status: 404 });
  try {
    const url = await signedReceipt(data.object_path);
    if (!url) return new Response("Receipt unavailable.", { status: 404 });
    const file = await fetch(url, { cache: "no-store" });
    if (!file.ok) return new Response("Receipt could not be opened.", { status: 502 });
    return new Response(file.body, { headers: {
      "Content-Type": data.mime_type,
      "Content-Disposition": "inline; filename*=UTF-8''" + encodeURIComponent(data.filename).replace(/['()]/g, char => "%" + char.charCodeAt(0).toString(16)),
      "Cache-Control": "private, no-store",
    } });
  } catch {
    return new Response("Receipt could not be opened.", { status: 502 });
  }
}
