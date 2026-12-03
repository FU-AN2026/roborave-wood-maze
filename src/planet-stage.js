/**
 * Planet Visual Stage (Canvas 2D)
 * Handles three smooth cinematic modes:
 * 1. "idle"      — Home & Settings screen (Mockup 1): glowing blue planet horizon + happy robot
 * 2. "dropping"  — Third-person over-the-shoulder falling planks (Mockup 2)
 * 3. "overview"  — Pulled-back space sphere planet with completed maze & waving robot (Mockup 3)
 */

import {
  createStarfield,
  drawSpaceBackground,
  drawGlowingPlanet,
  drawCuteRobotFront,
  drawCuteRobotBack,
  drawWoodPlankPoly,
  drawFourPointStar,
} from './robot-art.js';
import { findClearBadgePos } from './maze-engine.js';
import { soundFX } from './sound-fx.js';

export class PlanetStage {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.stars = createStarfield(85);
    this.mode = 'idle'; // idle | dropping | overview
    this.hidePlanetInOverview = false;
    this.currentMap = null;
    this.dropTime = 0;
    this.droppedCount = 0;
    this.onDropStep = null;
    this.onDropComplete = null;
    this.confetti = [];
    this.rafId = null;
    this.lastTime = performance.now();

    this._resize();
    window.addEventListener('resize', () => this._resize());
    this._startLoop();
  }

  _resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.w = window.innerWidth;
    this.h = window.innerHeight;
    this.canvas.width = Math.round(this.w * dpr);
    this.canvas.height = Math.round(this.h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  setIdle() {
    this.mode = 'idle';
    this.currentMap = null;
    this.confetti = [];
  }

  startPlankDrop(map, { onStep, onComplete }) {
    this.currentMap = map;
    this.mode = 'dropping';
    this.dropTime = 0;
    this.droppedCount = 0;
    this.onDropStep = onStep;
    this.onDropComplete = onComplete;
    this.dropSparks = [];
  }

  showOverview(map) {
    this.currentMap = map;
    this.mode = 'overview';
    this.hidePlanetInOverview = false;
    this.overviewTimer = 0;
    this._spawnConfetti();
  }

  setOverviewPlanetVisible(visible) {
    this.hidePlanetInOverview = !visible;
  }

  _spawnConfetti() {
    this.confetti = [];
    const colors = ['#ffe17d', '#7cf5ff', '#ffa680', '#d4a6ff', '#8ef5c0'];
    for (let i = 0; i < 36; i++) {
      this.confetti.push({
        angle: Math.random() * Math.PI * 2,
        dist: 0.4 + Math.random() * 0.9,
        speed: 0.35 + Math.random() * 0.6,
        size: 3 + Math.random() * 4.5,
        color: colors[i % colors.length],
        phase: Math.random() * Math.PI * 2,
      });
    }
  }

  _startLoop() {
    const tick = (now) => {
      const dt = Math.min((now - this.lastTime) / 1000, 0.05);
      this.lastTime = now;
      const t = now / 1000;

      if (this.mode === 'idle') {
        this._drawIdle(t);
      } else if (this.mode === 'dropping') {
        this._updateAndDrawDropping(dt, t);
      } else if (this.mode === 'overview') {
        this.overviewTimer = (this.overviewTimer || 0) + dt;
        this._drawOverview(t);
      }

      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  _drawIdle(time) {
    const ctx = this.ctx;
    drawSpaceBackground(ctx, this.w, this.h, time, this.stars, false);

    // Large glowing planet horizon across bottom
    const planetR = Math.max(this.w * 0.85, 680);
    const planetX = this.w * 0.5;
    const planetY = this.h + planetR * 0.74;
    drawGlowingPlanet(ctx, planetX, planetY, planetR, time);

    // Position cute robot happily trotting on the glowing planet crown (with cute puff clouds!)
    const isMobile = this.w < 780;
    const robotX = this.w * (isMobile ? 0.5 : 0.42);
    const dx = robotX - planetX;
    const surfaceY = planetY - Math.sqrt(Math.max(1, planetR * planetR - dx * dx));
    const scale = isMobile ? 1.08 : 1.48;
    drawCuteRobotFront(ctx, robotX, surfaceY - 34 * scale, scale, time, {
      running: true,
      showSparks: true,
      showShadow: true,
    });
  }

  _updateAndDrawDropping(dt, time) {
    const ctx = this.ctx;
    this.dropTime += dt;

    // 4 planks drop over ~2.8 seconds (0.65s each) + 0.5s hold before zoom-out
    const stepDur = 0.68;
    const totalDropDur = stepDur * 4 + 0.45;
    const landed = Math.min(4, Math.floor(this.dropTime / stepDur));

    if (landed > this.droppedCount) {
      this.droppedCount = landed;
      soundFX.playPlankDrop(landed - 1);
      if (this.onDropStep) this.onDropStep(landed);
    }

    drawSpaceBackground(ctx, this.w, this.h, time, this.stars, false);

    // Curved glowing blue planet horizon
    const planetR = Math.max(this.w * 0.75, 620);
    const planetX = this.w * 0.5;
    const planetY = this.h + planetR * 0.56;
    drawGlowingPlanet(ctx, planetX, planetY, planetR, time);

    // Draw perspective path of 4 planks extending forward toward the horizon (scaled cleanly for mobile & desktop)
    const turns = this.currentMap ? this.currentMap.turns : [];
    const k = Math.max(0.62, Math.min(1, this.w / 960));
    const basePlanks = [
      { x: this.w * 0.28, y: this.h * 0.88, w: 170 * k, h: 120 * k, tilt: -0.22 },
      { x: this.w * 0.43, y: this.h * 0.74, w: 132 * k, h: 86 * k, tilt: turns[0]?.dir === 'L' ? -0.35 : 0.25 },
      { x: this.w * 0.57, y: this.h * 0.62, w: 100 * k, h: 62 * k, tilt: turns[1]?.dir === 'L' ? -0.4 : 0.3 },
      { x: this.w * 0.68, y: this.h * 0.51, w: 74 * k, h: 46 * k, tilt: turns[2]?.dir === 'L' ? -0.35 : 0.2 },
    ];

    // Draw from farthest (3) to nearest (0) so overlapping perspective looks natural
    for (let i = 3; i >= 0; i--) {
      const startT = i * stepDur;
      const localT = (this.dropTime - startT) / (stepDur * 0.85);
      if (localT < 0) continue;

      const p = basePlanks[i];
      const clamped = Math.min(1, localT);
      // Smooth ease-out bounce landing
      const ease = 1 - Math.pow(1 - clamped, 3);
      const dropYOffset = (1 - ease) * -280;
      const squash = clamped >= 1 && localT < 1.25 ? Math.sin((localT - 1) * Math.PI * 4) * 0.08 : 0;

      ctx.save();
      ctx.translate(p.x, p.y + dropYOffset);
      ctx.scale(1 + squash, 1 - squash);

      // Golden-orange meteor light trails while falling!
      if (clamped < 0.98) {
        const trailGrad = ctx.createLinearGradient(0, -p.h / 2, 0, -p.h / 2 - 140);
        trailGrad.addColorStop(0, 'rgba(255, 210, 120, 0.92)');
        trailGrad.addColorStop(0.5, 'rgba(255, 145, 72, 0.45)');
        trailGrad.addColorStop(1, 'rgba(255, 145, 72, 0)');
        ctx.strokeStyle = trailGrad;
        ctx.lineCap = 'round';
        [-p.w * 0.25, 0, p.w * 0.25].forEach((ox, idx) => {
          ctx.lineWidth = idx === 1 ? 5 : 3;
          ctx.beginPath();
          ctx.moveTo(ox, -p.h * 0.35);
          ctx.lineTo(ox, -p.h * 0.35 - (idx === 1 ? 135 : 95));
          ctx.stroke();
        });
      }

      // Stylized trapezoid wooden plank
      const hw = p.w / 2;
      const hh = p.h / 2;
      const skew = p.tilt * 26;
      const poly = [
        { x: -hw * 0.82 + skew, y: -hh },
        { x: hw * 0.82 + skew, y: -hh },
        { x: hw, y: hh },
        { x: -hw, y: hh },
      ];
      drawWoodPlankPoly(ctx, poly, `${i + 1}`, 0, clamped > 0.95 ? 0.85 : 0);

      // Glowing cyan connector jewel between landed planks
      if (i > 0 && clamped >= 0.95) {
        ctx.fillStyle = '#6cf4ff';
        ctx.shadowColor = '#6cf4ff';
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.moveTo(-14, hh - 4);
        ctx.lineTo(14, hh - 4);
        ctx.lineTo(0, hh + 14);
        ctx.closePath();
        ctx.fill();
        ctx.shadowBlur = 0;
      }

      ctx.restore();
    }

    // Over-the-shoulder cute robot standing on Plank 1 cheering as planks fall!
    const hop = Math.abs(Math.sin(this.dropTime * 6.5)) * 0.6;
    const robotScale = this.w < 760 ? 1.15 : 1.75;
    drawCuteRobotBack(ctx, this.w * 0.26, this.h * 0.76, robotScale, time, hop);

    if (this.dropTime >= totalDropDur && this.onDropComplete) {
      const cb = this.onDropComplete;
      this.onDropComplete = null;
      cb();
    }
  }

  _drawOverview(time) {
    const ctx = this.ctx;
    drawSpaceBackground(ctx, this.w, this.h, time, this.stars, true);

    if (this.hidePlanetInOverview) {
      return;
    }

    const isMobile = this.w < 920;
    const planetCx = isMobile ? this.w * 0.5 : this.w * 0.34;
    const planetCy = isMobile ? this.h * 0.3 : this.h * 0.53;
    const targetR = isMobile ? Math.min(this.w * 0.36, 155) : Math.min(this.w * 0.22, this.h * 0.36, 250);

    // Smooth zoom-in settle animation
    const intro = Math.min(1, (this.overviewTimer || 0) * 2.2);
    const ease = 1 - Math.pow(1 - intro, 3);
    const radius = targetR * (0.78 + 0.22 * ease);

    drawGlowingPlanet(ctx, planetCx, planetCy, radius, time);

    // Celebratory star sparkles around planet
    for (const c of this.confetti) {
      const ang = c.angle + time * c.speed * 0.25;
      const dist = radius * (1.08 + 0.22 * c.dist);
      const sx = planetCx + Math.cos(ang) * dist;
      const sy = planetCy + Math.sin(ang) * dist;
      const alpha = 0.45 + 0.55 * Math.sin(time * 3 + c.phase);
      drawFourPointStar(ctx, sx, sy, c.size, c.color, alpha);
    }

    // Draw the actual drawn wooden maze nicely centered on the glowing blue planet!
    if (this.currentMap) {
      const { segments, connectors, startPoint, endPoint, bounds } = this.currentMap.geometry;
      const maxSpan = Math.max(bounds.width, bounds.height, 1);
      const mazeScale = (radius * 1.18) / maxSpan;
      const ox = planetCx - bounds.cx * mazeScale;
      const oy = planetCy - bounds.cy * mazeScale;

      const mapPt = (p) => ({ x: p.x * mazeScale + ox, y: p.y * mazeScale + oy });

      // Connectors (glowing cyan triangles)
      for (const c of connectors) {
        const poly = c.poly.map(mapPt);
        ctx.save();
        ctx.fillStyle = '#6cf2ff';
        ctx.shadowColor = '#6cf2ff';
        ctx.shadowBlur = 10;
        ctx.strokeStyle = '#1b5f73';
        ctx.lineWidth = 2;
        ctx.beginPath();
        poly.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Wooden planks
      for (const s of segments) {
        const poly = s.poly.map(mapPt);
        drawWoodPlankPoly(ctx, poly, `${s.index}`, s.heading, 0.25);
      }

      // Start & End cute pills with automatic board-avoidance!
      const s0 = segments[0];
      const sLast = segments[segments.length - 1];
      const startBadgeWorld = findClearBadgePos(
        startPoint,
        { x: -Math.cos(s0.heading), y: -Math.sin(s0.heading) },
        segments,
        24,
        14
      );
      const startRect = [
        { x: startBadgeWorld.x - 26, y: startBadgeWorld.y - 16 },
        { x: startBadgeWorld.x + 26, y: startBadgeWorld.y - 16 },
        { x: startBadgeWorld.x + 26, y: startBadgeWorld.y + 16 },
        { x: startBadgeWorld.x - 26, y: startBadgeWorld.y + 16 },
      ];
      const endBadgeWorld = findClearBadgePos(
        endPoint,
        { x: Math.cos(sLast.heading), y: Math.sin(sLast.heading) },
        segments,
        24,
        14,
        [startRect]
      );

      const sp = mapPt(startPoint);
      const ep = mapPt(endPoint);
      const sb = mapPt(startBadgeWorld);
      const eb = mapPt(endBadgeWorld);

      const drawBadge = (ax, ay, bx, by, text, bg, fg) => {
        ctx.save();
        ctx.strokeStyle = bg;
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(bx, by);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = bg;
        ctx.strokeStyle = '#1a274f';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(ax, ay, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.beginPath();
        ctx.roundRect(bx - 22, by - 11, 44, 22, 11);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = fg;
        ctx.font = '800 11.5px "Noto Sans TC", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(text, bx, by + 0.5);
        ctx.restore();
      };

      drawBadge(sp.x, sp.y, sb.x, sb.y, '起點', '#5ef2de', '#082438');
      drawBadge(ep.x, ep.y, eb.x, eb.y, '終點', '#ffb26b', '#3a1c08');

      // Cute waving cat-eared robot perched cheerfully on the planet's top crown (never covers any board!)
      drawCuteRobotFront(ctx, planetCx, planetCy - radius - 12, Math.max(0.58, radius / 330), time, {
        waving: true,
        showSparks: true,
        showShadow: false,
      });
    }
  }
}
