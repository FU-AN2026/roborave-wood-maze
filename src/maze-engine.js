/**
 * RoboRAVE Wood Maze Geometry & Combination Engine
 * Computes valid non-self-intersecting 4-board + 3-turn mazes
 * with exact board lengths (46, 76, 134 cm), width (24 cm),
 * and triangular angle connectors (45°, 135°) / 90° joints.
 */

export const BOARD_WIDTH = 24;
export const BOARD_LENGTHS = [46, 76, 134];
export const TURN_ANGLES = [45, 90, 135];

const DEG2RAD = Math.PI / 180;

/**
 * Validate whether a custom 4-board + 3-turn geometry has no board overlaps
 */
export function validateCustomMaze(boards, turns) {
  const cleanTurns = turns.map((t) => ({
    angle: Number(t.angle),
    dir: t.dir,
    label: `${t.dir === 'R' ? '右轉' : '左轉'} ${Number(t.angle)}°`,
  }));
  const geometry = buildMazeGeometry(boards, cleanTurns);
  const valid = isGeometryValid(geometry);
  return {
    valid,
    map: {
      id: 'PREVIEW',
      boards,
      turns: cleanTurns,
      geometry,
    },
  };
}

/**
 * Query the official practice-900 index + any cloud/user-added custom maps
 */
export function queryPracticePool(
  { board46, board76, board134, turn45, turn90, turn135, anyTurns = false },
  customMaps = []
) {
  const index = window.practiceIndex;
  if (!index) {
    return { valid: false, error: '無法讀取練習池索引（practice-900/index-data.js）。', ids: [] };
  }

  const stock = [board46, board76, board134];
  const turns = [turn45, turn90, turn135];
  if ([...stock, ...turns].some((v) => !Number.isSafeInteger(v) || v < 0)) {
    return { valid: false, error: '各欄請填 0 或正整數。', ids: [] };
  }

  const totalBoards = stock[0] + stock[1] + stock[2];
  if (totalBoards < 4) {
    return {
      valid: false,
      error: `庫存加起來至少需要 4 塊板（還差 ${4 - totalBoards} 塊喔！）`,
      ids: [],
    };
  }

  const totalTurns = turns[0] + turns[1] + turns[2];
  if (!anyTurns && totalTurns !== 3) {
    return {
      valid: false,
      error: `三種轉角合計須為 3 次（目前 ${totalTurns} 次）`,
      ids: [],
    };
  }

  const angleKey = ',' + turns.join(',');
  const officialIds = Object.entries(index).flatMap(([key, list]) => {
    if (!anyTurns && !key.endsWith(angleKey)) return [];
    const required = key.split(',', 3).map(Number);
    return required.every((count, i) => count <= stock[i]) ? list : [];
  });

  // Include matching cloud/user-contributed custom maps!
  const matchingCustomIds = customMaps
    .filter((m) => {
      const c = m.counts || {
        board46: m.boards.filter((b) => b === 46).length,
        board76: m.boards.filter((b) => b === 76).length,
        board134: m.boards.filter((b) => b === 134).length,
        turn45: m.turns.filter((t) => t.angle === 45).length,
        turn90: m.turns.filter((t) => t.angle === 90).length,
        turn135: m.turns.filter((t) => t.angle === 135).length,
      };
      const turnsMatch = anyTurns || (c.turn45 === turn45 && c.turn90 === turn90 && c.turn135 === turn135);
      return (
        turnsMatch &&
        c.board46 <= board46 &&
        c.board76 <= board76 &&
        c.board134 <= board134
      );
    })
    .map((m) => m.id);

  const ids = [...officialIds, ...matchingCustomIds];

  if (ids.length === 0) {
    return { valid: false, error: '目前沒有符合庫存與角度條件的練習圖。', ids: [] };
  }

  return { valid: true, error: null, ids, customCount: matchingCustomIds.length };
}

const mapCache = new Map();
let mapSerial = 0;

/**
 * Convert an official practice-900 map payload directly into our normalized geometry
 * preserving 100% exact board & cyan triangle connector coordinates.
 */
