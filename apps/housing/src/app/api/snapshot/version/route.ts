import { loadActiveSnapshotVersion } from "@/lib/snapshot-store";

export const dynamic = "force-dynamic";

export async function GET() {
  const updatedAt = await loadActiveSnapshotVersion();
  return Response.json({ updatedAt }, { headers: { "Cache-Control": "no-store" } });
}
