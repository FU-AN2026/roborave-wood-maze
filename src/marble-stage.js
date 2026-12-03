/**
 * Space Marble Race Stage (inspired by GACHAGO! MarbleRace)
 * 60fps Canvas 2D physics pinball race with:
 * - 3 -> 2 -> 1 -> GO! countdown & gate release
 * - Smooth camera tracking on the leading marble + glowing halo ring
 * - Peach-orange Bumper Pegs (彈力蘑菇柱) & Cyan Magnet Swirls (星塵磁力漩渦)
 * - Bottom horizontal live progress bar ("起點 ─── 終點")
 * - Triumphant WIN #1 banner before handing off to the Planet Plank Drop!
 */

import { drawSpaceBackground, createStarfield } from './robot-art.js';
import { soundFX } from './sound-fx.js';

const MARBLE_COLORS = [
  '#ff9f7f',
  '#6cf0ff',
  '#ffd166',
  '#c792ff',
  '#7ef2b8',
  '#ff85b3',
  '#82b1ff',
  '#ffba73',
];

export class MarbleRaceStage {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.stars = createStarfield(65);
    this.rafId = null;
    this.running = false;
    this.onFinish = null;
  }

  start(candidateMaps, onFinish) {
    this.stop();
    this.onFinish = onFinish;
    this.running = true;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = this.canvas.getBoundingClientRect();
    this.w = Math.max(rect.width, 320);
    this.h = Math.max(rect.height, 420);
    this.canvas.width = Math.round(this.w * dpr);
    this.canvas.height = Math.round(this.h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Track world dimensions (consistent spacing on both mobile & desktop!)
    const isNarrow = this.w < 640;
    this.trackWidth = isNarrow ? Math.min(this.w - 28, 420) : Math.min(this.w * 0.72, 540);
    this.trackLeft = (this.w - this.trackWidth) / 2;
    this.trackRight = this.trackLeft + this.trackWidth;
    this.startY = 120;
    this.finishY = 1620;

    // Pick 6~7 unique candidate map IDs (works with string IDs or map objects)
    const shuffled = [...candidateMaps].sort(() => Math.random() - 0.5);
    const racers = shuffled.slice(0, Math.min(7, shuffled.length));

    this.marbles = racers.map((item, idx) => {
      const id = typeof item === 'string' ? item : item.id;
      const spread = this.trackWidth * 0.76;
      const startX =
        this.trackLeft +
        this.trackWidth * 0.12 +
        (racers.length === 1 ? spread / 2 : (idx / (racers.length - 1)) * spread);
      return {
        map: item,
        id,
        color: MARBLE_COLORS[idx % MARBLE_COLORS.length],
        x: startX,
        y: this.startY - 22,
        vx: (Math.random() - 0.5) * 45,
        vy: 0,
        r: 14,
        spin: Math.random() * Math.PI * 2,
        trail: [],
        bestY: this.startY - 22,
        stuckTime: 0,
      };
    });

    // 1. Slanted Capsule Deflector Ramps (prevents any straight-down drop!)
    this.ramps = [];
    const tw = this.trackWidth;
    const tl = this.trackLeft;
    const rampSpecs = [
      // Alternating slanted wooden deflectors down the course
      { x1: tl + 14, y1: 270, x2: tl + tw * 0.44, y2: 335, style: 'wood' },
      { x1: tl + tw - 14, y1: 420, x2: tl + tw * 0.56, y2: 485, style: 'wood' },
      { x1: tl + tw * 0.24, y1: 610, x2: tl + tw * 0.76, y2: 655, style: 'cyan' },
      { x1: tl + 14, y1: 860, x2: tl + tw * 0.42, y2: 930, style: 'wood' },
      { x1: tl + tw - 14, y1: 990, x2: tl + tw * 0.58, y2: 1060, style: 'wood' },
      { x1: tl + tw * 0.74, y1: 1210, x2: tl + tw * 0.26, y2: 1260, style: 'cyan' },
      // Bottom V-funnel deflectors guiding toward center Star Gate
      { x1: tl + 10, y1: 1445, x2: tl + tw * 0.34, y2: 1525, style: 'wood' },
      { x1: tl + tw - 10, y1: 1445, x2: tl + tw * 0.66, y2: 1525, style: 'wood' },
    ];
    for (const r of rampSpecs) {
      this.ramps.push({ ...r, radius: 9, pulse: 0 });
    }

    // 2. Rotating Star Windmills (for dramatic mid-race overtakes!)
    this.spinners = [
      { x: tl + tw * 0.5, y: 760, armLen: Math.min(54, tw * 0.14), angle: 0, speed: 2.3 },
      { x: tl + tw * 0.5, y: 1135, armLen: Math.min(54, tw * 0.14), angle: 0.7, speed: -2.6 },
    ];

    // 3. Tighter staggered peg matrix (adapts column count for mobile vs desktop!)
    this.pegs = [];
    const pegRowsY = [215, 365, 535, 705, 815, 955, 1085, 1320, 1395];
    pegRowsY.forEach((y, rIdx) => {
      const cols = tw < 380 ? (rIdx % 2 === 0 ? 4 : 3) : (rIdx % 2 === 0 ? 6 : 5);
      const margin = tw < 380 ? 28 : 38;
      const usable = tw - margin * 2;
      for (let c = 0; c < cols; c++) {
        const x = tl + margin + (cols === 1 ? usable / 2 : (c / (cols - 1)) * usable);
        // Skip pegs too close to spinner hubs
        if (this.spinners.some((sp) => Math.hypot(x - sp.x, y - sp.y) < sp.armLen + 26)) {
          continue;
        }
        const roll = Math.random();
        let type = 'normal';
        if (roll < 0.28) type = 'bumper';
        else if (roll < 0.44) type = 'magnet';
        this.pegs.push({
          x: x + (Math.random() - 0.5) * 10,
          y,
          r: type === 'bumper' ? 15 : type === 'magnet' ? 13 : 10,
          type,
          pulse: 0,
        });
      }
    });

    this.sparks = [];
    this.cameraY = 0;
    this.phase = 'countdown'; // countdown -> racing -> win
    this.elapsed = 0;
    this.lastCountNum = 4;
    this.winner = null;
    this.winTimer = 0;
    this.lastTime = performance.now();

    const loop = (now) => {
      if (!this.running) return;
      const dt = Math.min((now - this.lastTime) / 1000, 0.033);
      this.lastTime = now;
      this._update(dt);
      this._draw(now / 1000);
      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  stop() {
    this.running = false;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  _spawnSparks(x, y, color, count = 8) {
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + Math.random() * 0.5;
      const spd = 70 + Math.random() * 140;
      this.sparks.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 1,
        color,
        r: 2.5 + Math.random() * 2.5,
      });
    }
  }

  _update(dt) {
    this.elapsed += dt;

    // Update sparks
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.life -= dt * 2.2;
      if (s.life <= 0) this.sparks.splice(i, 1);
    }

    // Decay peg & ramp pulses and rotate star windmills
    for (const p of this.pegs) {
      if (p.pulse > 0) p.pulse = Math.max(0, p.pulse - dt * 3.5);
    }
    for (const r of this.ramps) {
      if (r.pulse > 0) r.pulse = Math.max(0, r.pulse - dt * 3.5);
    }
    for (const sp of this.spinners) {
      sp.angle += sp.speed * dt;
    }

    if (this.phase === 'countdown') {
      const remain = 1.35 - this.elapsed;
      const num = remain > 0.9 ? 3 : remain > 0.45 ? 2 : remain > 0 ? 1 : 0;
      if (num < this.lastCountNum && num > 0) {
        this.lastCountNum = num;
        soundFX.playCountdown(false);
      }
      if (remain <= 0) {
        this.phase = 'racing';
        soundFX.playCountdown(true);
        // Slight random kick at gate release
        for (const m of this.marbles) {
          m.vy = 110 + Math.random() * 60;
          m.vx = (Math.random() - 0.5) * 140;
        }
      }
      return;
    }

    if (this.phase === 'racing') {
      const raceElapsed = Math.max(0, this.elapsed - 1.35);
      // Gentle tailwind if race runs past 6.5s so every race finishes briskly
      const gravity = raceElapsed > 6.5 ? 820 : 560;

      for (const m of this.marbles) {
        m.vy += gravity * dt;
        // Mild air drag so marbles stay readable & exciting
        m.vx *= Math.pow(0.92, dt * 60 * 0.15);
        m.vy = Math.min(m.vy, 540);

        // Anti-stuck safeguard: nudge sideways & downward if stalled between pegs
        if (m.y > m.bestY + 6) {
          m.bestY = m.y;
          m.stuckTime = 0;
        } else {
          m.stuckTime += dt;
          if (m.stuckTime > 0.65) {
            m.vx += (Math.random() < 0.5 ? -1 : 1) * 190;
            m.vy = Math.max(m.vy + 140, 180);
            m.stuckTime = 0;
          }
        }

        m.x += m.vx * dt;
        m.y += m.vy * dt;
        // Rolling spin visual tied to horizontal & vertical speed
        m.spin += (m.vx * 0.08 + m.vy * 0.015) * dt;

        // Track walls
        if (m.x - m.r < this.trackLeft) {
          m.x = this.trackLeft + m.r;
          m.vx = Math.abs(m.vx) * 0.8 + 30;
        } else if (m.x + m.r > this.trackRight) {
          m.x = this.trackRight - m.r;
          m.vx = -Math.abs(m.vx) * 0.8 - 30;
        }

        // Slanted capsule ramp collisions (forces zig-zag rolling & bounces!)
        for (const r of this.ramps) {
          const sx = r.x2 - r.x1;
          const sy = r.y2 - r.y1;
          const lenSq = sx * sx + sy * sy || 1;
          const t = Math.max(0, Math.min(1, ((m.x - r.x1) * sx + (m.y - r.y1) * sy) / lenSq));
          const cx = r.x1 + t * sx;
          const cy = r.y1 + t * sy;
          const dx = m.x - cx;
          const dy = m.y - cy;
          const dist = Math.hypot(dx, dy);
          const minDist = m.r + r.radius;
          if (dist < minDist && dist > 0.001) {
            const nx = dx / dist;
            const ny = dy / dist;
            m.x = cx + nx * (minDist + 0.5);
            m.y = cy + ny * (minDist + 0.5);
            const dot = m.vx * nx + m.vy * ny;
            if (dot < 0) {
              const bounce = r.style === 'cyan' ? 0.92 : 0.72;
              m.vx = m.vx - (1 + bounce) * dot * nx;
              m.vy = m.vy - (1 + bounce) * dot * ny;
              // Add slight downhill roll impulse along the ramp slope
              const len = Math.sqrt(lenSq);
              const dirSign = sy >= 0 ? 1 : -1;
              m.vx += (sx / len) * dirSign * 42;
              r.pulse = 0.85;
              if (Math.random() < 0.35) {
                this._spawnSparks(cx, cy, r.style === 'cyan' ? '#7cf7ff' : '#ffd28c', 4);
                soundFX.playMarbleBounce(false);
              }
            }
          }
        }

        // Rotating Star Windmill blade collisions
        for (const sp of this.spinners) {
          for (let b = 0; b < 2; b++) {
            const ang = sp.angle + (b * Math.PI) / 2;
            const bx = Math.cos(ang) * sp.armLen;
            const by = Math.sin(ang) * sp.armLen;
            const x1 = sp.x - bx;
            const y1 = sp.y - by;
            const x2 = sp.x + bx;
            const y2 = sp.y + by;
            const sx = x2 - x1;
            const sy = y2 - y1;
            const lenSq = sx * sx + sy * sy || 1;
            const t = Math.max(0, Math.min(1, ((m.x - x1) * sx + (m.y - y1) * sy) / lenSq));
            const cx = x1 + t * sx;
            const cy = y1 + t * sy;
            const dx = m.x - cx;
            const dy = m.y - cy;
            const dist = Math.hypot(dx, dy);
            const minDist = m.r + 7;
            if (dist < minDist && dist > 0.001) {
              const nx = dx / dist;
              const ny = dy / dist;
              m.x = cx + nx * (minDist + 0.6);
              m.y = cy + ny * (minDist + 0.6);
              // Tangential kick from rotating blade!
              const rx = cx - sp.x;
              const ry = cy - sp.y;
              const bladeVx = -sp.speed * ry * 1.4;
              const bladeVy = sp.speed * rx * 1.4;
              m.vx = m.vx * 0.55 + bladeVx + nx * 95;
              m.vy = m.vy * 0.55 + bladeVy + ny * 60;
              this._spawnSparks(cx, cy, '#ffe28a', 6);
              soundFX.playMarbleBounce(true);
            }
          }
        }

        // Peg collisions & magnet swirls
        for (const p of this.pegs) {
          const dx = m.x - p.x;
          const dy = m.y - p.y;
          const dist = Math.hypot(dx, dy);

          // Cyan magnet swirl bends trajectories smoothly
          if (p.type === 'magnet' && dist < 82 && dist > p.r + m.r) {
            const pull = (1 - dist / 82) * 320 * dt;
            // Tangential swirl + slight attraction
            m.vx += (-dy / dist) * pull * 0.85 - (dx / dist) * pull * 0.35;
            m.vy += (dx / dist) * pull * 0.25;
          }

          const minDist = m.r + p.r;
          if (dist < minDist && dist > 0.001) {
            const nx = dx / dist;
            const ny = dy / dist;
            m.x = p.x + nx * (minDist + 0.5);
            m.y = p.y + ny * (minDist + 0.5);

            const dot = m.vx * nx + m.vy * ny;
            const bounce = p.type === 'bumper' ? 1.38 : 0.78;
            m.vx = (m.vx - 2 * dot * nx) * bounce + (Math.random() - 0.5) * 45;
            m.vy = (m.vy - 2 * dot * ny) * bounce;
            if (p.type === 'bumper') {
              m.vy = Math.max(-185, Math.min(m.vy, -95));
              if (Math.abs(m.vx) < 75) {
                m.vx = (m.vx >= 0 ? 1 : -1) * (110 + Math.random() * 60);
              }
              p.pulse = 1;
              this._spawnSparks(p.x, p.y, '#ffad66', 10);
              soundFX.playMarbleBounce(true);
            } else {
              p.pulse = 0.6;
              this._spawnSparks(p.x, p.y, '#8ef5ff', 4);
              if (Math.random() < 0.35) soundFX.playMarbleBounce(false);
            }
          }
        }

        // Record short glowing trail
        m.trail.push({ x: m.x, y: m.y });
        if (m.trail.length > 9) m.trail.shift();

        // Check finish line!
        if (m.y >= this.finishY && !this.winner) {
          this.winner = m;
          this.phase = 'win';
          this.winTimer = 0;
          this._spawnSparks(m.x, this.finishY, '#ffe17d', 28);
          soundFX.playWinFanfare();
        }
      }

      // Marble-to-marble soft collisions
      for (let i = 0; i < this.marbles.length; i++) {
        for (let j = i + 1; j < this.marbles.length; j++) {
          const a = this.marbles[i];
          const b = this.marbles[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const dist = Math.hypot(dx, dy);
          const minD = a.r + b.r;
          if (dist < minD && dist > 0.001) {
            const nx = dx / dist;
            const ny = dy / dist;
            const overlap = (minD - dist) * 0.5;
            a.x -= nx * overlap;
            a.y -= ny * overlap;
            b.x += nx * overlap;
            b.y += ny * overlap;
            const dvx = b.vx - a.vx;
            const dvy = b.vy - a.vy;
            const impact = dvx * nx + dvy * ny;
            if (impact < 0) {
              a.vx += nx * impact * 0.85;
              a.vy += ny * impact * 0.85;
              b.vx -= nx * impact * 0.85;
              b.vy -= ny * impact * 0.85;
            }
          }
        }
      }

      // Smooth camera tracking on leading marble
      const leader = this.marbles.reduce((best, cur) => (cur.y > best.y ? cur : best), this.marbles[0]);
      const targetCam = Math.max(0, Math.min(leader.y - this.h * 0.45, this.finishY - this.h * 0.72));
      this.cameraY += (targetCam - this.cameraY) * Math.min(1, dt * 6.5);
    } else if (this.phase === 'win') {
      this.winTimer += dt;
      if (this.winTimer > 1.15 && this.onFinish) {
        const winMap = this.winner.map;
        this.stop();
        this.onFinish(winMap);
      }
    }
  }

  _draw(time) {
    const ctx = this.ctx;
    drawSpaceBackground(ctx, this.w, this.h, time, this.stars, false);

    // Track lane frosted glass frame
    ctx.save();
    ctx.translate(0, -this.cameraY);

    ctx.fillStyle = 'rgba(18, 28, 72, 0.55)';
    ctx.strokeStyle = 'rgba(118, 224, 255, 0.35)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(this.trackLeft - 8, 56, this.trackWidth + 16, this.finishY - 12, 24);
    ctx.fill();
    ctx.stroke();

    // Start Gate bar (shakes slightly during countdown)
    if (this.phase === 'countdown') {
      const shake = Math.sin(time * 45) * 2.5;
      ctx.fillStyle = '#ff9866';
      ctx.beginPath();
      ctx.roundRect(this.trackLeft + 4, this.startY + shake, this.trackWidth - 8, 12, 6);
      ctx.fill();
    }

    // Finish Star Gate line
    ctx.save();
    const finishGrad = ctx.createLinearGradient(this.trackLeft, this.finishY, this.trackRight, this.finishY);
    finishGrad.addColorStop(0, '#5ef2de');
    finishGrad.addColorStop(0.5, '#ffe082');
    finishGrad.addColorStop(1, '#ff9f6e');
    ctx.strokeStyle = finishGrad;
    ctx.lineWidth = 6;
    ctx.setLineDash([14, 10]);
    ctx.beginPath();
    ctx.moveTo(this.trackLeft + 8, this.finishY);
    ctx.lineTo(this.trackRight - 8, this.finishY);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#ffe599';
    ctx.font = '800 15px "Noto Sans TC", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('★ 太空星門終點 ★', this.w / 2, this.finishY + 26);
    ctx.restore();

    // Draw slanted capsule deflector ramps
    for (const r of this.ramps) {
      ctx.save();
      ctx.lineCap = 'round';
      // Outer dark storybook border
      ctx.strokeStyle = '#3b2112';
      ctx.lineWidth = r.radius * 2 + 4;
      ctx.beginPath();
      ctx.moveTo(r.x1, r.y1);
      ctx.lineTo(r.x2, r.y2);
      ctx.stroke();

      // Inner wood or glowing cyan capsule fill
      ctx.strokeStyle = r.style === 'cyan' ? '#6cf2ff' : '#f4ad64';
      if (r.pulse > 0.1) {
        ctx.shadowColor = r.style === 'cyan' ? '#7cf7ff' : '#ffd28c';
        ctx.shadowBlur = 14 * r.pulse;
      }
      ctx.lineWidth = r.radius * 2 - 1;
      ctx.beginPath();
      ctx.moveTo(r.x1, r.y1);
      ctx.lineTo(r.x2, r.y2);
      ctx.stroke();

      // Highlight ridge
      ctx.shadowBlur = 0;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(r.x1, r.y1 - 2);
      ctx.lineTo(r.x2, r.y2 - 2);
      ctx.stroke();
      ctx.restore();
    }

    // Draw rotating Star Windmills
    for (const sp of this.spinners) {
      ctx.save();
      ctx.translate(sp.x, sp.y);
      ctx.rotate(sp.angle);
      ctx.lineCap = 'round';
      for (let b = 0; b < 2; b++) {
        ctx.rotate((b * Math.PI) / 2);
        ctx.strokeStyle = '#2d1c3d';
        ctx.lineWidth = 15;
        ctx.beginPath();
        ctx.moveTo(-sp.armLen, 0);
        ctx.lineTo(sp.armLen, 0);
        ctx.stroke();

        ctx.strokeStyle = '#ffd670';
        ctx.shadowColor = '#ffd670';
        ctx.shadowBlur = 10;
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.moveTo(-sp.armLen, 0);
        ctx.lineTo(sp.armLen, 0);
        ctx.stroke();
      }
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#6cf4ff';
      ctx.strokeStyle = '#2d1c3d';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Draw pegs
    for (const p of this.pegs) {
      ctx.save();
      const s = 1 + p.pulse * 0.28;
      ctx.translate(p.x, p.y);
      ctx.scale(s, s);

      if (p.type === 'bumper') {
        // Peach-orange bouncy mushroom peg
        ctx.fillStyle = '#ff9666';
        ctx.shadowColor = '#ff9666';
        ctx.shadowBlur = 12;
        ctx.strokeStyle = '#fff0d4';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, p.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (p.type === 'magnet') {
        // Cyan swirl magnet peg
        ctx.strokeStyle = 'rgba(104, 240, 255, 0.35)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, p.r + 14 + Math.sin(time * 5) * 3, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = '#4ad8f5';
        ctx.shadowColor = '#4ad8f5';
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.arc(0, 0, p.r, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = '#dce8ff';
        ctx.strokeStyle = '#4b66a8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, p.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    // Leader identification for highlight ring
    const leader = this.marbles.reduce((best, cur) => (cur.y > best.y ? cur : best), this.marbles[0]);

    // Draw marbles & labels
    for (const m of this.marbles) {
      // Glowing trail
      if (m.trail.length > 1) {
        ctx.save();
        for (let i = 0; i < m.trail.length; i++) {
          const pt = m.trail[i];
          const alpha = (i / m.trail.length) * 0.35;
          ctx.fillStyle = m.color;
          ctx.globalAlpha = alpha;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, m.r * (0.4 + (i / m.trail.length) * 0.45), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Highlight ring on leading marble
      if (m === leader && this.phase === 'racing') {
        ctx.save();
        ctx.strokeStyle = '#ffe588';
        ctx.lineWidth = 3;
        ctx.shadowColor = '#ffe588';
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r + 6 + Math.sin(time * 10) * 2, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Marble sphere with subtle visible rolling spin!
      ctx.save();
      const mg = ctx.createRadialGradient(m.x - 4, m.y - 5, 2, m.x, m.y, m.r);
      mg.addColorStop(0, '#ffffff');
      mg.addColorStop(0.3, m.color);
      mg.addColorStop(1, '#2a224a');
      ctx.fillStyle = mg;
      ctx.strokeStyle = '#2d1c3d';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Rotating inner swirl/stripe so marble spin is visibly lively
      ctx.save();
      ctx.translate(m.x, m.y);
      ctx.rotate(m.spin);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.lineWidth = 2.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, m.r * 0.55, 0.2, 1.5);
      ctx.stroke();
      ctx.restore();

      // Crisp pill label above marble (high contrast like GACHAGO!)
      ctx.font = '800 11.5px "Fredoka", "Noto Sans TC", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#121738';
      ctx.strokeText(m.id, m.x, m.y - m.r - 4);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(m.id, m.x, m.y - m.r - 4);
      ctx.restore();
    }

    // Sparks
    for (const s of this.sparks) {
      ctx.fillStyle = s.color;
      ctx.globalAlpha = Math.max(0, s.life);
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    ctx.restore();

    // Bottom horizontal live progress bar ("起點 ─── 終點", inspired by GACHAGO!)
    const barW = Math.min(this.w * 0.62, 460);
    const barX = (this.w - barW) / 2;
    const barY = this.h - 42;

    ctx.save();
    ctx.fillStyle = 'rgba(14, 22, 58, 0.8)';
    ctx.strokeStyle = 'rgba(120, 224, 255, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(barX - 58, barY - 20, barW + 116, 40, 20);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(barX, barY);
    ctx.lineTo(barX + barW, barY);
    ctx.stroke();

    ctx.fillStyle = '#9ceeff';
    ctx.font = '700 12px "Noto Sans TC", sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText('起點', barX - 12, barY);
    ctx.textAlign = 'left';
    ctx.fillText('星門', barX + barW + 12, barY);

    for (const m of this.marbles) {
      const pct = Math.max(0, Math.min(1, (m.y - this.startY) / (this.finishY - this.startY)));
      const dx = barX + pct * barW;
      const isLead = m === leader;
      ctx.fillStyle = m.color;
      ctx.beginPath();
      ctx.arc(dx, barY, isLead ? 7.5 : 5, 0, Math.PI * 2);
      ctx.fill();
      if (isLead) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }
    ctx.restore();

    // Countdown overlay (3 -> 2 -> 1 -> GO!)
    if (this.phase === 'countdown') {
      const remain = 1.35 - this.elapsed;
      const label = remain > 0.9 ? '3' : remain > 0.45 ? '2' : '1';
      ctx.save();
      ctx.font = '900 88px "Fredoka", "Noto Sans TC", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 10;
      ctx.strokeStyle = '#2d1c3d';
      ctx.strokeText(label, this.w / 2, this.h * 0.42);
      ctx.fillStyle = '#ffcb77';
      ctx.fillText(label, this.w / 2, this.h * 0.42);
      ctx.restore();
    }

    // WIN #1 celebratory banner!
    if (this.phase === 'win' && this.winner) {
      ctx.save();
      const pop = Math.min(1, this.winTimer * 4.5);
      ctx.translate(this.w / 2, this.h * 0.44);
      ctx.scale(0.6 + pop * 0.4, 0.6 + pop * 0.4);
      ctx.fillStyle = 'rgba(20, 26, 68, 0.92)';
      ctx.strokeStyle = '#ffd275';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.roundRect(-150, -56, 300, 112, 26);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ffd275';
      ctx.font = '900 32px "Fredoka", "Noto Sans TC", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('WIN #1 ★', 0, -10);

      ctx.fillStyle = '#ffffff';
      ctx.font = '800 22px "Noto Sans TC", sans-serif';
      ctx.fillText(`抽中地圖 ${this.winner.id}！`, 0, 30);
      ctx.restore();
    }
  }
}