function normalizePracticeMap(raw) {
  const boardPieces = raw.pieces.filter((p) => p.kind === 'b');
  const connectorPieces = raw.pieces.filter((p) => p.kind !== 'b');

  const mid = (a, b) => ({ x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 });

  const segments = boardPieces.map((piece, idx) => {
    const c = piece.coords;
    const start = mid(c[0], c[3]);
    const end = mid(c[1], c[2]);
    const center = mid(c[0], c[2]);
    const heading = Math.atan2(end.y - start.y, end.x - start.x);
    return {
      index: idx + 1,
      length: raw.boards[idx],
      start,
      end,
      mid: center,
      heading,
      poly: c.map(([x, y]) => ({ x, y })),
    };
  });

  const connectors = connectorPieces.map((piece, idx) => {
    const poly = piece.coords.map(([x, y]) => ({ x, y }));
    return {
      index: idx + 1,
      angle: raw.turns[idx]?.angle ?? 45,
      dir: raw.turns[idx]?.direction === '右' ? 'R' : 'L',
      poly,
    };
  });

  const startPoint = segments[0].start;
  const endPoint = segments[segments.length - 1].end;

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of raw.pieces) {
    for (const [x, y] of p.coords) {
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
  }

  return {
    id: raw.id,
    boards: raw.boards,
    turns: raw.turns.map((t) => ({
      angle: t.angle,
      dir: t.direction === '右' ? 'R' : 'L',
      label: `${t.direction}轉 ${t.angle}°`,
    })),
    geometry: {
      segments,
      connectors,
      startPoint,
      endPoint,
      bounds: {
        minX,
        minY,
        maxX,
        maxY,
        width: maxX - minX,
        height: maxY - minY,
        cx: (minX + maxX) / 2,
        cy: (minY + maxY) / 2,
      },
    },
  };
}

/**
 * Load an official map from the bundled practiceMapsBundle (0ms instant!)
 * or fall back to ./practice-900/maps/<id>.js if bundle is absent.
 */
export function loadPracticeMapById(id) {
  if (mapCache.has(id)) {
    return Promise.resolve(mapCache.get(id));
  }

  if (window.practiceMapsBundle && window.practiceMapsBundle[id]) {
    const normalized = normalizePracticeMap(window.practiceMapsBundle[id]);
    mapCache.set(id, normalized);
    return Promise.resolve(normalized);
  }

  return new Promise((resolve, reject) => {
    const reqSerial = String(++mapSerial);
    const script = document.createElement('script');
    script.dataset.request = reqSerial;
    script.src = `./practice-900/maps/${id}.js`;

    let settled = false;
    const prevHandler = window.receivePracticeMap;

    window.receivePracticeMap = (rawMap) => {
      if (rawMap && rawMap.id === id) {
        settled = true;
        const normalized = normalizePracticeMap(rawMap);
        mapCache.set(id, normalized);
        script.remove();
        window.receivePracticeMap = prevHandler;
        resolve(normalized);
      } else if (typeof prevHandler === 'function') {
        prevHandler(rawMap);
      }
    };

    const fail = () => {
      if (settled) return;
      settled = true;
      script.remove();
      window.receivePracticeMap = prevHandler;
      reject(new Error(`無法載入地圖 ${id}`));
    };

    script.onerror = fail;
    script.onload = () => {
      if (!settled) fail();
    };
    document.head.append(script);
  });
}

/**
 * Deterministic short hash for Map ID (e.g. "P23159")
 */
function computeMapId(boards, turns) {
  const key = `${boards.join('-')}|${turns.map((t) => `${t.dir}${t.angle}`).join('-')}`;
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const num = (h >>> 0) % 90000 + 10000;
  return `P${num}`;
}

/**
 * Build exact 2D polygon geometry for a 4-board, 3-turn wood maze.
 * Coordinate system: +X right, +Y down (screen / SVG convention).
 * Right turn (R) increases angle (clockwise in screen coords).
 * Left turn (L) decreases angle (counter-clockwise in screen coords).
 */
