import { neon } from "@neondatabase/serverless";
import { buildSeedPhotos, DEFAULT_TRIPS } from "./seed";

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is not set — add it to .env.local");
}

/** Neon HTTP client. Server-only: this module must never be imported by a client component. */
export const sql = neon(process.env.DATABASE_URL);

let readyPromise: Promise<void> | null = null;

async function initSchema(): Promise<void> {
  await sql`
    CREATE TABLE IF NOT EXISTS trips (
      id          text   PRIMARY KEY,
      title       text   NOT NULL DEFAULT '',
      location    text   NOT NULL DEFAULT '',
      year        int    NOT NULL DEFAULT 0,
      sort_order  bigint NOT NULL DEFAULT 0,
      date_range  text   NOT NULL DEFAULT '',
      description text   NOT NULL DEFAULT ''
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS photos (
      id       text      PRIMARY KEY,
      url      text      NOT NULL DEFAULT '',
      caption  text      NOT NULL DEFAULT '',
      date     text      NOT NULL DEFAULT '',
      tags     text[]    NOT NULL DEFAULT '{}',
      trip_id  text      REFERENCES trips(id) ON DELETE SET NULL,
      seq      bigserial
    )
  `;

  const rows = (await sql`SELECT count(*)::int AS count FROM trips`) as {
    count: number;
  }[];
  if (rows[0]?.count === 0) {
    for (const t of DEFAULT_TRIPS) {
      await sql`
        INSERT INTO trips (id, title, location, year, sort_order, date_range, description)
        VALUES (${t.id}, ${t.title}, ${t.location}, ${t.year}, ${t.order}, ${t.dateRange}, ${t.description})
      `;
    }
    // Sequential inserts so `seq` (bigserial) reflects seed order.
    for (const p of buildSeedPhotos()) {
      await sql`
        INSERT INTO photos (id, url, caption, date, tags, trip_id)
        VALUES (${p.id}, ${p.url}, ${p.caption}, ${p.date}, ${p.tags}, ${p.tripId})
      `;
    }
  }
}

/** Create tables and seed sample data once per server process (idempotent). */
export function ensureReady(): Promise<void> {
  if (!readyPromise) {
    readyPromise = initSchema().catch((err) => {
      // Reset so a transient failure can be retried on the next request.
      readyPromise = null;
      throw err;
    });
  }
  return readyPromise;
}
