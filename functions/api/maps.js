/**
 * Cloudflare Pages Function: /api/maps
 * Handles real-time shared user-contributed Wood Maze combinations in Cloudflare D1 (binding: env.DB)
 */

const JSON_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
};

const VALID_BOARDS = new Set([46, 76, 134]);
const VALID_ANGLES = new Set([45, 90, 135]);

function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: JSON_HEADERS });
}

export async function onRequestGet({ env }) {
  if (!env.DB) {
    return json({ ok: false, error: 'D1 database binding "DB" not configured.' }, 503);
  }
  try {
    const { results } = await env.DB.prepare(
      'SELECT id, boards_json, turns_json, board46, board76, board134, turn45, turn90, turn135, created_at FROM custom_maps ORDER BY created_at DESC LIMIT 300'
    ).all();

    const maps = results.map((r) => ({
      id: r.id,
      boards: JSON.parse(r.boards_json),
      turns: JSON.parse(r.turns_json),
      counts: {
        board46: r.board46,
        board76: r.board76,
        board134: r.board134,
        turn45: r.turn45,
        turn90: r.turn90,
        turn135: r.turn135,
      },
      createdAt: r.created_at,
      cloud: true,
    }));

    return json({ ok: true, maps });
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
    const boards = Array.isArray(body.boards) ? body.boards.map(Number) : [];
    const turns = Array.isArray(body.turns) ? body.turns : [];

    if (boards.length !== 4 || !boards.every((b) => VALID_BOARDS.has(b))) {
      return json({ ok: false, error: '木板必須為 4 塊（46 / 76 / 134 cm）。' }, 400);
    }

    if (
      turns.length !== 3 ||
      !turns.every((t) => VALID_ANGLES.has(Number(t.angle)) && (t.dir === 'L' || t.dir === 'R'))
    ) {
      return json({ ok: false, error: '轉角必須為 3 個（左／右轉 45° / 90° / 135°）。' }, 400);
    }

    const cleanTurns = turns.map((t) => ({
      angle: Number(t.angle),
      dir: t.dir,
      label: `${t.dir === 'R' ? '右轉' : '左轉'} ${Number(t.angle)}°`,
    }));

    const board46 = boards.filter((b) => b === 46).length;
    const board76 = boards.filter((b) => b === 76).length;
    const board134 = boards.filter((b) => b === 134).length;
    const turn45 = cleanTurns.filter((t) => t.angle === 45).length;
    const turn90 = cleanTurns.filter((t) => t.angle === 90).length;
    const turn135 = cleanTurns.filter((t) => t.angle === 135).length;

    const id = `U${String(Date.now()).slice(-5)}`;
    const now = Date.now();

    await env.DB.prepare(
      'INSERT INTO custom_maps (id, boards_json, turns_json, board46, board76, board134, turn45, turn90, turn135, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    )
      .bind(
        id,
        JSON.stringify(boards),
        JSON.stringify(cleanTurns),
        board46,
        board76,
        board134,
        turn45,
        turn90,
        turn135,
        now
      )
      .run();

    return json(
      {
        ok: true,
        map: {
          id,
          boards,
          turns: cleanTurns,
          counts: { board46, board76, board134, turn45, turn90, turn135 },
          createdAt: now,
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
    await env.DB.prepare('DELETE FROM custom_maps WHERE id = ?').bind(id).run();
    return json({ ok: true, id });
  } catch (err) {
    return json({ ok: false, error: err.message }, 500);
  }
}