export function buildMazeGeometry(boards, turns) {
  const W = BOARD_WIDTH;
  const halfW = W / 2;

  const segments = [];
  const connectors = [];

  let cx = 0;
  let cy = 0;
  let heading = 0; // radians, starts facing +X

  const startPoint = { x: 0, y: 0 };

  for (let i = 0; i < boards.length; i++) {
    const len = boards[i];
    const ux = Math.cos(heading);
    const uy = Math.sin(heading);
    // Right normal (clockwise 90°)
    const nx = -uy;
    const ny = ux;

    const sx = cx;
    const sy = cy;
    const ex = cx + ux * len;
    const ey = cy + uy * len;

    // 4 corners of board rectangle: start-left, end-left, end-right, start-right
    const poly = [
      { x: sx - nx * halfW, y: sy - ny * halfW },
      { x: ex - nx * halfW, y: ey - ny * halfW },
      { x: ex + nx * halfW, y: ey + ny * halfW },
      { x: sx + nx * halfW, y: sy + ny * halfW },
    ];

    segments.push({
      index: i + 1,
      length: len,
      start: { x: sx, y: sy },
      end: { x: ex, y: ey },
      mid: { x: (sx + ex) / 2, y: (sy + ey) / 2 },
      heading,
      poly,
    });

    cx = ex;
    cy = ey;

    // If there is a turn after this board, compute exact RoboRAVE joint & 45-45-90 connector
    if (i < turns.length) {
      const turn = turns[i];
      const sign = turn.dir === 'R' ? 1 : -1;
      const rad = turn.angle * DEG2RAD;
      const nextHeading = heading + sign * rad;

      const nux = Math.cos(nextHeading);
      const nuy = Math.sin(nextHeading);
      const nnx = -nuy;
      const nny = nux;

      // Outer and inner corners of the current board's end edge
      const outer = {
        x: ex - sign * nx * halfW,
        y: ey - sign * ny * halfW,
      };
      const inner = {
        x: ex + sign * nx * halfW,
        y: ey + sign * ny * halfW,
      };

      if (turn.angle === 90) {
        // Exact 90° flush right-angle butt joint (no cyan triangle connector)
        cx = ex - ux * halfW + sign * nx * halfW;
        cy = ey - uy * halfW + sign * ny * halfW;
      } else if (turn.angle === 135) {
        // 45-45-90 cyan triangle extends from current board end; next board rests on hypotenuse
        const tip = {
          x: outer.x + ux * W,
          y: outer.y + uy * W,
        };
        const connectorPoly = [outer, inner, tip];
        connectors.push({
          index: i + 1,
          angle: turn.angle,
          dir: turn.dir,
          pivot: inner,
          center: {
            x: (outer.x + inner.x + tip.x) / 3,
            y: (outer.y + inner.y + tip.y) / 3,
          },
          poly: connectorPoly,
        });
        cx = tip.x - sign * nnx * halfW;
        cy = tip.y - sign * nny * halfW;
      } else {
        // 45° turn: 45-45-90 cyan triangle sits flush under next board start; hypotenuse along current board side
        const corner90 = {
          x: inner.x + sign * nnx * W,
          y: inner.y + sign * nny * W,
        };
        const base = {
          x: corner90.x - nux * W,
          y: corner90.y - nuy * W,
        };
        const connectorPoly = [inner, corner90, base];
        connectors.push({
          index: i + 1,
          angle: turn.angle,
          dir: turn.dir,
          pivot: inner,
          center: {
            x: (inner.x + corner90.x + base.x) / 3,
            y: (inner.y + corner90.y + base.y) / 3,
          },
          poly: connectorPoly,
        });
        cx = inner.x + sign * nnx * halfW;
        cy = inner.y + sign * nny * halfW;
      }

      heading = nextHeading;
    }
  }

  const endPoint = { x: cx, y: cy };

  // Compute bounding box across all segments & connectors
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  const includePt = (p) => {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  };

  for (const s of segments) s.poly.forEach(includePt);
  for (const c of connectors) c.poly.forEach(includePt);

  return {
    segments,
    connectors,
    startPoint,
    endPoint,
    bounds: {
      minX,
      minY,
      maxX,
      maxY,
      width: maxX - minX,
      height: maxY - minY,
      cx: (minX + maxX) / 2,
      cy: (minY + maxY) / 2,
    },
  };
}

/**
 * Separating Axis Theorem (SAT) polygon intersection test with a small shrink margin
 * so touching adjacent boards don't false-positive, while actual overlaps are rejected.
 */
function shrinkPolygon(poly, factor = 0.92) {
  let mx = 0;
  let my = 0;
  for (const p of poly) {
    mx += p.x;
    my += p.y;
  }
  mx /= poly.length;
  my /= poly.length;
  return poly.map((p) => ({
    x: mx + (p.x - mx) * factor,
    y: my + (p.y - my) * factor,
  }));
}

