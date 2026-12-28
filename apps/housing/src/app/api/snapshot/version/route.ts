import { loadActiveSnapshot } from "@/lib/snapshot-store";

export const dynamic = "force-dynamic";

export async function GET() {
  const { data } = await loadActiveSnapshot();
  return Response.json({ updatedAt: data.updatedAt }, { headers: { "Cache-Control": "no-store" } });
}
