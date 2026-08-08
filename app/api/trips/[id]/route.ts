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
  const parsedYear = parseInt(body.year, 10);
  const year = Number.isNaN(parsedYear) ? null : parsedYear;

  const [trip] = await sql`
    UPDATE trips SET
      title       = ${(body.title ?? "").trim()},
      location    = ${(body.location ?? "").trim()},
      year        = COALESCE(${year}, year),
      date_range  = ${(body.dateRange ?? "").trim()},
      description = ${(body.description ?? "").trim()}
    WHERE id = ${id}
    RETURNING id, title, location, year, sort_order::double precision AS "order", date_range AS "dateRange", description
  `;
  if (!trip) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(trip);
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  await ensureReady();
  const { id } = await params;
  // photos.trip_id has ON DELETE SET NULL, so the trip's photos become standalone.
  await sql`DELETE FROM trips WHERE id = ${id}`;
  return NextResponse.json({ ok: true });
}