function polygonsIntersect(a, b) {
  const polys = [a, b];
  for (let pIdx = 0; pIdx < 2; pIdx++) {
    const poly = polys[pIdx];
    for (let i = 0; i < poly.length; i++) {
      const p1 = poly[i];
      const p2 = poly[(i + 1) % poly.length];
      const axisX = -(p2.y - p1.y);
      const axisY = p2.x - p1.x;

      let minA = Infinity;
      let maxA = -Infinity;
      for (const p of a) {
        const proj = p.x * axisX + p.y * axisY;
        if (proj < minA) minA = proj;
        if (proj > maxA) maxA = proj;
      }

      let minB = Infinity;
      let maxB = -Infinity;
      for (const p of b) {
        const proj = p.x * axisX + p.y * axisY;
        if (proj < minB) minB = proj;
        if (proj > maxB) maxB = proj;
      }

      if (maxA <= minB || maxB <= minA) {
        return false;
      }
    }
  }
  return true;
}

function isGeometryValid(geom) {
  const shrunk = geom.segments.map((s) => shrinkPolygon(s.poly, 0.9));
  // Check non-adjacent segments for overlap (0 vs 2, 0 vs 3, 1 vs 3)
  for (let i = 0; i < shrunk.length; i++) {
    for (let j = i + 2; j < shrunk.length; j++) {
      if (polygonsIntersect(shrunk[i], shrunk[j])) {
        return false;
      }
    }
  }
  return true;
}

/**
 * Generate unique permutations of an array of numbers
 */
function uniquePermutations(arr) {
  const sorted = [...arr].sort((a, b) => a - b);
  const result = [];
  const used = new Array(sorted.length).fill(false);
  const path = [];

  function backtrack() {
    if (path.length === sorted.length) {
      result.push([...path]);
      return;
    }
    for (let i = 0; i < sorted.length; i++) {
      if (used[i]) continue;
      if (i > 0 && sorted[i] === sorted[i - 1] && !used[i - 1]) continue;
      used[i] = true;
      path.push(sorted[i]);
      backtrack();
      path.pop();
      used[i] = false;
    }
  }
  backtrack();
  return result;
}

/**
 * Validate settings and return all valid maze map candidates
 */
export function generateValidMazes({ board46, board76, board134, turn45, turn90, turn135 }) {
  const vals = [board46, board76, board134, turn45, turn90, turn135];
  if (vals.some((v) => !Number.isInteger(v) || v < 0)) {
    return { valid: false, error: '各欄請填 0 或正整數。', maps: [] };
  }

  const totalBoards = board46 + board76 + board134;
  if (totalBoards < 4) {
    const need = 4 - totalBoards;
    return {
      valid: false,
      error: `庫存加起來至少需要 4 塊板（還差 ${need} 塊喔！）`,
      maps: [],
    };
  }

  const totalTurns = turn45 + turn90 + turn135;
  if (totalTurns !== 3) {
    return {
      valid: false,
      error: `三種轉角合計須為 3 次（目前 ${totalTurns} 次）`,
      maps: [],
    };
  }

  // Generate all distinct 4-board sequences achievable from inventory
  const boardSeqs = [];
  for (let b0 of BOARD_LENGTHS) {
    for (let b1 of BOARD_LENGTHS) {
      for (let b2 of BOARD_LENGTHS) {
        for (let b3 of BOARD_LENGTHS) {
          let c46 = 0;
          let c76 = 0;
          let c134 = 0;
          const seq = [b0, b1, b2, b3];
          for (const b of seq) {
            if (b === 46) c46++;
            else if (b === 76) c76++;
            else c134++;
          }
          if (c46 <= board46 && c76 <= board76 && c134 <= board134) {
            boardSeqs.push(seq);
          }
        }
      }
    }
  }

  // Generate unique angle permutations (length 3)
  const angleMultiset = [
    ...Array(turn45).fill(45),
    ...Array(turn90).fill(90),
    ...Array(turn135).fill(135),
  ];
  const anglePerms = uniquePermutations(angleMultiset);

  // Direction combinations (8 combinations of L/R)
  // Fix mirror symmetry by keeping first turn R or allowing all 8?
  // Allowing all 8 gives richer left/right practice! Let's include all 8 and filter overlaps.
  const dirCombos = [
    ['R', 'R', 'R'],
    ['R', 'R', 'L'],
    ['R', 'L', 'R'],
    ['R', 'L', 'L'],
    ['L', 'R', 'R'],
    ['L', 'R', 'L'],
    ['L', 'L', 'R'],
    ['L', 'L', 'L'],
  ];

  const maps = [];
  for (const boards of boardSeqs) {
    for (const angles of anglePerms) {
      for (const dirs of dirCombos) {
        const turns = angles.map((angle, idx) => ({
          angle,
          dir: dirs[idx],
          label: `${dirs[idx] === 'R' ? '右轉' : '左轉'} ${angle}°`,
        }));
        const geometry = buildMazeGeometry(boards, turns);
        if (isGeometryValid(geometry)) {
          maps.push({
            id: computeMapId(boards, turns),
            boards,
            turns,
            geometry,
          });
        }
      }
    }
  }

  if (maps.length === 0) {
    return {
      valid: false,
      error: '這個組合會讓木板重疊，找不到可排出的迷宮喔！',
      maps: [],
    };
  }

  return { valid: true, error: null, maps };
}

