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

export function drawGlowingPlanet(ctx, cx, cy, radius, time = 0) {
  ctx.save();

  // 1. Multi-layered luminous atmospheric aura (storybook turquoise-azure glow)
  const outerHalo = ctx.createRadialGradient(
    cx,
    cy - radius * 0.08,
    radius * 0.86,
    cx,
    cy,
    radius * 1.24
  );
  outerHalo.addColorStop(0, 'rgba(128, 240, 255, 0.52)');
  outerHalo.addColorStop(0.35, 'rgba(66, 186, 255, 0.26)');
  outerHalo.addColorStop(0.7, 'rgba(56, 114, 245, 0.09)');
  outerHalo.addColorStop(1, 'rgba(56, 114, 245, 0)');
  ctx.fillStyle = outerHalo;
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 1.24, 0, Math.PI * 2);
  ctx.fill();

  // Clip inside sphere
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.clip();

  // 2. Rich translucent water-planet base gradient (bright cyan crown -> deep sapphire bottom)
  const body = ctx.createRadialGradient(
    cx,
    cy - radius * 0.62,
    radius * 0.08,
    cx,
    cy + radius * 0.08,
    radius * 1.12
  );
  body.addColorStop(0, '#9cf7ff');
  body.addColorStop(0.22, '#53d6ff');
  body.addColorStop(0.52, '#2996e8');
  body.addColorStop(0.82, '#1b53b5');
  body.addColorStop(1, '#10296e');
  ctx.fillStyle = body;
  ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);

  // 3. Soft, feathered drifting ocean-current & cloud bands (no harsh hard edges!)
  const bandCount = 6;
  for (let i = 0; i < bandCount; i++) {
    const phase = (i / bandCount) * Math.PI * 2;
    const driftY = Math.sin(time * 0.35 + phase) * (radius * 0.018);
    const by = cy - radius * 0.78 + (i / (bandCount - 1)) * radius * 1.56 + driftY;
    const bandH = radius * (0.09 + (i % 2) * 0.04);

    const bandGrad = ctx.createLinearGradient(cx, by - bandH, cx, by + bandH);
    bandGrad.addColorStop(0, 'rgba(160, 242, 255, 0)');
    bandGrad.addColorStop(0.5, i % 2 === 0 ? 'rgba(145, 238, 255, 0.13)' : 'rgba(18, 62, 155, 0.14)');
    bandGrad.addColorStop(1, 'rgba(160, 242, 255, 0)');

    ctx.fillStyle = bandGrad;
    ctx.beginPath();
    ctx.ellipse(
      cx + Math.sin(time * 0.25 + i) * radius * 0.04,
      by,
      radius * 1.18,
      bandH,
      -0.03,
      0,
      Math.PI * 2
    );
    ctx.fill();
  }

  // 4. Glossy water-sphere top crescent specular sheen (subtle glass-water depth)
  const sheen = ctx.createRadialGradient(
    cx - radius * 0.12,
    cy - radius * 0.72,
    radius * 0.04,
    cx,
    cy - radius * 0.35,
    radius * 0.75
  );
  sheen.addColorStop(0, 'rgba(235, 253, 255, 0.42)');
  sheen.addColorStop(0.45, 'rgba(148, 242, 255, 0.14)');
  sheen.addColorStop(1, 'rgba(148, 242, 255, 0)');
  ctx.fillStyle = sheen;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fill();

  // 5. Deep bottom-edge ambient occlusion for true 3D roundness
  const shadow = ctx.createRadialGradient(
    cx,
    cy - radius * 0.18,
    radius * 0.68,
    cx,
    cy,
    radius * 1.02
  );
  shadow.addColorStop(0, 'rgba(8, 20, 68, 0)');
  shadow.addColorStop(0.84, 'rgba(10, 26, 82, 0.24)');
  shadow.addColorStop(1, 'rgba(155, 244, 255, 0.58)');
  ctx.fillStyle = shadow;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  // 6. Crisp glowing atmospheric rim line around top horizon
  ctx.save();
  const rimStroke = ctx.createLinearGradient(cx, cy - radius, cx, cy + radius);
  rimStroke.addColorStop(0, 'rgba(215, 252, 255, 0.92)');
  rimStroke.addColorStop(0.35, 'rgba(116, 232, 255, 0.48)');
  rimStroke.addColorStop(1, 'rgba(78, 138, 255, 0.16)');
  ctx.strokeStyle = rimStroke;
  ctx.lineWidth = Math.max(2, radius * 0.008);
  ctx.shadowColor = '#7cf3ff';
  ctx.shadowBlur = 14;
  ctx.beginPath();
  ctx.arc(cx, cy, radius - 0.5, 0, Math.PI * 2);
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
    showSparks = true,
    showShadow = true,
  } = options;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  const bob = running ? Math.abs(Math.sin(time * 12)) * -7 : Math.sin(time * 3.2) * 3.5;
  const tilt = running ? 0.08 : Math.sin(time * 1.8) * 0.03;

  // Ground shadow
  if (showShadow) {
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

  const strokeColor = '#3a223d';
  const bodyGrad = ctx.createLinearGradient(0, -36, 0, 34);
  bodyGrad.addColorStop(0, '#ffd0b0');
  bodyGrad.addColorStop(0.55, '#ffa688');
  bodyGrad.addColorStop(1, '#e67d6a');

  // Little legs
  const leftLegY = running ? Math.sin(time * 12) * 6 : 0;
  const rightLegY = running ? -Math.sin(time * 12) * 6 : 0;

  ctx.fillStyle = '#eb8470';
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = 3;

  // Left leg
  ctx.beginPath();
  ctx.roundRect(-14, 24 + leftLegY * 0.5, 10, 14, 5);
  ctx.fill();
  ctx.stroke();

  // Right leg
  ctx.beginPath();
  ctx.roundRect(4, 24 + rightLegY * 0.5, 10, 14, 5);
  ctx.fill();
  ctx.stroke();

  // Chubby torso
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.roundRect(-18, 6, 36, 24, 12);
  ctx.fill();
  ctx.stroke();

  // Left arm
  ctx.save();
  ctx.translate(-18, 12);
  ctx.rotate(running ? -Math.sin(time * 12) * 0.5 : 0.25);
  ctx.fillStyle = '#ffa688';
  ctx.beginPath();
  ctx.roundRect(-6, -2, 9, 14, 4.5);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Right arm (waves happily when celebrating!)
  ctx.save();
  ctx.translate(18, 12);
  const armAngle = waving
    ? -2.2 + Math.sin(time * 10) * 0.35
    : running
    ? Math.sin(time * 12) * 0.5
    : -0.25;
  ctx.rotate(armAngle);
  ctx.fillStyle = '#ffa688';
  ctx.beginPath();
  ctx.roundRect(-3, -2, 9, 14, 4.5);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Distinct cute pointed cat ears (clearly visible above head!)
  ctx.fillStyle = '#ffc0a3';
  // Left ear
  ctx.beginPath();
  ctx.moveTo(-24, -20);
  ctx.quadraticCurveTo(-28, -48, -6, -33);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Left inner ear blush
  ctx.fillStyle = '#f28b82';
  ctx.beginPath();
  ctx.moveTo(-20, -25);
  ctx.quadraticCurveTo(-22, -39, -11, -32);
  ctx.closePath();
  ctx.fill();

  // Right ear
  ctx.fillStyle = '#ffc0a3';
  ctx.beginPath();
  ctx.moveTo(24, -20);
  ctx.quadraticCurveTo(28, -48, 6, -33);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Right inner ear blush
  ctx.fillStyle = '#f28b82';
  ctx.beginPath();
  ctx.moveTo(20, -25);
  ctx.quadraticCurveTo(22, -39, 11, -32);
  ctx.closePath();
  ctx.fill();

  // Head
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.roundRect(-27, -34, 54, 44, 20);
  ctx.fill();
  ctx.stroke();

  // Soft glossy forehead highlight
  ctx.fillStyle = 'rgba(255, 248, 240, 0.35)';
  ctx.beginPath();
  ctx.ellipse(-8, -28, 12, 4, -0.15, 0, Math.PI * 2);
  ctx.fill();

  // Headphones (left & right with glowing cyan rings)
  const drawEarphone = (ex) => {
    ctx.fillStyle = '#2d3559';
    ctx.beginPath();
    ctx.ellipse(ex, -12, 6, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#62f5ff';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(ex, -12, 3.3, 6.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 3;
  };
  drawEarphone(-28);
  drawEarphone(28);

  // Face visor
  ctx.fillStyle = '#182140';
  ctx.beginPath();
  ctx.roundRect(-19, -24, 38, 24, 10);
  ctx.fill();
  ctx.strokeStyle = '#2b3966';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Glowing cyan eyes (with natural periodic blink)
  const blinkCycle = time % 4.2;
  const isBlinking = blinkCycle > 4.02;
  ctx.save();
  ctx.fillStyle = '#68f8ff';
  ctx.shadowColor = '#68f8ff';
  ctx.shadowBlur = 10;
  if (isBlinking) {
    ctx.fillRect(-11, -12, 7, 2.5);
    ctx.fillRect(4, -12, 7, 2.5);
  } else {
    ctx.beginPath();
    ctx.roundRect(-11, -17, 6.5, 11, 3.2);
    ctx.roundRect(4.5, -17, 6.5, 11, 3.2);
    ctx.fill();
  }
  ctx.restore();

  // Cute rosy cheeks
  ctx.fillStyle = 'rgba(255, 120, 140, 0.45)';
  ctx.beginPath();
  ctx.ellipse(-16, -2, 3.5, 2, 0, 0, Math.PI * 2);
  ctx.ellipse(16, -2, 3.5, 2, 0, 0, Math.PI * 2);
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
 * Draw the robot from behind (Third-person over-the-shoulder view for Mockup 2!)
 */
export function drawCuteRobotBack(ctx, x, y, scale = 1, time = 0, hop = 0) {
  ctx.save();
  ctx.translate(x, y - hop * 18);
  ctx.scale(scale, scale);

  const bob = Math.sin(time * 4.5) * 3;
  ctx.translate(0, bob);

  const strokeColor = '#3a223d';
  const headGrad = ctx.createRadialGradient(-8, -28, 6, 0, -14, 42);
  headGrad.addColorStop(0, '#ffd4b8');
  headGrad.addColorStop(0.55, '#f59f84');
  headGrad.addColorStop(1, '#c96f68');

  // Shadow on plank
  ctx.fillStyle = 'rgba(70, 32, 18, 0.32)';
  ctx.beginPath();
  ctx.ellipse(0, 48 + hop * 18, 28, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Legs
  ctx.fillStyle = '#e07f6c';
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.roundRect(-16, 26, 12, 18, 6);
  ctx.roundRect(4, 26, 12, 18, 6);
  ctx.fill();
  ctx.stroke();

  // Back torso
  ctx.fillStyle = headGrad;
  ctx.beginPath();
  ctx.roundRect(-20, 4, 40, 28, 14);
  ctx.fill();
  ctx.stroke();

  // Cute round little tail!
  ctx.fillStyle = '#ffbba0';
  ctx.beginPath();
  ctx.arc(0, 24, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Neck collar
  ctx.fillStyle = '#384166';
  ctx.beginPath();
  ctx.roundRect(-18, 0, 36, 7, 3.5);
  ctx.fill();
  ctx.stroke();

  // Cat ears
  ctx.fillStyle = '#ffb599';
  ctx.beginPath();
  ctx.moveTo(-25, -24);
  ctx.quadraticCurveTo(-28, -50, -9, -35);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(25, -24);
  ctx.quadraticCurveTo(28, -50, 9, -35);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Large rounded head (back)
  ctx.fillStyle = headGrad;
  ctx.beginPath();
  ctx.roundRect(-31, -38, 62, 46, 24);
  ctx.fill();
  ctx.stroke();

  // Glowing headphones on sides
  const drawBackPhone = (px) => {
    ctx.fillStyle = '#283254';
    ctx.beginPath();
    ctx.ellipse(px, -14, 8, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.save();
    ctx.strokeStyle = '#62f6ff';
    ctx.shadowColor = '#62f6ff';
    ctx.shadowBlur = 10;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(px, -14, 4.5, 9, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  };
  drawBackPhone(-32);
  drawBackPhone(32);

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
