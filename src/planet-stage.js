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
  drawBeveledConnectorPoly,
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
    this.avgDt = 0.016;
    this.lowPerf = false;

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
    this.jeepHeading = undefined;
    this.finishBursted = false;
    this.finishSparks = [];
    this.exhaustPuffs = [];
    this.onDropStep = onStep;
    this.onDropComplete = onComplete;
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
      // Adaptive lightweight mode for older classroom PCs (auto-activates if rolling FPS < ~32)
      this.avgDt = this.avgDt * 0.94 + dt * 0.06;
      if (!this.lowPerf && this.avgDt > 0.032) {
        this.lowPerf = true;
      }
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

    // Large glowing water-sphere horizon across bottom
    const planetR = Math.max(this.w * 0.85, 680);
    const planetX = this.w * 0.5;
    const planetY = this.h + planetR * 0.74;
    drawGlowingPlanet(ctx, planetX, planetY, planetR, time);

    // Cat-eared robot alternates playfully between underwater swimming AND upright surface buoy-floating (站姿漂浮)!
    const isMobile = this.w < 780;
    const swimSpanX = isMobile ? this.w * 0.32 : Math.min(this.w * 0.36, 400);

    // 14s cycle: 0..9.5s swim & dive, 9.5..14s pause gently on the water surface in upright floating pose!
    const cycleT = time % 14;
    const isFloating = cycleT >= 9.5;
    // Smooth blend factor (0 = swimming, 1 = upright surface float)
    const floatBlend = isFloating
      ? Math.min(1, (cycleT - 9.5) / 0.65) * Math.min(1, (14 - cycleT) / 0.65)
      : 0;

    // Pause horizontal swim progress smoothly during float so it drifts gently like a buoy
    if (this._swimPhase === undefined) this._swimPhase = 0;
    if (this._lastIdleTime === undefined) this._lastIdleTime = time;
    const idleDt = Math.min(0.05, Math.max(0, time - this._lastIdleTime));
    this._lastIdleTime = time;
    this._swimPhase += idleDt * (0.38 * (1 - floatBlend * 0.88));

    const robotX = this.w * 0.5 + Math.sin(this._swimPhase) * swimSpanX;
    const dx = robotX - planetX;
    const surfaceY = planetY - Math.sqrt(Math.max(1, planetR * planetR - dx * dx));

    // Smooth dive cycle: rises to water surface and bobs gently when floating!
    const rawWave = Math.sin(time * 0.72 - Math.PI * 0.35);
    const swimDepth = Math.max(0, Math.min(1, (rawWave + 0.35) / 1.35));
    const depthFactor = swimDepth * (1 - floatBlend);
    const maxDive = Math.max(90, Math.min(210, this.h - surfaceY - 40));
    const buoyBob = floatBlend * Math.sin(time * 2.6) * 5;
    const robotY = surfaceY - 14 + depthFactor * maxDive + buoyBob;

    // Surface ripple ring when crossing the water boundary OR gently bobbing in upright float!
    if (floatBlend > 0.15) {
      const rp = (time * 0.75) % 1;
      const ringAlpha = (1 - rp) * 0.65 * floatBlend;
      ctx.save();
      ctx.strokeStyle = `rgba(235, 252, 255, ${ringAlpha})`;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(robotX, surfaceY + 8, 28 + rp * 34, 8 + rp * 10, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    } else if (depthFactor > 0.04 && depthFactor < 0.38) {
      const sp = (depthFactor - 0.04) / 0.34;
      const ringAlpha = Math.sin(sp * Math.PI) * 0.85;
      ctx.save();
      ctx.strokeStyle = `rgba(235, 252, 255, ${ringAlpha})`;
      ctx.lineWidth = 3;
      ctx.shadowColor = '#c8f0ff';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.ellipse(robotX, surfaceY + 4, 26 + sp * 42, 8 + sp * 13, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Noticeable underwater depth scaling & gentle dive tilt
    const baseScale = isMobile ? 1.02 : 1.38;
    const scale = baseScale * (1 - depthFactor * 0.26);

    // Rising bubble stream floating up toward the water surface from the submerged robot
    ctx.save();
    for (let i = 0; i < 6; i++) {
      const p = (time * 1.15 + i * 0.17) % 1;
      const vxDir = Math.cos(this._swimPhase) >= 0 ? -1 : 1;
      const bx = robotX + vxDir * (14 + p * 36) + Math.sin(time * 4.5 + i) * 7;
      const by = robotY + 6 - p * (36 + depthFactor * 55);
      if (by < surfaceY - 6) continue;
      const br = (1 - p) * (5 + depthFactor * 2) + 1.6;
      ctx.fillStyle = `rgba(225, 248, 255, ${(1 - p) * 0.72 * (1 - floatBlend * 0.7)})`;
      ctx.strokeStyle = `rgba(255, 255, 255, ${(1 - p) * 0.9 * (1 - floatBlend * 0.7)})`;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();

    // True 2.5D yaw & dive pitch (straightens upright smoothly when floating on the surface!)
    const vxRaw = Math.cos(this._swimPhase);
    const yaw = Math.tanh(vxRaw * 2.2) * (1 - floatBlend);
    const vyRaw = Math.cos(time * 0.72 - Math.PI * 0.35);
    const divePitch = vyRaw * 0.2 * (vxRaw >= 0 ? 1 : -1) * (1 - floatBlend);

    // Draw robot: pure Canvas 2.5D stylized cat-eared robot (zero external CDN, instant classroom load!)
    drawCuteRobotFront(ctx, robotX, robotY, scale, time, {
      swimming: true,
      floating: floatBlend > 0.45,
      yaw,
      divePitch,
      depthDarken: depthFactor,
      lowPerf: this.lowPerf,
      showSparks: depthFactor < 0.18,
      showShadow: false,
    });

    // Subtle deep-ocean caustic light shimmer passing IN FRONT of the submerged robot
    if (depthFactor > 0.2) {
      const subAlpha = Math.min(1, (depthFactor - 0.2) / 0.8);
      ctx.save();
      ctx.beginPath();
      ctx.arc(planetX, planetY, planetR, 0, Math.PI * 2);
      ctx.clip();

      ctx.strokeStyle = `rgba(215, 244, 255, ${subAlpha * 0.32})`;
      ctx.lineWidth = 3.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let ox = -40; ox <= 40; ox += 10) {
        const wy = robotY - 8 + Math.sin((robotX + ox) * 0.04 + time * 2.4) * 6;
        if (ox === -40) ctx.moveTo(robotX + ox, wy);
        else ctx.lineTo(robotX + ox, wy);
      }
      ctx.stroke();
      ctx.restore();
    }
  }

  _drawMiniJeep25D(ctx, x, y, screenAngle, scale, time, { hop = 0, turnLean = 0, celebrating = false } = {}) {
    ctx.save();
    ctx.translate(x, y - hop);

    // Grounded contact shadow on the wooden plank
    ctx.save();
    ctx.translate(0, hop + 4 * scale);
    ctx.rotate(screenAngle);
    ctx.fillStyle = 'rgba(12, 24, 58, 0.32)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 22 * scale, 13 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Rotate jeep chassis along actual maze travel direction (0 = +X right)
    ctx.save();
    ctx.rotate(screenAngle + turnLean * 0.14);
    ctx.scale(scale, scale);

    const bounce = Math.sin(time * 22) * 0.7;

    // 4 chunky rounded off-road wheels
    const wheels = [
      [-12, -11.5],
      [11, -11.5],
      [-12, 11.5],
      [11, 11.5],
    ];
    for (const [wx, wy] of wheels) {
      ctx.fillStyle = '#1b2748';
      ctx.strokeStyle = '#0d152b';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(wx - 5.5, wy - 3.2, 11, 6.4, 2.8);
      ctx.fill();
      ctx.stroke();
      // Subtle rim highlight
      ctx.fillStyle = '#6fe8ff';
      ctx.fillRect(wx - 2, wy - 1, 4, 2);
    }

    // Mini-jeep body (sleek cel-shaded sky-blue & cream)
    const bodyGrad = ctx.createLinearGradient(-18, -10, 18, 10);
    bodyGrad.addColorStop(0, '#72d8ff');
    bodyGrad.addColorStop(0.55, '#42a8f5');
    bodyGrad.addColorStop(1, '#2a72cc');
    ctx.fillStyle = bodyGrad;
    ctx.strokeStyle = '#142347';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(-18, -10.5 + bounce * 0.4, 36, 21, 7.5);
    ctx.fill();
    ctx.stroke();

    // Cream racing hood & top deck trim
    ctx.fillStyle = '#eef8ff';
    ctx.beginPath();
    ctx.roundRect(-13, -7.2 + bounce * 0.4, 25, 14.4, 5);
    ctx.fill();

    // Warm front headlights (+X)
    ctx.fillStyle = '#fff3a8';
    ctx.shadowColor = '#ffe47a';
    ctx.shadowBlur = 7;
    ctx.beginPath();
    ctx.ellipse(17.5, -5.8, 2.3, 3.1, 0, 0, Math.PI * 2);
    ctx.ellipse(17.5, 5.8, 2.3, 3.1, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Glowing rear taillights (-X)
    ctx.fillStyle = '#ff6d7a';
    ctx.beginPath();
    ctx.roundRect(-19, -7.2, 2.6, 4.4, 1.2);
    ctx.roundRect(-19, 2.8, 2.6, 4.4, 1.2);
    ctx.fill();

    // Little straddling robot legs peeking out on both sides (Sample A riding pose!)
    ctx.fillStyle = '#ff9878';
    ctx.strokeStyle = '#1b2748';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(-2, -10.5, 4.2, 2.8, -0.25, 0, Math.PI * 2);
    ctx.ellipse(-2, 10.5, 4.2, 2.8, 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.restore();

    // Upright 2.5D cat-eared robot rider (always reads clearly from 2.5D oblique camera!)
    const facingLeft = Math.cos(screenAngle) < -0.15;
    const headBob = Math.sin(time * 16) * 1.4 - (celebrating ? Math.abs(Math.sin(time * 12)) * 4 : 0);

    ctx.save();
    ctx.translate(0, (-12 + headBob) * scale);
    ctx.scale(facingLeft ? -scale : scale, scale);
    ctx.rotate(turnLean * 0.12);

    // Compact rounded coral-peach torso
    ctx.fillStyle = '#ff9d7e';
    ctx.strokeStyle = '#182447';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-8.5, 2, 17, 11, 5.5);
    ctx.fill();
    ctx.stroke();

    // Plump 3D cel-shaded cat-robot head
    const headGrad = ctx.createRadialGradient(-3, -7, 2, 0, -4, 14);
    headGrad.addColorStop(0, '#ffd4c2');
    headGrad.addColorStop(0.55, '#ffa082');
    headGrad.addColorStop(1, '#e8765c');
    ctx.fillStyle = headGrad;
    ctx.beginPath();
    ctx.arc(0, -4.5, 11.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Cat ears with Sample D glowing cyan jelly tips
    const drawEar = (ex, tilt) => {
      ctx.save();
      ctx.translate(ex, -13);
      ctx.rotate(tilt);
      ctx.fillStyle = '#ff9d7e';
      ctx.strokeStyle = '#182447';
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.moveTo(-4.2, 3);
      ctx.quadraticCurveTo(0, -8.5, 4.2, 3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Jelly cyan glowing tip
      ctx.fillStyle = '#7bf5ff';
      ctx.beginPath();
      ctx.moveTo(-2.1, -1.5);
      ctx.quadraticCurveTo(0, -6.5, 2.1, -1.5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };
    drawEar(-6.8, -0.32);
    drawEar(6.8, 0.32);

    // Glossy visor face + happy glowing cyan eyes
    ctx.fillStyle = '#132042';
    ctx.beginPath();
    ctx.roundRect(-7.5, -8.8, 16, 8.6, 4.3);
    ctx.fill();

    ctx.strokeStyle = '#7ef8ff';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    if (celebrating) {
      // Happy ^ ^ eyes on finish!
      ctx.beginPath();
      ctx.moveTo(-4.6, -4.2);
      ctx.quadraticCurveTo(-2.6, -7.2, -0.6, -4.2);
      ctx.moveTo(2.4, -4.2);
      ctx.quadraticCurveTo(4.4, -7.2, 6.4, -4.2);
      ctx.stroke();
    } else {
      ctx.fillStyle = '#7ef8ff';
      ctx.beginPath();
      ctx.arc(-2.5, -4.6, 2.0, 0, Math.PI * 2);
      ctx.arc(4.2, -4.6, 2.0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
    ctx.restore();
  }

  _updateAndDrawDropping(dt, time) {
    const ctx = this.ctx;
    this.dropTime += dt;

    // Professional UI motion timeline:
    // 4 planks breach sequentially (0.68s stagger), jeep drives full maze smoothly & crosses finish line,
    // followed by a brief celebration + silky glide into the Overview planet position (zero hard cut!).
    const stepDur = 0.68;
    const driveStart = 0.32;
    const driveEnd = 3.75;
    const glideStart = 4.2;
    const totalDropDur = 4.78;

    const landed = Math.min(4, Math.floor(this.dropTime / stepDur) + (this.dropTime > 0.14 ? 1 : 0));
    if (landed > this.droppedCount) {
      this.droppedCount = landed;
      soundFX.playPlankDrop(landed - 1);
      if (this.onDropStep) this.onDropStep(landed);
    }

    drawSpaceBackground(ctx, this.w, this.h, time, this.stars, true);

    const geom = this.currentMap?.geometry;
    if (!geom) return;

    // Smoothly glide water-sphere from centered hero stage -> exact Overview coordinates at the end!
    const isMobile = this.w < 920;
    const startCx = this.w * 0.5;
    const startCy = this.h * 0.53;
    const startR = isMobile
      ? Math.min(this.w * 0.42, 185)
      : Math.min(this.w * 0.33, this.h * 0.4, 290);

    const endCx = isMobile ? this.w * 0.5 : this.w * 0.34;
    const endCy = isMobile ? this.h * 0.3 : this.h * 0.53;
    const endR = isMobile
      ? Math.min(this.w * 0.36, 155)
      : Math.min(this.w * 0.22, this.h * 0.36, 250);

    const glideRaw = Math.max(0, Math.min(1, (this.dropTime - glideStart) / (totalDropDur - glideStart)));
    const glideEase = glideRaw < 0.5
      ? 4 * glideRaw * glideRaw * glideRaw
      : 1 - Math.pow(-2 * glideRaw + 2, 3) / 2;

    const planetCx = startCx + (endCx - startCx) * glideEase;
    const planetCy = startCy + (endCy - startCy) * glideEase;
    const radius = startR + (endR - startR) * glideEase;

    drawGlowingPlanet(ctx, planetCx, planetCy, radius, time);

    // 2.5D Oblique Projection (ZERO perspective trapezoid distortion! True 45°/90°/135° maze geometry)
    const { segments, connectors, endPoint, bounds } = geom;
    const maxSpan = Math.max(bounds.width, bounds.height, 1);
    const mazeScale = (radius * 1.36) / maxSpan;
    // Gently flatten oblique tilt (0.85 -> 1.0) during the final glide so it matches Overview 1:1!
    const tiltY = 0.85 + 0.15 * glideEase;

    const project25D = (wx, wy, wz = 0) => ({
      x: planetCx + (wx - bounds.cx) * mazeScale,
      y: planetCy + (wy - bounds.cy) * mazeScale * tiltY - wz * (radius / 260),
    });

    // Pro UI easing helpers
    const easeOutCubic = (x) => 1 - Math.pow(1 - x, 3);
    const easeOutBack = (x, s = 1.65) => 1 + (s + 1) * Math.pow(x - 1, 3) + s * Math.pow(x - 1, 2);

    // 1. Draw water-surface ripples & underwater anticipation glow first (under planks)
    for (let i = 0; i < segments.length; i++) {
      const startT = i * stepDur;
      const localT = (this.dropTime - startT) / 0.82;
      if (localT < 0) continue;

      const s = segments[i];
      const midSurf = project25D(s.mid.x, s.mid.y, 0);

      // Prominent glowing concentric water ripples (Proposal 1 signature!)
      if (localT >= 0.08 && localT < 2.2) {
        const rippleP = Math.min(1, (localT - 0.08) / 1.45);
        for (let rIdx = 0; rIdx < 3; rIdx++) {
          const rp = Math.max(0, rippleP - rIdx * 0.18);
          if (rp <= 0 || rp >= 1) continue;
          const rx = (22 + rp * 64) * (radius / 260);
          const ry = rx * tiltY * 0.72;
          ctx.save();
          ctx.strokeStyle = `rgba(225, 252, 255, ${(1 - rp) * 0.88})`;
          ctx.lineWidth = (3.2 * (1 - rp) + 1) * (radius / 260);
          ctx.shadowColor = '#8cf2ff';
          ctx.shadowBlur = 10;
          ctx.beginPath();
          ctx.ellipse(midSurf.x, midSurf.y, rx, ry, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      }
    }

    // 2. Build painter-sorted draw list (back-to-front by screen Y so 2.5D overlap is always crisp!)
    const items = [];

    for (let i = 0; i < segments.length; i++) {
      const startT = i * stepDur;
      const localT = (this.dropTime - startT) / 0.82;
      if (localT < 0) continue;

      const s = segments[i];
      const clamped = Math.min(1, localT);

      // 3-stage professional motion curve:
      // 0.00..0.16 anticipation underwater -> 0.16..0.64 energetic breach + nose-up pitch -> 0.64..1.00 buoyant slap-down
      let baseZ = 0;
      let nosePitchZ = 0;
      if (clamped < 0.16) {
        const p = clamped / 0.16;
        baseZ = -18 - Math.sin(p * Math.PI) * 5;
      } else if (clamped < 0.64) {
        const p = (clamped - 0.16) / 0.48;
        baseZ = -18 + easeOutBack(p, 1.4) * 26;
        nosePitchZ = Math.sin(p * Math.PI) * 24;
      } else {
        const p = (clamped - 0.64) / 0.36;
        // Damped spring water-settle
        baseZ = 8 * (1 - easeOutCubic(p)) + Math.sin(p * Math.PI * 2.2) * Math.exp(-p * 3.8) * 3.5;
        nosePitchZ = (1 - p) * 3;
      }
      // Subtle floating bob once settled on water
      if (clamped >= 1 && glideRaw < 0.9) {
        baseZ += Math.sin(time * 3.2 + i * 1.4) * 1.1 * (1 - glideEase);
      }

      const mid2D = project25D(s.mid.x, s.mid.y, 0);
      items.push({
        type: 'board',
        sortY: mid2D.y,
        seg: s,
        index: i,
        localT,
        clamped,
        baseZ,
        nosePitchZ,
      });
    }

    for (let i = 0; i < connectors.length; i++) {
      const startT = (i + 1) * stepDur + 0.12;
      const localT = (this.dropTime - startT) / 0.55;
      if (localT < 0) continue;
      const clamped = Math.min(1, localT);
      const c = connectors[i];
      const cx = (c.poly[0].x + c.poly[1].x + c.poly[2].x) / 3;
      const cy = (c.poly[0].y + c.poly[1].y + c.poly[2].y) / 3;
      const mid2D = project25D(cx, cy, 0);
      const wz = (1 - easeOutBack(clamped, 1.2)) * -18;
      items.push({
        type: 'connector',
        sortY: mid2D.y - 2,
        conn: c,
        clamped,
        wz,
      });
    }

    items.sort((a, b) => a.sortY - b.sortY);

    for (const item of items) {
      if (item.type === 'connector') {
        const pts = item.conn.poly.map((pt) => project25D(pt.x, pt.y, item.wz));
        drawBeveledConnectorPoly(ctx, pts, Math.min(1, item.clamped * 1.25));
        continue;
      }

      const { seg, index, localT, clamped, baseZ, nosePitchZ } = item;

      // Project 4 plank corners with Proposal 1 nose-up breach pitch (leading edge poly[1], poly[2] lifts higher!)
      const topPts = seg.poly.map((pt, cornerIdx) => {
        const isLeading = cornerIdx === 1 || cornerIdx === 2;
        const z = baseZ + (isLeading ? nosePitchZ : nosePitchZ * 0.12);
        return project25D(pt.x, pt.y, z);
      });

      // Soft water contact shadow directly beneath the plank
      const shadowPts = seg.poly.map((pt) => project25D(pt.x, pt.y, -4));
      ctx.save();
      ctx.fillStyle = `rgba(10, 32, 74, ${0.24 * Math.min(1, clamped * 1.4)})`;
      ctx.beginPath();
      shadowPts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // 3D wooden slab thickness underside (gives unmistakable solid 2.5D volume!)
      const thicknessPx = Math.max(3, 6.5 * (radius / 260) * (1 - glideEase * 0.55));
      ctx.save();
      ctx.globalAlpha = Math.min(1, 0.2 + easeOutCubic(clamped) * 0.8);
      ctx.fillStyle = '#8b4e24';
      ctx.strokeStyle = '#3d1e0a';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      topPts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y + thicknessPx) : ctx.lineTo(p.x, p.y + thicknessPx)));
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Top wooden plank surface
      drawWoodPlankPoly(ctx, topPts, `${index + 1}`, seg.heading, clamped > 0.72 ? 0.55 : 0.25);

      // Subtle aqua refraction shimmer while breaking through water surface
      if (clamped < 0.52) {
        ctx.fillStyle = `rgba(130, 232, 255, ${(1 - clamped / 0.52) * 0.42})`;
        ctx.beginPath();
        topPts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // Sparkling water spray droplets bursting upward during breach!
      if (localT >= 0.18 && localT < 1.15 && !this.lowPerf) {
        const dp = (localT - 0.18) / 0.97;
        const leadMid = {
          x: (topPts[1].x + topPts[2].x) * 0.5,
          y: (topPts[1].y + topPts[2].y) * 0.5,
        };
        ctx.save();
        for (let d = 0; d < 7; d++) {
          const ang = -Math.PI * 0.9 + (d / 6) * Math.PI * 0.8;
          const spd = (18 + (d % 3) * 11) * (radius / 260) * dp;
          const dx = leadMid.x + Math.cos(ang) * spd;
          const dy = leadMid.y + Math.sin(ang) * spd - dp * 22 + dp * dp * 38;
          const dr = Math.max(1.4, (1 - dp) * 4.2);
          ctx.fillStyle = `rgba(232, 253, 255, ${(1 - dp) * 0.92})`;
          ctx.beginPath();
          ctx.arc(dx, dy, dr, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    // 3. Cute Finish Flag / Checkered Goal Marker pops up once Plank 4 breaches!
    const finishPopT = Math.max(0, Math.min(1, (this.dropTime - stepDur * 3.15) / 0.45));
    const endScreen = project25D(endPoint.x, endPoint.y, 0);
    if (finishPopT > 0) {
      const fScale = Math.max(0.01, easeOutBack(finishPopT, 1.8) * (radius / 260));
      ctx.save();
      ctx.translate(endScreen.x, endScreen.y);
      ctx.scale(fScale, fScale);
      // Glowing goal ring on plank end
      ctx.strokeStyle = 'rgba(255, 206, 110, 0.9)';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.ellipse(0, 0, 14, 10, 0, 0, Math.PI * 2);
      ctx.stroke();
      // Cute pennant pole + waving orange-gold flag
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -28);
      ctx.stroke();
      const wave = Math.sin(time * 9) * 2.5;
      ctx.fillStyle = '#ff9f4d';
      ctx.strokeStyle = '#3a1c08';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, -28);
      ctx.quadraticCurveTo(11, -29 + wave, 20, -23 + wave * 0.6);
      ctx.lineTo(0, -16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 4. Arc-length-parameterized Jeep path across ALL 4 planks -> Finish Line!
    let totalLen = 0;
    const segLens = segments.map((s) => {
      const len = Math.hypot(s.end.x - s.start.x, s.end.y - s.start.y);
      totalLen += len;
      return len;
    });

    const driveRaw = Math.max(0, Math.min(1, (this.dropTime - driveStart) / (driveEnd - driveStart)));
    // Smooth acceleration out of start & gentle settle right onto finish line
    const driveProgress = driveRaw < 0.12
      ? (driveRaw / 0.12) * (driveRaw / 0.12) * 0.12
      : driveRaw > 0.9
        ? 0.9 + (1 - Math.pow(1 - (driveRaw - 0.9) / 0.1, 2)) * 0.1
        : driveRaw;

    let remainDist = driveProgress * totalLen;
    let activeSeg = segments[0];
    let segFrac = 0;
    for (let i = 0; i < segments.length; i++) {
      if (remainDist <= segLens[i] || i === segments.length - 1) {
        activeSeg = segments[i];
        segFrac = segLens[i] > 0 ? Math.min(1, remainDist / segLens[i]) : 0;
        break;
      }
      remainDist -= segLens[i];
    }

    const jeepWorldX = activeSeg.start.x + (activeSeg.end.x - activeSeg.start.x) * segFrac;
    const jeepWorldY = activeSeg.start.y + (activeSeg.end.y - activeSeg.start.y) * segFrac;

    // Exact screen-space travel angle (accounting for 2.5D tiltY so jeep wheels align 100% with the plank!)
    const targetScreenAngle = Math.atan2(
      (activeSeg.end.y - activeSeg.start.y) * tiltY,
      activeSeg.end.x - activeSeg.start.x
    );
    if (this.jeepHeading === undefined || this.dropTime < 0.05) {
      this.jeepHeading = targetScreenAngle;
    }
    let angDiff = targetScreenAngle - this.jeepHeading;
    while (angDiff > Math.PI) angDiff -= Math.PI * 2;
    while (angDiff < -Math.PI) angDiff += Math.PI * 2;
    this.jeepHeading += angDiff * Math.min(1, dt * 11);

    const jeepScreen = project25D(jeepWorldX, jeepWorldY, 2);
    const isDriving = this.dropTime >= driveStart && driveRaw < 1;
    const celebrating = driveRaw >= 1;

    // Spawn cute exhaust puffs while driving
    if (isDriving && !this.lowPerf && Math.random() < dt * 14) {
      this.exhaustPuffs.push({
        x: jeepScreen.x - Math.cos(this.jeepHeading) * 16 * (radius / 260),
        y: jeepScreen.y - Math.sin(this.jeepHeading) * 16 * (radius / 260),
        life: 0,
        maxLife: 0.45,
        r: 3 + Math.random() * 2.5,
      });
    }
    for (let i = this.exhaustPuffs.length - 1; i >= 0; i--) {
      const p = this.exhaustPuffs[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.exhaustPuffs.splice(i, 1);
        continue;
      }
      const prog = p.life / p.maxLife;
      ctx.save();
      ctx.fillStyle = `rgba(225, 248, 255, ${(1 - prog) * 0.65})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y - prog * 8, p.r * (1 + prog * 0.8), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Trigger finish-line star burst the exact moment the jeep crosses the goal!
    if (celebrating && !this.finishBursted) {
      this.finishBursted = true;
      const colors = ['#ffe17d', '#7cf5ff', '#ffa680', '#8ef5c0', '#ffffff'];
      for (let i = 0; i < 18; i++) {
        const ang = (i / 18) * Math.PI * 2 + (Math.random() - 0.5) * 0.3;
        const spd = 48 + Math.random() * 68;
        this.finishSparks.push({
          x: endScreen.x,
          y: endScreen.y - 6,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 30,
          size: 4 + Math.random() * 4.5,
          color: colors[i % colors.length],
          life: 0,
          maxLife: 0.85,
        });
      }
    }

    // Draw the 2.5D directional mini-jeep + cat-eared robot (fades cleanly as Overview takes over)
    if (this.dropTime >= driveStart - 0.15) {
      const appear = Math.min(1, (this.dropTime - (driveStart - 0.15)) / 0.25);
      const jeepFade = 1 - Math.max(0, (glideRaw - 0.45) / 0.55);
      const celTime = Math.max(0, this.dropTime - driveEnd);
      const hop = celebrating
        ? Math.abs(Math.sin(celTime * 11)) * Math.exp(-celTime * 2.2) * 16
        : Math.abs(Math.sin(this.dropTime * 14)) * 2.2;
      const jeepScale = Math.max(0.62, (radius / 255) * 0.92) * easeOutBack(appear, 1.3);

      ctx.save();
      ctx.globalAlpha = Math.max(0, jeepFade);
      this._drawMiniJeep25D(ctx, jeepScreen.x, jeepScreen.y, this.jeepHeading, jeepScale, time, {
        hop,
        turnLean: Math.max(-1, Math.min(1, angDiff * 2.2)),
        celebrating,
      });
      ctx.restore();
    }

    // Render finish-line celebratory 4-point star confetti
    for (let i = this.finishSparks.length - 1; i >= 0; i--) {
      const sp = this.finishSparks[i];
      sp.life += dt;
      if (sp.life >= sp.maxLife) {
        this.finishSparks.splice(i, 1);
        continue;
      }
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.vy += 120 * dt;
      const alpha = 1 - sp.life / sp.maxLife;
      drawFourPointStar(ctx, sp.x, sp.y, sp.size * alpha, sp.color, alpha);
    }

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

    // Gentle micro-settle animation (seamless handoff from dropping glide!)
    const intro = Math.min(1, (this.overviewTimer || 0) * 3.0);
    const ease = 1 - Math.pow(1 - intro, 3);
    const radius = targetR * (0.96 + 0.04 * ease);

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

    // Draw the actual drawn wooden maze prominently centered on the glowing water-sphere!
    if (this.currentMap) {
      const { segments, connectors, startPoint, endPoint, bounds } = this.currentMap.geometry;
      const maxSpan = Math.max(bounds.width, bounds.height, 1);
      const mazeScale = (radius * 1.38) / maxSpan;
      const ox = planetCx - bounds.cx * mazeScale;
      const oy = planetCy - bounds.cy * mazeScale;

      const mapPt = (p) => ({ x: p.x * mazeScale + ox, y: p.y * mazeScale + oy });

      // 3D beveled translucent water-crystal triangle connectors
      for (const c of connectors) {
        const poly = c.poly.map(mapPt);
        drawBeveledConnectorPoly(ctx, poly, 0.96);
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

      // Cute waving 2.5D cat-eared robot perched cheerfully on the planet's top crown with soft contact shadow!
      drawCuteRobotFront(ctx, planetCx, planetCy - radius - 14, Math.max(0.58, radius / 330), time, {
        waving: true,
        showSparks: true,
        showShadow: true,
      });
    }
  }
}