/**
 * Find a clear, non-overlapping position for a Start/End badge around `anchor`
 * so it never covers any wooden board polygon (e.g. P52807).
 */
export function findClearBadgePos(
  anchor,
  outDir,
  segments,
  halfW = 22,
  halfH = 13,
  avoidPolys = []
) {
  const ox = outDir.x;
  const oy = outDir.y;
  // Perpendicular unit vector
  const px = -oy;
  const py = ox;

  const candidates = [
    // 1. Directly outward from the board end
    { x: anchor.x + ox * 28, y: anchor.y + oy * 28 },
    // 2. Slightly inward along board + perpendicular (great when another board blocks the end!)
    { x: anchor.x - ox * 14 + px * 26, y: anchor.y - oy * 14 + py * 26 },
    { x: anchor.x - ox * 14 - px * 26, y: anchor.y - oy * 14 - py * 26 },
    // 3. Pure perpendicular left / right
    { x: anchor.x + px * 32, y: anchor.y + py * 32 },
    { x: anchor.x - px * 32, y: anchor.y - py * 32 },
    // 4. Diagonal outward
    { x: anchor.x + (ox + px) * 26, y: anchor.y + (oy + py) * 26 },
    { x: anchor.x + (ox - px) * 26, y: anchor.y + (oy - py) * 26 },
    // 5. Further inward + perpendicular
    { x: anchor.x - ox * 30 + px * 30, y: anchor.y - oy * 30 + py * 30 },
    { x: anchor.x - ox * 30 - px * 30, y: anchor.y - oy * 30 - py * 30 },
    // 6. Farther outward past blocking board or sibling badge
    { x: anchor.x + ox * 54, y: anchor.y + oy * 54 },
  ];

  const makeRect = (cx, cy) => [
    { x: cx - halfW, y: cy - halfH },
    { x: cx + halfW, y: cy - halfH },
    { x: cx + halfW, y: cy + halfH },
    { x: cx - halfW, y: cy + halfH },
  ];

  const overlapsAny = (cx, cy) => {
    const rectPoly = makeRect(cx, cy);
    return (
      segments.some((s) => polygonsIntersect(rectPoly, s.poly)) ||
      avoidPolys.some((p) => polygonsIntersect(rectPoly, p))
    );
  };

  for (const c of candidates) {
    if (!overlapsAny(c.x, c.y)) {
      return c;
    }
  }
  return candidates[0];
}

/**
 * Render clean, high-clarity 2D engineering SVG for printing / floor setup
 */
