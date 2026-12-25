import { manifest } from "@/lib/pwa";

export function GET() {
  return Response.json(manifest("/view"), { headers: { "Content-Type": "application/manifest+json" } });
}
