/**
 * Cloudflare Pages Function: /api/presets
 * Handles real-time shared Quick Presets stored in Cloudflare D1 (binding: env.DB)
 */

const JSON_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: JSON_HEADERS });
}

export async function onRequestGet({ env }) {
  if (!env.DB) {
    return json({ ok: false, error: 'D1 database binding "DB" not configured.' }, 503);
  }
  try {
    const { results } = await env.DB.prepare(
      'SELECT id, name, board46, board76, board134, turn45, turn90, turn135, created_at FROM shared_presets ORDER BY created_at DESC LIMIT 60'
    ).all();

    const presets = results.map((r) => ({
      id: r.id,
      name: r.name,
      config: {
        board46: r.board46,
        board76: r.board76,
        board134: r.board134,
        turn45: r.turn45,
        turn90: r.turn90,
        turn135: r.turn135,
      },
      createdAt: r.created_at,
      builtin: false,
      cloud: true,
    }));

    return json({ ok: true, presets });
  } catch (err) {
    return json({ ok: false, error: err.message }, 500);
  }
}

export async function onRequestPost({ request, env }) {
  if (!env.DB) {
    return json({ ok: false, error: 'D1 database binding "DB" not configured.' }, 503);
  }
  try {
    const body = await request.json();
    const name = String(body.name || '').trim().slice(0, 20);
    const c = body.config || {};
    const nums = [c.board46, c.board76, c.board134, c.turn45, c.turn90, c.turn135].map(Number);

    if (!name || nums.some((n) => !Number.isInteger(n) || n < 0 || n > 20)) {
      return json({ ok: false, error: '無效的預設名稱或數量參數。' }, 400);
    }

    const id = `preset-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const now = Date.now();

    await env.DB.prepare(
      'INSERT INTO shared_presets (id, name, board46, board76, board134, turn45, turn90, turn135, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
    )
      .bind(id, name, nums[0], nums[1], nums[2], nums[3], nums[4], nums[5], now)
      .run();

    return json(
      {
        ok: true,
        preset: {
          id,
          name,
          config: {
            board46: nums[0],
            board76: nums[1],
            board134: nums[2],
            turn45: nums[3],
            turn90: nums[4],
            turn135: nums[5],
          },
          createdAt: now,
          builtin: false,
          cloud: true,
        },
      },
      201
    );
  } catch (err) {
    return json({ ok: false, error: err.message }, 500);
  }
}

export async function onRequestDelete({ request, env }) {
  if (!env.DB) {
    return json({ ok: false, error: 'D1 database binding "DB" not configured.' }, 503);
  }
  try {
    const url = new URL(request.url);
    const id = url.searchParams.get('id');
    if (!id) {
      return json({ ok: false, error: 'Missing id' }, 400);
    }
    await env.DB.prepare('DELETE FROM shared_presets WHERE id = ?').bind(id).run();
    return json({ ok: true, id });
  } catch (err) {
    return json({ ok: false, error: err.message }, 500);
  }
}