export function renderEngineeringSVG(map) {
  const { segments, connectors, startPoint, endPoint, bounds } = map.geometry;

  const s0 = segments[0];
  const sLast = segments[segments.length - 1];
  const startPos = findClearBadgePos(
    startPoint,
    { x: -Math.cos(s0.heading), y: -Math.sin(s0.heading) },
    segments,
    22,
    13
  );
  const startRect = [
    { x: startPos.x - 24, y: startPos.y - 15 },
    { x: startPos.x + 24, y: startPos.y - 15 },
    { x: startPos.x + 24, y: startPos.y + 15 },
    { x: startPos.x - 24, y: startPos.y + 15 },
  ];
  const endPos = findClearBadgePos(
    endPoint,
    { x: Math.cos(sLast.heading), y: Math.sin(sLast.heading) },
    segments,
    22,
    13,
    [startRect]
  );

  // Include badge positions in SVG viewBox so badges are never clipped
  const pad = 28;
  const minX = Math.min(bounds.minX, startPos.x - 24, endPos.x - 24) - pad;
  const minY = Math.min(bounds.minY, startPos.y - 16, endPos.y - 16) - pad;
  const maxX = Math.max(bounds.maxX, startPos.x + 24, endPos.x + 24) + pad;
  const maxY = Math.max(bounds.maxY, startPos.y + 16, endPos.y + 16) + pad;
  const vx = minX;
  const vy = minY;
  const vw = maxX - minX;
  const vh = maxY - minY;

  const pts = (poly) => poly.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

  const connectorMarkup = connectors
    .map((c) => {
      const fill = c.angle === 90 ? '#6ad4e6' : '#83d7e8';
      return `<polygon points="${pts(c.poly)}" fill="${fill}" fill-opacity="0.88" stroke="#1b6b7d" stroke-width="2" stroke-linejoin="round" />`;
    })
    .join('');

  const boardMarkup = segments
    .map((s) => {
      // Keep text readable (never upside-down)
      let deg = (s.heading * 180) / Math.PI;
      while (deg > 90) deg -= 180;
      while (deg < -90) deg += 180;

      return `
        <g>
          <polygon points="${pts(s.poly)}" fill="#ffcf96" stroke="#784d2c" stroke-width="2.4" stroke-linejoin="round" />
          <text x="${s.mid.x.toFixed(1)}" y="${s.mid.y.toFixed(1)}"
            transform="rotate(${deg.toFixed(1)} ${s.mid.x.toFixed(1)} ${s.mid.y.toFixed(1)})"
            text-anchor="middle" dominant-baseline="central"
            fill="#472812" font-size="11.5" font-weight="800"
            font-family="'Fredoka', 'Noto Sans TC', sans-serif">
            ${s.index} · ${s.length}cm
          </text>
        </g>
      `;
    })
    .join('');

  return `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="${vx.toFixed(1)} ${vy.toFixed(1)} ${vw.toFixed(1)} ${vh.toFixed(1)}" role="img" aria-label="木板迷宮平面工程圖 ${map.id}">
      <defs>
        <pattern id="eng-grid" width="24" height="24" patternUnits="userSpaceOnUse">
          <path d="M 24 0 L 0 0 0 24" fill="none" stroke="rgba(125,211,252,0.12)" stroke-width="1"/>
        </pattern>
      </defs>
      <rect x="${vx.toFixed(1)}" y="${vy.toFixed(1)}" width="${vw.toFixed(1)}" height="${vh.toFixed(1)}" fill="url(#eng-grid)" rx="12" />
      ${connectorMarkup}
      ${boardMarkup}
      <g>
        <line x1="${startPoint.x.toFixed(1)}" y1="${startPoint.y.toFixed(1)}" x2="${startPos.x.toFixed(1)}" y2="${startPos.y.toFixed(1)}" stroke="#46e5d5" stroke-width="2" stroke-dasharray="3 2" />
        <circle cx="${startPoint.x.toFixed(1)}" cy="${startPoint.y.toFixed(1)}" r="4.5" fill="#46e5d5" stroke="#0c2640" stroke-width="2" />
        <rect x="${(startPos.x - 20).toFixed(1)}" y="${(startPos.y - 11).toFixed(1)}" width="40" height="22" rx="11" fill="#46e5d5" stroke="#0c2640" stroke-width="1.5" />
        <text x="${startPos.x.toFixed(1)}" y="${startPos.y.toFixed(1)}" text-anchor="middle" dominant-baseline="central" fill="#092136" font-size="11" font-weight="800" font-family="'Noto Sans TC', sans-serif">起點</text>
      </g>
      <g>
        <line x1="${endPoint.x.toFixed(1)}" y1="${endPoint.y.toFixed(1)}" x2="${endPos.x.toFixed(1)}" y2="${endPos.y.toFixed(1)}" stroke="#ffb067" stroke-width="2" stroke-dasharray="3 2" />
        <circle cx="${endPoint.x.toFixed(1)}" cy="${endPoint.y.toFixed(1)}" r="4.5" fill="#ffb067" stroke="#0c2640" stroke-width="2" />
        <rect x="${(endPos.x - 20).toFixed(1)}" y="${(endPos.y - 11).toFixed(1)}" width="40" height="22" rx="11" fill="#ffb067" stroke="#0c2640" stroke-width="1.5" />
        <text x="${endPos.x.toFixed(1)}" y="${endPos.y.toFixed(1)}" text-anchor="middle" dominant-baseline="central" fill="#3a1c08" font-size="11" font-weight="800" font-family="'Noto Sans TC', sans-serif">終點</text>
      </g>
    </svg>
  `;
}

