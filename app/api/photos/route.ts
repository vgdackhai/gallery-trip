import { NextResponse } from "next/server";
import { ensureReady, sql } from "@/app/data/db";

export const dynamic = "force-dynamic";

export async function GET() {
  await ensureReady();
  const photos = await sql`
    SELECT id, url, caption, date, tags, trip_id AS "tripId"
    FROM photos
    ORDER BY seq ASC
  `;
  return NextResponse.json(photos);
}

export async function POST(req: Request) {
  await ensureReady();
  const body = await req.json();
  const id = "p" + Date.now();
  const tags: string[] = Array.isArray(body.tags) ? body.tags : [];
  const tripId: string | null = body.tripId || null;

  const [photo] = await sql`
    INSERT INTO photos (id, url, caption, date, tags, trip_id)
    VALUES (
      ${id},
      ${(body.url ?? "").trim()},
      ${(body.caption ?? "").trim()},
      ${(body.date ?? "").trim()},
      ${tags},
      ${tripId}
    )
    RETURNING id, url, caption, date, tags, trip_id AS "tripId"
  `;
  return NextResponse.json(photo, { status: 201 });
}
