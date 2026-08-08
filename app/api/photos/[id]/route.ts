import { NextResponse } from "next/server";
import { ensureReady, sql } from "@/app/data/db";

export const dynamic = "force-dynamic";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  await ensureReady();
  const { id } = await params;
  const body = await req.json();
  const tags: string[] = Array.isArray(body.tags) ? body.tags : [];
  const tripId: string | null = body.tripId || null;

  const [photo] = await sql`
    UPDATE photos SET
      url     = ${(body.url ?? "").trim()},
      caption = ${(body.caption ?? "").trim()},
      date    = ${(body.date ?? "").trim()},
      tags    = ${tags},
      trip_id = ${tripId}
    WHERE id = ${id}
    RETURNING id, url, caption, date, tags, trip_id AS "tripId"
  `;
  if (!photo) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(photo);
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  await ensureReady();
  const { id } = await params;
  await sql`DELETE FROM photos WHERE id = ${id}`;
  return NextResponse.json({ ok: true });
}