/**
 * Export a high-resolution PNG card of the drawn map for sharing or printing
 */
export function downloadMapPNG(map) {
  const width = 1200;
  const height = 820;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  // Deep starry space background
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#0c1438');
  bg.addColorStop(0.55, '#171f52');
  bg.addColorStop(1, '#10153a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Subtle stars
  for (let i = 0; i < 65; i++) {
    const sx = ((i * 197) % width);
    const sy = ((i * 313) % height);
    const r = (i % 3) + 0.8;
    ctx.fillStyle = `rgba(255, 245, 200, ${0.25 + (i % 5) * 0.12})`;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Header
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 34px "Noto Sans TC", sans-serif';
  ctx.fillText(`木板迷宮抽籤  ·  地圖編號 ${map.id}`, 52, 68);

  ctx.fillStyle = '#9be8ff';
  ctx.font = '600 21px "Noto Sans TC", sans-serif';
  const boardStr = `板長（公分）：${map.boards.join(' → ')}`;
  const turnStr = `轉角順序：${map.turns.map((t) => t.label).join(' → ')}`;
  ctx.fillText(boardStr, 52, 112);
  ctx.fillText(turnStr, 52, 146);

  // Draw card frame
  ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
  ctx.strokeStyle = 'rgba(130, 224, 255, 0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(48, 174, width - 96, height - 220, 24);
  ctx.fill();
  ctx.stroke();

  // Fit maze geometry inside the card
  const { segments, connectors, startPoint, endPoint, bounds } = map.geometry;
  const boxX = 110;
  const boxY = 225;
  const boxW = width - 220;
  const boxH = height - 320;
  const scale = Math.min(boxW / Math.max(bounds.width, 1), boxH / Math.max(bounds.height, 1));
  const offsetX = boxX + boxW / 2 - bounds.cx * scale;
  const offsetY = boxY + boxH / 2 - bounds.cy * scale;

  const tx = (x) => x * scale + offsetX;
  const ty = (y) => y * scale + offsetY;

  // Draw connectors
  for (const c of connectors) {
    ctx.fillStyle = '#6fe0f2';
    ctx.strokeStyle = '#1b5f73';
    ctx.lineWidth = 3;
    ctx.beginPath();
    c.poly.forEach((p, idx) => {
      if (idx === 0) ctx.moveTo(tx(p.x), ty(p.y));
      else ctx.lineTo(tx(p.x), ty(p.y));
    });
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Draw boards
  for (const s of segments) {
    ctx.fillStyle = '#f8bd7a';
    ctx.strokeStyle = '#6b4222';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    s.poly.forEach((p, idx) => {
      if (idx === 0) ctx.moveTo(tx(p.x), ty(p.y));
      else ctx.lineTo(tx(p.x), ty(p.y));
    });
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Label
    ctx.save();
    ctx.translate(tx(s.mid.x), ty(s.mid.y));
    let ang = s.heading;
    while (ang > Math.PI / 2) ang -= Math.PI;
    while (ang < -Math.PI / 2) ang += Math.PI;
    ctx.rotate(ang);
    ctx.fillStyle = '#3f220d';
    ctx.font = '800 18px "Noto Sans TC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${s.index} · ${s.length}cm`, 0, 0);
    ctx.restore();
  }

  // Start & End pills
  const drawPill = (x, y, text, bgColor, fgColor) => {
    ctx.fillStyle = bgColor;
    ctx.beginPath();
    ctx.roundRect(x - 36, y - 18, 72, 36, 18);
    ctx.fill();
    ctx.fillStyle = fgColor;
    ctx.font = '800 18px "Noto Sans TC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y + 1);
  };

  drawPill(tx(startPoint.x), ty(startPoint.y) - 28, '起點', '#5ef2de', '#092438');
  drawPill(tx(endPoint.x), ty(endPoint.y) + 28, '終點', '#ffad60', '#3b1c06');

  // Trigger download
  const link = document.createElement('a');
  link.download = `roborave-maze-${map.id}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}
