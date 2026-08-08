import { NextResponse } from "next/server";
import { ensureReady, sql } from "@/app/data/db";

export const dynamic = "force-dynamic";

export async function GET() {
  await ensureReady();
  const trips = await sql`
    SELECT id, title, location, year, sort_order::double precision AS "order", date_range AS "dateRange", description
    FROM trips
    ORDER BY year DESC, sort_order DESC
  `;
  return NextResponse.json(trips);
}

export async function POST(req: Request) {
  await ensureReady();
  const body = await req.json();
  const id = "t" + Date.now();
  const order = Date.now();
  const parsedYear = parseInt(body.year, 10);
  const year = Number.isNaN(parsedYear) ? new Date().getFullYear() : parsedYear;

  const [trip] = await sql`
    INSERT INTO trips (id, title, location, year, sort_order, date_range, description)
    VALUES (
      ${id},
      ${(body.title ?? "").trim()},
      ${(body.location ?? "").trim()},
      ${year},
      ${order},
      ${(body.dateRange ?? "").trim()},
      ${(body.description ?? "").trim()}
    )
    RETURNING id, title, location, year, sort_order::double precision AS "order", date_range AS "dateRange", description
  `;
  return NextResponse.json(trip, { status: 201 });
}
