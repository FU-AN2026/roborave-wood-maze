/**
 * Storybook Space Art Renderer (Canvas 2D)
 * Draws the twinkling night sky, nebula, spiral galaxy, glowing azure planet,
 * pastel coral-peach cat-eared robot (front/running/back/waving),
 * and hand-crafted wooden planks with rivets & meteor trails.
 */

export function createStarfield(count = 75) {
  const stars = [];
  for (let i = 0; i < count; i++) {
    stars.push({
      x: Math.random(),
      y: Math.random(),
      size: Math.random() < 0.18 ? 4 + Math.random() * 5 : 1 + Math.random() * 2,
      isCross: Math.random() < 0.18,
      phase: Math.random() * Math.PI * 2,
      speed: 1.2 + Math.random() * 2.2,
      color: Math.random() < 0.25 ? '#9df0ff' : '#fff2c2',
    });
  }
  return stars;
}

export function drawFourPointStar(ctx, x, y, r, color, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = r * 2.2;
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.quadraticCurveTo(x, y, x, y + r);
  ctx.quadraticCurveTo(x, y, x - r, y);
  ctx.quadraticCurveTo(x, y, x, y - r);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function drawSpaceBackground(ctx, w, h, time, stars, showGalaxy = true) {
  // Deep indigo-navy space gradient
  const grad = ctx.createRadialGradient(w * 0.5, h * 0.35, w * 0.05, w * 0.5, h * 0.5, Math.max(w, h) * 0.8);
  grad.addColorStop(0, '#1e245c');
  grad.addColorStop(0.5, '#121740');
  grad.addColorStop(1, '#0a0e29');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Soft glowing purple-magenta nebula wisps
  ctx.save();
  const neb1 = ctx.createRadialGradient(w * 0.15, h * 0.72, 10, w * 0.15, h * 0.72, w * 0.32);
  neb1.addColorStop(0, 'rgba(138, 84, 255, 0.22)');
  neb1.addColorStop(0.6, 'rgba(92, 54, 196, 0.08)');
  neb1.addColorStop(1, 'rgba(92, 54, 196, 0)');
  ctx.fillStyle = neb1;
  ctx.fillRect(0, 0, w, h);

  const neb2 = ctx.createRadialGradient(w * 0.85, h * 0.25, 10, w * 0.85, h * 0.25, w * 0.28);
  neb2.addColorStop(0, 'rgba(72, 180, 255, 0.14)');
  neb2.addColorStop(1, 'rgba(72, 180, 255, 0)');
  ctx.fillStyle = neb2;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();

  // Distant spiral galaxy (bottom-left or bottom-right in overview)
  if (showGalaxy) {
    ctx.save();
    ctx.translate(w * 0.14, h * 0.84);
    ctx.rotate(-0.32 + Math.sin(time * 0.15) * 0.03);
    ctx.scale(1, 0.45);
    const gCore = ctx.createRadialGradient(0, 0, 2, 0, 0, 72);
    gCore.addColorStop(0, 'rgba(255, 224, 178, 0.75)');
    gCore.addColorStop(0.3, 'rgba(175, 130, 255, 0.35)');
    gCore.addColorStop(0.7, 'rgba(110, 80, 220, 0.12)');
    gCore.addColorStop(1, 'rgba(110, 80, 220, 0)');
    ctx.fillStyle = gCore;
    ctx.beginPath();
    ctx.arc(0, 0, 72, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Twinkling stars
  for (const s of stars) {
    const twinkle = 0.45 + 0.55 * Math.sin(time * s.speed + s.phase);
    const sx = s.x * w;
    const sy = s.y * h;
    if (s.isCross) {
      drawFourPointStar(ctx, sx, sy, s.size * (0.8 + 0.25 * twinkle), s.color, twinkle);
    } else {
      ctx.fillStyle = s.color;
      ctx.globalAlpha = twinkle * 0.85;
      ctx.beginPath();
      ctx.arc(sx, sy, s.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }
}

/**
 * Trace an organic, gently undulating zero-gravity liquid water-sphere contour
 */
function traceWaterSpherePath(ctx, cx, cy, radius, time) {
  const steps = 120;
  const amp1 = Math.min(6, radius * 0.012);
  const amp2 = Math.min(3.5, radius * 0.007);
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const wobble =
      Math.sin(a * 5 + time * 2.1) * amp1 +
      Math.cos(a * 9 - time * 1.6) * amp2;
    const r = radius + wobble;
    const px = cx + Math.cos(a) * r;
    const py = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

export function drawGlowingPlanet(ctx, cx, cy, radius, time = 0) {
  ctx.save();

  // 1. Luminous icy bluish-white outer aura
  const outerHalo = ctx.createRadialGradient(
    cx,
    cy - radius * 0.08,
    radius * 0.85,
    cx,
    cy,
    radius * 1.28
  );
  outerHalo.addColorStop(0, 'rgba(220, 244, 255, 0.66)');
  outerHalo.addColorStop(0.38, 'rgba(148, 212, 255, 0.34)');
  outerHalo.addColorStop(0.72, 'rgba(92, 158, 255, 0.11)');
  outerHalo.addColorStop(1, 'rgba(92, 158, 255, 0)');
  ctx.fillStyle = outerHalo;
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 1.28, 0, Math.PI * 2);
  ctx.fill();

  // 2. Orbiting micro bluish-white water droplets hovering right outside the zero-gravity water sphere
  for (let i = 0; i < 8; i++) {
    const baseAng = -Math.PI * 0.88 + (i / 7) * Math.PI * 0.76;
    const ang = baseAng + Math.sin(time * 0.7 + i * 1.3) * 0.06;
    const dist = radius + 12 + Math.sin(time * 2.3 + i * 2.1) * 7;
    const dx = cx + Math.cos(ang) * dist;
    const dy = cy + Math.sin(ang) * dist;
    const dr = 3 + (i % 3) * 2.2;
    const dropGrad = ctx.createRadialGradient(dx - dr * 0.3, dy - dr * 0.3, 0.5, dx, dy, dr);
    dropGrad.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
    dropGrad.addColorStop(0.5, 'rgba(205, 236, 255, 0.88)');
    dropGrad.addColorStop(1, 'rgba(108, 178, 255, 0.22)');
    ctx.fillStyle = dropGrad;
    ctx.beginPath();
    ctx.arc(dx, dy, dr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Clip inside undulating liquid sphere!
  traceWaterSpherePath(ctx, cx, cy, radius, time);
  ctx.clip();

  // 3. Translucent icy bluish-white liquid water interior (luminous white-blue crown -> deep cobalt)
  const body = ctx.createRadialGradient(
    cx - radius * 0.14,
    cy - radius * 0.54,
    radius * 0.05,
    cx,
    cy + radius * 0.04,
    radius * 1.08
  );
  body.addColorStop(0, 'rgba(242, 251, 255, 0.96)');
  body.addColorStop(0.22, 'rgba(176, 226, 255, 0.92)');
  body.addColorStop(0.54, 'rgba(76, 162, 245, 0.88)');
  body.addColorStop(0.84, 'rgba(34, 92, 198, 0.91)');
  body.addColorStop(1, 'rgba(18, 48, 138, 0.95)');
  ctx.fillStyle = body;
  ctx.fillRect(cx - radius - 12, cy - radius - 12, (radius + 12) * 2, (radius + 12) * 2);

  // 4. Smooth high-density underwater bluish-white caustic wave ribbons (zero polygonal jaggies!)
  ctx.save();
  for (let w = 0; w < 4; w++) {
    const baseY = cy - radius * 0.62 + w * radius * 0.34;
    ctx.beginPath();
    const stepX = Math.max(8, radius / 48);
    for (let x = -radius; x <= radius; x += stepX) {
      const waveY =
        baseY +
        Math.sin(x * 0.011 + time * (1.25 + w * 0.2) + w * 1.4) * (radius * 0.028) +
        Math.cos(x * 0.021 - time * 0.95 + w) * (radius * 0.014);
      if (x === -radius) ctx.moveTo(cx + x, waveY);
      else ctx.lineTo(cx + x, waveY);
    }
    ctx.strokeStyle =
      w < 2 ? 'rgba(235, 250, 255, 0.28)' : 'rgba(175, 224, 255, 0.16)';
    ctx.lineWidth = Math.max(4, radius * 0.026);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.shadowColor = '#c8eeff';
    ctx.shadowBlur = 16;
    ctx.stroke();
  }
  ctx.restore();

  // 5. Refractive internal bottom bluish-white caustic glow
  const bottomRefract = ctx.createRadialGradient(
    cx + radius * 0.12,
    cy + radius * 0.72,
    radius * 0.05,
    cx + radius * 0.1,
    cy + radius * 0.65,
    radius * 0.62
  );
  bottomRefract.addColorStop(0, 'rgba(225, 245, 255, 0.5)');
  bottomRefract.addColorStop(0.5, 'rgba(155, 215, 255, 0.18)');
  bottomRefract.addColorStop(1, 'rgba(155, 215, 255, 0)');
  ctx.fillStyle = bottomRefract;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fill();

  // 6. Rising translucent glass bubbles with specular dots inside the water sphere
  ctx.save();
  for (let i = 0; i < 11; i++) {
    const prog = ((time * (0.09 + (i % 4) * 0.025) + i * 0.17) % 1);
    const bx = cx + Math.sin(time * 0.8 + i * 2.1) * radius * 0.62;
    const by = cy + radius * 0.65 - prog * radius * 1.35;
    const br = Math.max(2.5, radius * (0.014 + (i % 4) * 0.009));
    const fade = Math.sin(prog * Math.PI);

    ctx.globalAlpha = fade * 0.78;
    ctx.fillStyle = 'rgba(205, 252, 255, 0.18)';
    ctx.strokeStyle = 'rgba(235, 254, 255, 0.68)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Specular glint on each bubble
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(bx - br * 0.32, by - br * 0.32, Math.max(1, br * 0.26), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // 7. Crisp Pixar-style curved glossy water-droplet specular highlight near top-left
  ctx.save();
  ctx.translate(cx - radius * 0.22, cy - radius * 0.64);
  ctx.rotate(-0.32);
  const specGrad = ctx.createLinearGradient(0, -radius * 0.08, 0, radius * 0.1);
  specGrad.addColorStop(0, 'rgba(255, 255, 255, 0.72)');
  specGrad.addColorStop(1, 'rgba(210, 252, 255, 0)');
  ctx.fillStyle = specGrad;
  ctx.beginPath();
  ctx.ellipse(0, 0, radius * 0.32, radius * 0.085, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 8. Soft inner Fresnel rim highlight for crystal-water volume
  const fresnel = ctx.createRadialGradient(cx, cy, radius * 0.72, cx, cy, radius * 1.02);
  fresnel.addColorStop(0, 'rgba(255, 255, 255, 0)');
  fresnel.addColorStop(0.84, 'rgba(130, 240, 255, 0.14)');
  fresnel.addColorStop(1, 'rgba(225, 254, 255, 0.78)');
  ctx.fillStyle = fresnel;
  ctx.beginPath();
  ctx.arc(cx, cy, radius + 8, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  // 9. Soft Fresnel gradient rim (NO thick hard white sticker outline!)
  ctx.save();
  const rimStroke = ctx.createLinearGradient(cx, cy - radius, cx, cy + radius);
  rimStroke.addColorStop(0, 'rgba(245, 252, 255, 0.72)');
  rimStroke.addColorStop(0.28, 'rgba(175, 228, 255, 0.36)');
  rimStroke.addColorStop(0.7, 'rgba(110, 185, 255, 0.14)');
  rimStroke.addColorStop(1, 'rgba(165, 220, 255, 0.06)');
  ctx.strokeStyle = rimStroke;
  ctx.lineWidth = Math.max(1.5, Math.min(2.6, radius * 0.0045));
  ctx.shadowColor = '#c8eeff';
  ctx.shadowBlur = 14;
  traceWaterSpherePath(ctx, cx, cy, radius - 0.5, time);
  ctx.stroke();
  ctx.restore();
}

/**
 * Draw the adorable pastel coral-peach cat-eared robot (Front / Idle / Waving / Running)
 */
export function drawCuteRobotFront(ctx, x, y, scale = 1, time = 0, options = {}) {
  const {
    waving = false,
    running = false,
    swimming = false,
    floating = false,
    yaw = 0, // -1 (facing left) .. 0 (front) .. +1 (facing right) — true 3D spherical turn, never flat paper!
    divePitch = 0,
    depthDarken = 0,
    lowPerf = false,
    showSparks = true,
    showShadow = true,
  } = options;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(divePitch);
  ctx.scale(scale, scale);

  // Clamp 2.5D yaw (-1..+1): smooth 3/4 oblique turn without ever overlapping visor or turning muddy brown!
  const yw = Math.max(-1, Math.min(1, yaw));
  const facingSign = swimming ? (yw >= 0 ? 1 : -1) : 1;
  const turnAmt = swimming ? Math.min(1, Math.abs(yw) * 1.15) : Math.abs(yw);

  // Alternate playfully between Freestyle (自由式) and Doraemon Breaststroke (蛙式) every 6 seconds when swimming!
  const isBreaststroke = swimming && Math.floor(time / 6) % 2 === 1;

  const bob = swimming
    ? isBreaststroke
      ? Math.sin(time * 4.0) * 5.5
      : Math.sin(time * 3.4) * 3.8
    : running
    ? Math.abs(Math.sin(time * 12)) * -7
    : Math.sin(time * 3.2) * 3.5;
  const tilt = swimming
    ? Math.sin(time * 3.8) * 0.08 * facingSign
    : running
    ? 0.08
    : Math.sin(time * 1.8) * 0.03;

  // Ground shadow (hidden when swimming in water!)
  if (showShadow && !swimming) {
    ctx.fillStyle = 'rgba(15, 42, 96, 0.38)';
    ctx.beginPath();
    ctx.ellipse(0, 40, 26 - bob * 0.4, 7.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Trailing cute puff clouds when running
  if (running) {
    for (let i = 0; i < 3; i++) {
      const p = ((time * 2.8 + i * 0.33) % 1);
      const px = -26 - p * 42;
      const py = 32 - p * 8 + Math.sin(p * 6) * 2;
      const pr = (1 - p) * 9 + 2;
      ctx.fillStyle = `rgba(255, 248, 240, ${(1 - p) * 0.85})`;
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.arc(px - pr * 0.6, py + 2, pr * 0.7, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.translate(0, bob);
  ctx.rotate(tilt);

  const strokeColor = '#261c3a';

  // ==================== 2.5D DORAEMON-STYLE SWIMMING POSE ====================
  if (swimming && !floating) {
    ctx.save();
    // Flip cleanly toward travel direction (facing right = +X)
    ctx.scale(facingSign, 1);

    // Subtle cool-aqua tint in deeper water (stays bright coral-peach, NEVER muddy brown!)
    const shellGrad = ctx.createRadialGradient(-4, -14, 5, 4, 4, 44);
    shellGrad.addColorStop(0, '#ffe2cc');
    shellGrad.addColorStop(0.55, '#ffa284');
    shellGrad.addColorStop(1, '#e47260');

    const bodyTilt = -0.34 + Math.sin(time * 4.0) * 0.06;

    // 1. Gracefully upward-curved cat tail with glowing cyan jelly tip (ALWAYS curves UP!)
    ctx.save();
    ctx.translate(-22, 4);
    const tailWag = Math.sin(time * 6.8) * 3.2;
    const tipX = -15 + tailWag * 0.5;
    const tipY = -22 + Math.abs(tailWag) * 0.3;
    ctx.lineCap = 'round';
    // Cel-toon outer contour
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 11.5;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-16, -2, tipX, tipY);
    ctx.stroke();
    // Coral-peach inner tail curve
    ctx.strokeStyle = '#f59276';
    ctx.lineWidth = 6.5;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-16, -2, tipX, tipY);
    ctx.stroke();
    // Glowing cyan jelly tail tip
    ctx.fillStyle = '#7bf8ff';
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(tipX, tipY, 4.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // 2. Streamlined horizontal 2.5D torso & kicking legs
    ctx.save();
    ctx.rotate(bodyTilt);

    // Far-side arm (behind body)
    const strokePhase = isBreaststroke ? time * 4.2 : time * 5.6;
    const farArmAng = isBreaststroke
      ? -0.7 + Math.sin(strokePhase) * 0.9
      : Math.sin(strokePhase + Math.PI) * 1.05 - 0.2;
    ctx.save();
    ctx.translate(2, 6);
    ctx.rotate(farArmAng);
    ctx.fillStyle = '#e8826e';
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.roundRect(-4, -4, 16, 8.5, 4.2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Kicking legs trailing horizontally behind!
    const kickA = isBreaststroke ? Math.sin(strokePhase - 0.7) * 0.55 : Math.sin(strokePhase * 1.5) * 0.55;
    const kickB = isBreaststroke ? Math.sin(strokePhase - 0.7) * 0.55 : -Math.sin(strokePhase * 1.5) * 0.55;
    const drawSwimLeg = (ly, ang, fill) => {
      ctx.save();
      ctx.translate(-20, ly);
      ctx.rotate(ang);
      ctx.fillStyle = fill;
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.roundRect(-13, -4.5, 15, 9, 4.5);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    };
    drawSwimLeg(2, kickB, '#e27b68');
    drawSwimLeg(9, kickA, '#f5957a');

    // Chubby 2.5D horizontal torso with cream belly patch
    ctx.fillStyle = shellGrad;
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.roundRect(-24, -4, 34, 22, 11);
    ctx.fill();
    ctx.stroke();

    // Cream chest belly + tiny glowing cyan core
    ctx.fillStyle = '#f2f9ff';
    ctx.beginPath();
    ctx.ellipse(-6, 11, 11, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7bf8ff';
    ctx.beginPath();
    ctx.arc(-2, 12, 2.8, 0, Math.PI * 2);
    ctx.fill();

    // Near-side arm (in front of body, with cyan wristband!)
    const nearArmAng = isBreaststroke
      ? -0.7 + Math.sin(strokePhase) * 0.9
      : Math.sin(strokePhase) * 1.05 - 0.2;
    ctx.save();
    ctx.translate(0, 10);
    ctx.rotate(nearArmAng);
    ctx.fillStyle = '#ffa688';
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.roundRect(-3, -4.2, 17, 8.8, 4.4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#7bf8ff';
    ctx.fillRect(8, -3.5, 2.8, 7);
    ctx.restore();

    ctx.restore(); // end bodyTilt

    // 3. Plump 2.5D Cat Head (lifted slightly forward so the cute face is always clear!)
    ctx.save();
    ctx.translate(14, -10);
    ctx.rotate(0.06 + Math.sin(time * 3.4) * 0.04);

    // Sample D frosted glowing cyan jelly cat ears!
    const earTwitch = Math.sin(time * 5.0) * 1.2;
    const drawSwimEar = (ex, ey, tiltAng, isBack) => {
      ctx.save();
      ctx.translate(ex, ey);
      ctx.rotate(tiltAng);
      const earGrad = ctx.createLinearGradient(0, -24, 0, 4);
      earGrad.addColorStop(0, '#8ef9ff');
      earGrad.addColorStop(0.45, '#b8f4ff');
      earGrad.addColorStop(0.75, '#ffb79a');
      earGrad.addColorStop(1, '#f08f75');
      ctx.fillStyle = isBack ? '#e68c74' : earGrad;
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-9, 4);
      ctx.quadraticCurveTo(0, -22 + earTwitch, 9, 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Translucent cyan jelly inner glow
      ctx.fillStyle = isBack ? 'rgba(126, 248, 255, 0.55)' : 'rgba(126, 248, 255, 0.85)';
      ctx.beginPath();
      ctx.moveTo(-4.5, 0);
      ctx.quadraticCurveTo(0, -14 + earTwitch * 0.8, 4.5, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };
    // Back ear behind head
    drawSwimEar(11, -18, 0.34, true);

    // Plump round 2.5D head
    const headGrad = ctx.createRadialGradient(-6, -8, 4, 0, 0, 28);
    headGrad.addColorStop(0, '#ffe4cf');
    headGrad.addColorStop(0.55, '#ffa284');
    headGrad.addColorStop(1, '#e16f5e');
    ctx.fillStyle = headGrad;
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.ellipse(0, 0, 24.5, 20.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Front ear on crown
    drawSwimEar(-7, -18, -0.26, false);

    // Glossy specular highlight on forehead
    ctx.fillStyle = 'rgba(255, 252, 255, 0.48)';
    ctx.beginPath();
    ctx.ellipse(-4, -12, 10, 3.6, -0.18, 0, Math.PI * 2);
    ctx.fill();

    // Clean 2.5D visor positioned toward the front (+X) — NEVER covered by headphone!
    const visorShift = 5.5 + turnAmt * 2.5;
    ctx.fillStyle = '#152042';
    ctx.strokeStyle = '#2d3f72';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(visorShift - 14, -10.5, 28, 19.5, 9);
    ctx.fill();
    ctx.stroke();

    // Bright glowing cyan eyes + natural blink
    const blinkCycle = time % 3.8;
    const isBlinking = blinkCycle > 3.64;
    ctx.save();
    ctx.fillStyle = '#7bf9ff';
    if (!lowPerf) {
      ctx.shadowColor = '#7bf9ff';
      ctx.shadowBlur = 10;
    }
    if (isBlinking) {
      ctx.fillRect(visorShift - 7.5, -1, 6, 2.2);
      ctx.fillRect(visorShift + 2.5, -1, 6, 2.2);
    } else {
      ctx.beginPath();
      ctx.roundRect(visorShift - 7.5, -5.8, 5.6, 9.6, 2.8);
      ctx.roundRect(visorShift + 2.8, -5.8, 5.6, 9.6, 2.8);
      ctx.fill();
      // Tiny white eye sparkles
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(visorShift - 5.8, -3.5, 1.3, 0, Math.PI * 2);
      ctx.arc(visorShift + 4.5, -3.5, 1.3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Cute rosy blush cheeks
    ctx.fillStyle = 'rgba(255, 120, 148, 0.58)';
    ctx.beginPath();
    ctx.ellipse(visorShift - 9.5, 5.2, 3.2, 1.8, 0, 0, Math.PI * 2);
    ctx.ellipse(visorShift + 10.2, 5.2, 3.2, 1.8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Side headphone pod tucked cleanly on the BACK-SIDE cheek (-X), ZERO overlap with visor!
    ctx.fillStyle = '#243058';
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(-16.5, 1, 5.6, 8.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#7bf8ff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(-16.5, 1, 2.8, 4.6, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Gentle crystal-aqua underwater tint (keeps coral-peach fresh & luminous!)
    if (depthDarken > 0.04) {
      ctx.fillStyle = `rgba(48, 165, 255, ${Math.min(0.26, depthDarken * 0.26)})`;
      ctx.beginPath();
      ctx.ellipse(0, 0, 24.5, 20.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore(); // end head
    ctx.restore(); // end facingSign
    ctx.restore(); // end root
    return;
  }

  // ==================== STANDARD 2.5D FRONT / FLOATING (站姿水母漂) / WAVING / RUNNING POSE ====================
  const faceShift = floating ? Math.sin(time * 1.4) * 3.5 : yw * 8;
  const earShift = floating ? faceShift * 0.45 : yw * 4;

  // Upward-curved cat tail peeking behind the upright floating cat!
  if (floating) {
    ctx.save();
    ctx.translate(15, 16);
    const wag = Math.sin(time * 4.2) * 3.2;
    const tx = 14 + wag * 0.5;
    const ty = -18 + Math.abs(wag) * 0.25;
    ctx.lineCap = 'round';
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(15, 0, tx, ty);
    ctx.stroke();
    ctx.strokeStyle = '#f59276';
    ctx.lineWidth = 6.2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(15, 0, tx, ty);
    ctx.stroke();
    ctx.fillStyle = '#7bf8ff';
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(tx, ty, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Volumetric 2.5D radial shading
  const bodyGrad = ctx.createRadialGradient(-8 + faceShift * 0.4, -22, 6, 0, -4, 46);
  bodyGrad.addColorStop(0, '#ffe0c7');
  bodyGrad.addColorStop(0.5, '#ffa688');
  bodyGrad.addColorStop(1, '#d96f62');

  const leftLegY = floating
    ? Math.sin(time * 2.8) * 3.2
    : running
    ? Math.sin(time * 12) * 6
    : 0;
  const rightLegY = floating
    ? Math.sin(time * 2.8 + 1.4) * 3.2
    : running
    ? -Math.sin(time * 12) * 6
    : 0;

  ctx.fillStyle = '#eb8470';
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = 3;

  // Left & right legs (gently dangling/treading when floating upright on water!)
  ctx.beginPath();
  ctx.roundRect(-14 + (floating ? 0 : yw * 2), 24 + leftLegY * 0.5, 10, 14, 5);
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.roundRect(4 + (floating ? 0 : yw * 2), 24 + rightLegY * 0.5, 10, 14, 5);
  ctx.fill();
  ctx.stroke();

  const drawArm = (isLeft) => {
    ctx.save();
    ctx.translate((isLeft ? -18 : 18) + (floating ? 0 : yw * 3), 12);
    const angle = isLeft
      ? floating
        ? 0.58 + Math.sin(time * 2.4) * 0.16
        : running
        ? -Math.sin(time * 12) * 0.5
        : 0.25
      : waving
      ? -2.2 + Math.sin(time * 10) * 0.35
      : floating
      ? -0.58 - Math.sin(time * 2.4) * 0.16
      : running
      ? Math.sin(time * 12) * 0.5
      : -0.25;
    ctx.rotate(angle);
    ctx.fillStyle = '#ffa688';
    ctx.beginPath();
    ctx.roundRect(isLeft ? -6 : -3, -2, 9, 14, 4.5);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  };

  drawArm(yw >= 0);

  // Chubby 2.5D torso with cream belly
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.roundRect(-18, 6, 36, 24, 12);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#f2f9ff';
  ctx.beginPath();
  ctx.ellipse(0, 18, 10, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#7bf8ff';
  ctx.beginPath();
  ctx.arc(0, 18, 3, 0, Math.PI * 2);
  ctx.fill();

  drawArm(yw < 0);

  // Expressive frosted-jelly luminous cat ears (Sample C outline + Sample D cyan jelly tips!)
  const earTwitch = Math.sin(time * 5.2) * 1.4;
  const drawFrostedEar = (sideSign) => {
    ctx.save();
    const earGrad = ctx.createLinearGradient(0, -52, 0, -22);
    earGrad.addColorStop(0, '#8ef9ff');
    earGrad.addColorStop(0.45, '#b9efff');
    earGrad.addColorStop(0.72, '#ffc3a6');
    earGrad.addColorStop(1, '#f59c80');
    ctx.fillStyle = earGrad;
    if (!lowPerf) {
      ctx.shadowColor = '#9ef4ff';
      ctx.shadowBlur = 10;
    }
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(sideSign * 25 + earShift, -20);
    ctx.quadraticCurveTo(
      sideSign * 30 + earShift,
      -52 + sideSign * earTwitch,
      sideSign * 5 + earShift,
      -33
    );
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;

    ctx.fillStyle = 'rgba(130, 248, 255, 0.72)';
    ctx.beginPath();
    ctx.moveTo(sideSign * 20 + earShift, -26);
    ctx.quadraticCurveTo(
      sideSign * 23 + earShift,
      -42 + sideSign * earTwitch * 0.8,
      sideSign * 10 + earShift,
      -32
    );
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };
  drawFrostedEar(-1);
  drawFrostedEar(1);

  // Both side headphones cleanly tucked BEHIND the head rim (never blocking the visor!)
  const drawEarphone = (isLeft) => {
    const sideSign = isLeft ? -1 : 1;
    const ex = sideSign * 27.5;
    ctx.fillStyle = '#243058';
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(ex, -12, 5.5, 9.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#74f6ff';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(ex, -12, 2.8, 5.2, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 3;
  };
  drawEarphone(true);
  drawEarphone(false);

  // Plump round 2.5D head
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.roundRect(-27, -34, 54, 44, 20);
  ctx.fill();
  ctx.stroke();

  // Soft glossy highlight
  ctx.fillStyle = 'rgba(255, 252, 255, 0.45)';
  ctx.beginPath();
  ctx.ellipse(-8 + faceShift * 0.35, -28, 13, 4.2, -0.15, 0, Math.PI * 2);
  ctx.fill();

  // Face visor
  const visorW = 38 - Math.abs(yw) * 4;
  ctx.fillStyle = '#152042';
  ctx.beginPath();
  ctx.roundRect(-visorW / 2 + faceShift, -24, visorW, 24, 10);
  ctx.fill();
  ctx.strokeStyle = '#2b3966';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Glowing cyan eyes
  const blinkCycle = time % 4.2;
  const isBlinking = blinkCycle > 4.02;
  const eyeSpread = 8 - Math.abs(yw) * 1.2;
  ctx.save();
  ctx.fillStyle = '#7bf9ff';
  if (!lowPerf) {
    ctx.shadowColor = '#7bf9ff';
    ctx.shadowBlur = 12;
  }
  if (isBlinking) {
    ctx.fillRect(faceShift - eyeSpread - 3.5, -12, 7, 2.5);
    ctx.fillRect(faceShift + eyeSpread - 3.5, -12, 7, 2.5);
  } else {
    ctx.beginPath();
    ctx.roundRect(faceShift - eyeSpread - 3.2, -17, 6.4, 11, 3.2);
    ctx.roundRect(faceShift + eyeSpread - 3.2, -17, 6.4, 11, 3.2);
    ctx.fill();
  }
  ctx.restore();

  // Cute rosy cheeks
  ctx.fillStyle = 'rgba(255, 120, 148, 0.5)';
  ctx.beginPath();
  ctx.ellipse(faceShift - visorW * 0.42, -2, 3.5, 2, 0, 0, Math.PI * 2);
  ctx.ellipse(faceShift + visorW * 0.42, -2, 3.5, 2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Happy spark lines near head
  if (showSparks) {
    const pulse = 0.65 + 0.35 * Math.sin(time * 5);
    ctx.save();
    ctx.strokeStyle = `rgba(255, 210, 125, ${pulse})`;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(28, -36);
    ctx.lineTo(36, -44);
    ctx.moveTo(33, -27);
    ctx.lineTo(43, -30);
    ctx.moveTo(20, -41);
    ctx.lineTo(24, -50);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

/**
 * Draw the cat-eared RoboRAVE Jeep-Rider Robot from TRUE RIGHT-REAR SHOULDER (右後肩視角!)
 * Combines:
 * - Sample C crisp cel-shaded outlines
 * - Sample D luminous frosted-jelly cat ear tips & icy-blue rim glow
 * - Sample A's adorable straddling-jeep riding pose with chubby right leg visibly straddling the jeep!
 * Oriented facing FORWARD-RIGHT (↗) so the camera genuinely looks past its RIGHT shoulder,
 * RIGHT glowing headphone, RIGHT straddling leg, chunky 4 wheels with cyan hubs, red taillights, and white exhaust puffs!
 */
export function drawCuteRobotBack(ctx, x, y, scale = 1, time = 0, hop = 0) {
  ctx.save();
  ctx.translate(x, y - hop * 8);
  ctx.scale(scale, scale);

  const bob = Math.sin(time * 9) * 1.6;
  ctx.translate(0, bob);

  const strokeColor = '#3a223d';
  const headGrad = ctx.createRadialGradient(-8, -28, 6, 4, -14, 44);
  headGrad.addColorStop(0, '#ffe0c7');
  headGrad.addColorStop(0.52, '#f7a285');
  headGrad.addColorStop(1, '#c96f68');

  // Soft contact shadow directly under the 4-wheel mini-jeep
  ctx.fillStyle = 'rgba(38, 20, 12, 0.34)';
  ctx.beginPath();
  ctx.ellipse(2, 42 + hop * 8, 44, 11, -0.06, 0, Math.PI * 2);
  ctx.fill();

  // Cartoon white exhaust puffs trailing toward bottom-left (behind the jeep!)
  for (let i = 0; i < 4; i++) {
    const p = (time * 3.0 + i * 0.25) % 1;
    const px = -24 - p * 34 + Math.sin(p * 6 + i) * 3;
    const py = 36 + p * 16;
    const pr = (1 - p) * 8 + 2.2;
    ctx.fillStyle = `rgba(240, 250, 255, ${(1 - p) * 0.88})`;
    ctx.strokeStyle = `rgba(58, 34, 61, ${(1 - p) * 0.35})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Helper to draw a chunky 3/4 jeep wheel with animated spinning cyan hub!
  const drawJeepWheel = (wx, wy, rw, rh) => {
    ctx.save();
    ctx.translate(wx, wy);
    // Dark rubber tire
    ctx.fillStyle = '#252d4a';
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 0, rw, rh, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Glowing cyan wheel hub
    ctx.fillStyle = '#74f6ff';
    ctx.shadowColor = '#74f6ff';
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.ellipse(rw * 0.14, 0, rw * 0.46, rh * 0.52, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Rotating hub spoke dot so wheel spin is visibly lively
    const spAng = time * 11;
    ctx.fillStyle = '#1b2847';
    ctx.beginPath();
    ctx.arc(
      rw * 0.14 + Math.cos(spAng) * rw * 0.2,
      Math.sin(spAng) * rh * 0.24,
      2.2,
      0,
      Math.PI * 2
    );
    ctx.fill();
    ctx.restore();
  };

  // Far-side wheels (behind jeep chassis)
  drawJeepWheel(24, 24, 11, 14);  // front-left
  drawJeepWheel(-22, 26, 11, 14); // rear-left

  // Mini-Jeep body (angled 3/4 facing forward-right ↗ so RIGHT side faces camera!)
  ctx.fillStyle = '#475785';
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-30, 14);
  ctx.lineTo(24, 6);
  ctx.quadraticCurveTo(36, 7, 36, 18);
  ctx.lineTo(32, 30);
  ctx.lineTo(-26, 36);
  ctx.quadraticCurveTo(-34, 34, -33, 22);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Top metallic jeep hood / seat trim
  ctx.fillStyle = '#7c8db8';
  ctx.beginPath();
  ctx.moveTo(-26, 15);
  ctx.lineTo(22, 8);
  ctx.lineTo(25, 14);
  ctx.lineTo(-23, 21);
  ctx.closePath();
  ctx.fill();

  // Rear bumper glowing ruby-red taillights (on rear-left face of jeep)
  ctx.save();
  ctx.fillStyle = '#ff5c72';
  ctx.shadowColor = '#ff5c72';
  ctx.shadowBlur = 10;
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.roundRect(-30, 21, 9, 6, 2.5);
  ctx.roundRect(-18, 23, 9, 6, 2.5);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Near-side RIGHT wheels (clearly visible in right-rear foreground!)
  drawJeepWheel(28, 30, 12, 15);  // front-right wheel
  drawJeepWheel(-4, 35, 13, 16);  // rear-right wheel (hero wheel!)

  // Robot torso leaning eagerly forward-right (↗)
  ctx.fillStyle = headGrad;
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(-18, -2, 34, 24, 13);
  ctx.fill();
  ctx.stroke();

  // Cute round cat tail on the rear-left!
  ctx.fillStyle = '#ffbba0';
  ctx.beginPath();
  ctx.arc(-17, 16, 6.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Signature Sample A pose: RIGHT chubby leg visibly straddling the right side of the jeep!
  ctx.fillStyle = '#f79c80';
  ctx.beginPath();
  ctx.moveTo(-2, 12);
  ctx.quadraticCurveTo(10, 14, 11, 26);
  ctx.quadraticCurveTo(11, 33, 4, 33);
  ctx.quadraticCurveTo(-2, 32, -3, 24);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // RIGHT arm reaching forward-right onto the jeep handlebar!
  ctx.fillStyle = '#ffb092';
  ctx.beginPath();
  ctx.moveTo(6, 4);
  ctx.quadraticCurveTo(22, 4, 25, 10);
  ctx.quadraticCurveTo(25, 15, 18, 15);
  ctx.lineTo(4, 12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Neck collar
  ctx.fillStyle = '#384166';
  ctx.beginPath();
  ctx.roundRect(-16, -6, 32, 7, 3.5);
  ctx.fill();
  ctx.stroke();

  // Frosted-jelly glowing cat ears (back-right 3/4 view!)
  const earTwitch = Math.sin(time * 6) * 1.4;
  const drawBackEar = (ex1, ey1, qx, qy, ex2, ey2) => {
    ctx.save();
    const eg = ctx.createLinearGradient(0, -56, 0, -24);
    eg.addColorStop(0, '#e3f8ff');
    eg.addColorStop(0.42, '#bdeaff');
    eg.addColorStop(0.7, '#ffc2a3');
    eg.addColorStop(1, '#f2977b');
    ctx.fillStyle = eg;
    ctx.shadowColor = '#bfefff';
    ctx.shadowBlur = 10;
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(ex1, ey1);
    ctx.quadraticCurveTo(qx, qy, ex2, ey2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  };
  // Far-left ear & near-right ear
  drawBackEar(-22, -26, -26, -54 - earTwitch, -6, -37);
  drawBackEar(24, -26, 28, -56 + earTwitch, 8, -37);

  // Plump 3D rounded head (back-right 3/4 angle!)
  ctx.fillStyle = headGrad;
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(-28, -40, 58, 44, 23);
  ctx.fill();
  ctx.stroke();

  // Subtle icy-blue rim highlight on right-back of head
  ctx.fillStyle = 'rgba(225, 246, 255, 0.38)';
  ctx.beginPath();
  ctx.ellipse(-6, -33, 14, 4.5, -0.1, 0, Math.PI * 2);
  ctx.fill();

  // Prominent RIGHT glowing cyan headphone facing the camera (true right-rear shoulder!)
  ctx.save();
  ctx.fillStyle = '#283254';
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(16, -16, 10, 14, -0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = '#6cf6ff';
  ctx.shadowColor = '#6cf6ff';
  ctx.shadowBlur = 12;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.ellipse(16, -16, 5.5, 8.8, -0.08, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}

/**
 * Draw a 3D beveled translucent water-crystal triangle connector (no flat 2D sticker look!)
 */
export function drawBeveledConnectorPoly(ctx, poly, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;

  // 3D underside beveled thickness
  ctx.fillStyle = 'rgba(26, 118, 152, 0.85)';
  ctx.beginPath();
  poly.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y + 6) : ctx.lineTo(p.x, p.y + 6)));
  ctx.closePath();
  ctx.fill();

  // Translucent frosted-aqua crystal top face
  const minY = Math.min(...poly.map((p) => p.y));
  const maxY = Math.max(...poly.map((p) => p.y));
  const grad = ctx.createLinearGradient(0, minY, 0, maxY);
  grad.addColorStop(0, 'rgba(205, 250, 255, 0.92)');
  grad.addColorStop(0.55, 'rgba(108, 232, 248, 0.86)');
  grad.addColorStop(1, 'rgba(56, 178, 214, 0.9)');

  ctx.fillStyle = grad;
  ctx.strokeStyle = '#256c85';
  ctx.lineWidth = 2.2;
  ctx.lineJoin = 'round';
  ctx.shadowColor = '#8cf4ff';
  ctx.shadowBlur = 10;
  ctx.beginPath();
  poly.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

/**
 * Draw a stylized wooden plank with 3D bevel, woodgrain, and 4 silver rivets
 */
export function drawWoodPlankPoly(ctx, poly, label = '', heading = 0, glowAlpha = 0) {
  ctx.save();

  // Soft drop shadow / 3D underside thickness
  ctx.fillStyle = '#73411e';
  ctx.beginPath();
  poly.forEach((p, idx) => {
    const px = p.x;
    const py = p.y + 5;
    if (idx === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.fill();

  // Top wood surface
  const minX = Math.min(...poly.map((p) => p.x));
  const minY = Math.min(...poly.map((p) => p.y));
  const maxX = Math.max(...poly.map((p) => p.x));
  const maxY = Math.max(...poly.map((p) => p.y));

  const woodGrad = ctx.createLinearGradient(minX, minY, maxX, maxY);
  woodGrad.addColorStop(0, '#ffd394');
  woodGrad.addColorStop(0.5, '#f2aa63');
  woodGrad.addColorStop(1, '#d68440');

  if (glowAlpha > 0) {
    ctx.shadowColor = '#7cf7ff';
    ctx.shadowBlur = 18 * glowAlpha;
  }

  ctx.fillStyle = woodGrad;
  ctx.strokeStyle = '#5c3317';
  ctx.lineWidth = 2.4;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  poly.forEach((p, idx) => {
    if (idx === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  });
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;

  // 4 silver rivets inset near corners
  const cx = (poly[0].x + poly[1].x + poly[2].x + poly[3].x) / 4;
  const cy = (poly[0].y + poly[1].y + poly[2].y + poly[3].y) / 4;
  for (const p of poly) {
    const rx = p.x + (cx - p.x) * 0.18;
    const ry = p.y + (cy - p.y) * 0.18;
    ctx.fillStyle = '#dce6f2';
    ctx.strokeStyle = '#5c4b59';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(rx, ry, 2.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Plank number badge
  if (label) {
    ctx.save();
    ctx.translate(cx, cy);
    let ang = heading;
    while (ang > Math.PI / 2) ang -= Math.PI;
    while (ang < -Math.PI / 2) ang += Math.PI;
    ctx.rotate(ang);
    ctx.fillStyle = '#47240b';
    ctx.font = '800 13px "Fredoka", "Noto Sans TC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 0, 0);
    ctx.restore();
  }

  ctx.restore();
}
