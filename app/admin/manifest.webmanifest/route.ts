import { manifest } from "@/lib/pwa";

export function GET() {
  return Response.json(manifest("/admin"), { headers: { "Content-Type": "application/manifest+json" } });
}
