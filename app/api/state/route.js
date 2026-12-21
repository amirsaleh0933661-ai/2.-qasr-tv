import { neon } from "@neondatabase/serverless";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function getSql() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not configured");
  return neon(url);
}

async function ensureTable(sql) {
  try {
    await sql`
      CREATE TABLE IF NOT EXISTS qasr_tv_state (
        state_key TEXT PRIMARY KEY,
        payload JSONB NOT NULL DEFAULT '{"rules":[],"queue":[]}'::jsonb,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;
  } catch (error) {
    // Concurrent first requests can race while PostgreSQL creates the table type.
    // If another request completed the same CREATE TABLE, continue with that table.
    const message = String(error?.message || "");
    if (
      !message.includes("pg_type_typname_nsp_index") &&
      !message.toLowerCase().includes("duplicate key value")
    ) {
      throw error;
    }
  }
}

export async function GET() {
  try {
    const sql = getSql();
    await ensureTable(sql);
    const rows = await sql`SELECT payload, updated_at FROM qasr_tv_state WHERE state_key = 'main' LIMIT 1`;
    const state = rows[0]?.payload ?? { rules: [], queue: [] };
    return Response.json({ ok: true, state, updatedAt: rows[0]?.updated_at ?? null }, {
      headers: { "Cache-Control": "no-store" }
    });
  } catch (error) {
    console.error("Qasr TV state read failed:", error?.message);
    return Response.json({ ok: false, error: "اتصال به دیتابیس برقرار نشد." }, { status: 500 });
  }
}

export async function PUT(request) {
  try {
    const body = await request.json();
    if (!body || !Array.isArray(body.rules) || !Array.isArray(body.queue)) {
      return Response.json({ ok: false, error: "ساختار اطلاعات نامعتبر است." }, { status: 400 });
    }
    if (body.rules.length > 300 || body.queue.length > 5000) {
      return Response.json({ ok: false, error: "تعداد اطلاعات بیش از حد مجاز است." }, { status: 413 });
    }
    const sql = getSql();
    await ensureTable(sql);
    const payload = JSON.stringify({ rules: body.rules, queue: body.queue });
    await sql`
      INSERT INTO qasr_tv_state (state_key, payload, updated_at)
      VALUES ('main', ${payload}::jsonb, NOW())
      ON CONFLICT (state_key)
      DO UPDATE SET payload = EXCLUDED.payload, updated_at = NOW()
    `;
    return Response.json({ ok: true });
  } catch (error) {
    console.error("Qasr TV state write failed:", error?.message);
    return Response.json({ ok: false, error: "ذخیره اطلاعات در دیتابیس ناموفق بود." }, { status: 500 });
  }
}
