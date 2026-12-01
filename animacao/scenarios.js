// FEFO — Motor de 5 Cenários Pastéis em 3 Camadas de Profundidade (60 FPS Canvas 2D)
(function (global) {
  'use strict';

  const SCENARIOS = [
    { id: 'parque',     icon: '🌳', name: 'Parque' },
    { id: 'pracinha',   icon: '🛝', name: 'Pracinha' },
    { id: 'sala_aula',  icon: '🏫', name: 'Sala de Aula' },
    { id: 'quarto',     icon: '🛏️', name: 'Quarto' },
    { id: 'via_carros', icon: '🚗', name: 'Via e Carros' }
  ];

  function wrapVal(val, period) {
    return ((val % period) + period) % period;
  }

  function drawCloud(ctx, x, y, s, opacity) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.fillStyle = `rgba(255, 255, 255, ${opacity ?? 0.88})`;
    ctx.beginPath();
    ctx.ellipse(0, 14, 72, 24, 0, 0, Math.PI * 2);
    ctx.arc(-36, 4, 28, 0, Math.PI * 2);
    ctx.arc(0, -10, 36, 0, Math.PI * 2);
    ctx.arc(40, 4, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawTree(ctx, x, baseY, trunkH, crownR, swayDeg, fill, hi, stroke) {
    const tw = crownR * 0.24;
    const ty = baseY - trunkH;
    const cy = ty - crownR * 0.42;
    ctx.save();
    ctx.fillStyle = '#d8b49a';
    ctx.strokeStyle = '#ad856c';
    ctx.lineWidth = Math.max(2, crownR * 0.045);
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x - tw, baseY);
    ctx.lineTo(x - tw * 0.72, ty);
    ctx.lineTo(x + tw * 0.72, ty);
    ctx.lineTo(x + tw, baseY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Gentle breeze sway on tree crown
    ctx.translate(x, ty);
    ctx.rotate((swayDeg * Math.PI) / 180);
    ctx.translate(-x, -ty);

    ctx.fillStyle = fill;
    ctx.strokeStyle = stroke;
    const drawPuff = (px, py, pr) => {
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    };
    drawPuff(x - crownR * 0.52, cy + crownR * 0.18, crownR * 0.62);
    drawPuff(x + crownR * 0.52, cy + crownR * 0.18, crownR * 0.60);
    drawPuff(x, cy - crownR * 0.12, crownR * 0.76);

    ctx.fillStyle = hi;
    ctx.globalAlpha = 0.65;
    ctx.beginPath();
    ctx.ellipse(x - crownR * 0.18, cy - crownR * 0.42, crownR * 0.42, crownR * 0.24, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawBush(ctx, x, baseY, r, fill, stroke) {
    ctx.save();
    ctx.fillStyle = fill;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = Math.max(2, r * 0.045);
    const drawBlob = (bx, by, br) => {
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    };
    drawBlob(x - r * 0.68, baseY - r * 0.34, r * 0.56);
    drawBlob(x + r * 0.68, baseY - r * 0.34, r * 0.54);
    drawBlob(x, baseY - r * 0.52, r * 0.72);
    ctx.fillRect(x - r * 1.24, baseY - r * 0.35, r * 2.48, r * 0.55);
    ctx.restore();
  }

  function drawFlower(ctx, x, y, r, petalColor, stemH, swayDeg) {
    ctx.save();
    ctx.translate(x, y + stemH);
    ctx.rotate((swayDeg * Math.PI) / 180);
    ctx.translate(-x, -(y + stemH));

    ctx.strokeStyle = '#7eb893';
    ctx.lineWidth = Math.max(2, r * 0.24);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x - r * 0.25, y + stemH * 0.5, x, y + stemH);
    ctx.stroke();

    ctx.fillStyle = petalColor;
    for (let i = 0; i < 5; i++) {
      const a = i * ((Math.PI * 2) / 5) - Math.PI / 2;
      ctx.beginPath();
      ctx.arc(x + r * 0.82 * Math.cos(a), y + r * 0.82 * Math.sin(a), r * 0.54, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#fde68a';
    ctx.beginPath();
    ctx.arc(x, y, r * 0.44, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawButterfly(ctx, x, y, s, col, strokeCol, flap) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    const wingW = 16 * (0.45 + 0.55 * Math.abs(Math.cos(flap)));
    ctx.fillStyle = col;
    ctx.strokeStyle = strokeCol;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(-wingW * 0.7, -4, wingW, 11, -0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(wingW * 0.7, -4, wingW, 11, 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#7c5b91';
    ctx.beginPath();
    ctx.ellipse(0, 0, 4, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawCar(ctx, x, y, s, bodyCol, roofCol, strokeCol, flip, wheelAngle) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(flip ? -s : s, s);
    ctx.lineWidth = 4.5;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = strokeCol;

    // Ground shadow
    ctx.fillStyle = 'rgba(100, 116, 139, 0.28)';
    ctx.beginPath();
    ctx.ellipse(0, 46, 108, 12, 0, 0, Math.PI * 2);
    ctx.fill();

    // Roof
    ctx.fillStyle = roofCol;
    ctx.beginPath();
    ctx.moveTo(-66, -6);
    ctx.bezierCurveTo(-52, -56, -24, -62, 16, -62);
    ctx.bezierCurveTo(50, -62, 70, -42, 80, -6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Windows
    ctx.fillStyle = '#e0f2fe';
    ctx.beginPath();
    ctx.moveTo(-50, -8);
    ctx.bezierCurveTo(-40, -40, -18, -46, 0, -46);
    ctx.lineTo(0, -8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(12, -46);
    ctx.bezierCurveTo(36, -46, 54, -32, 62, -8);
    ctx.lineTo(12, -8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Body
    ctx.fillStyle = bodyCol;
    ctx.beginPath();
    ctx.roundRect(-110, -10, 220, 48, 22);
    ctx.fill();
    ctx.stroke();

    // Lights
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(94, 10, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fda4af';
    ctx.beginPath();
    ctx.arc(-96, 10, 7, 0, Math.PI * 2);
    ctx.fill();

    // Rotating wheels
    [-56, 56].forEach(wx => {
      ctx.save();
      ctx.translate(wx, 36);
      ctx.rotate(wheelAngle);
      ctx.fillStyle = '#64748b';
      ctx.beginPath();
      ctx.arc(0, 0, 21, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f1f5f9';
      ctx.beginPath();
      ctx.arc(0, 0, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(-2, -16, 4, 7);
      ctx.fillRect(-2, 9, 4, 7);
      ctx.restore();
    });

    ctx.restore();
  }

  function drawSkyGradient(ctx, w, h, top, mid, bot) {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, top);
    grad.addColorStop(0.65, mid);
    grad.addColorStop(1, bot);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  }

  // ==================== DRAW BEHIND FEFO (LAYER 1 + LAYER 2) ====================
  function drawBehindFefo(ctx, geom, id, st) {
    const { w, h, side } = geom;
    const groundY = geom.oy + 0.77 * side;
    const t = st.scaledTime || 0;
    const walk = st.walkScroll || 0;
    const amp = st.calmMotion ? 0.35 : 1.0;
    const u = side * 0.001; // 1 unit ≈ 1.08px at 1080p

    if (id === 'parque') {
      // L1: Sky + Sun + Drifting Clouds + Distant Hills (0.18x parallax)
      drawSkyGradient(ctx, w, h, '#c9ebff', '#e8f8ff', '#f7fde8');
      ctx.save();
      ctx.fillStyle = 'rgba(255, 245, 184, 0.85)';
      ctx.beginPath();
      ctx.arc(w * 0.84, h * 0.16, 70 * u, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fde68a';
      ctx.beginPath();
      ctx.arc(w * 0.84, h * 0.16, 48 * u, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      const cloudSpan = w + 360 * u;
      [0.16, 0.52, 0.86].forEach((frac, i) => {
        const cx = wrapVal(frac * cloudSpan + t * (14 + i * 4) * u + walk * 28 * u, cloudSpan) - 180 * u;
        drawCloud(ctx, cx, h * (0.13 + i * 0.05), (0.8 + (i % 2) * 0.25) * u, 0.88);
      });

      const hillShift1 = wrapVal(walk * 36 * u, w);
      ctx.fillStyle = '#d9f2e1';
      for (let rep = -1; rep <= 1; rep++) {
        const bx = rep * w + hillShift1;
        ctx.beginPath();
        ctx.moveTo(bx, groundY - 80 * u);
        ctx.quadraticCurveTo(bx + w * 0.25, groundY - 190 * u, bx + w * 0.5, groundY - 110 * u);
        ctx.quadraticCurveTo(bx + w * 0.75, groundY - 40 * u, bx + w, groundY - 80 * u);
        ctx.lineTo(bx + w, h);
        ctx.lineTo(bx, h);
        ctx.closePath();
        ctx.fill();
      }

      // L2: Midground Hills + Swaying Trees + Winding Path (0.65x parallax)
      const midSpan = Math.max(w * 1.4, 1300 * u);
      const treeSpecs = [
        { pos: 0.10, th: 130, cr: 102, col: '#b7e4c7', hi: '#d8f3dc', st: '#7fb896' },
        { pos: 0.28, th: 105, cr: 84,  col: '#c6e9d1', hi: '#e2f6e9', st: '#87bd9c' },
        { pos: 0.72, th: 120, cr: 96,  col: '#b7e4c7', hi: '#d8f3dc', st: '#7fb896' },
        { pos: 0.90, th: 142, cr: 112, col: '#aee0c0', hi: '#d3f0dd', st: '#75af8d' }
      ];
      ctx.fillStyle = '#c5ebd2';
      ctx.fillRect(0, groundY - 55 * u, w, h - (groundY - 55 * u));

      treeSpecs.forEach((tr, idx) => {
        const tx = wrapVal(tr.pos * midSpan + walk * 115 * u, midSpan) - midSpan * 0.14;
        const sway = Math.sin(t * 1.6 + idx * 1.4) * 2.5 * amp;
        drawTree(ctx, tx, groundY - 35 * u, tr.th * u, tr.cr * u, sway, tr.col, tr.hi, tr.st);
      });

      // Meadow + winding warm cream path under FEFO
      ctx.fillStyle = '#d5f0dc';
      ctx.fillRect(0, groundY - 36 * u, w, h - (groundY - 36 * u));
      ctx.fillStyle = '#fef3d8';
      ctx.strokeStyle = '#e4cfa6';
      ctx.lineWidth = 3.5 * u;
      ctx.beginPath();
      ctx.moveTo(0, groundY + 45 * u);
      ctx.bezierCurveTo(w * 0.3, groundY - 22 * u, w * 0.7, groundY - 18 * u, w, groundY + 50 * u);
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

    } else if (id === 'pracinha') {
      // L1: Sky + Clouds + Drifting Pastel Balloon
      drawSkyGradient(ctx, w, h, '#d2ecff', '#eef8ff', '#fff9eb');
      const cloudSpan = w + 340 * u;
      [0.14, 0.56, 0.85].forEach((f, i) => {
        const cx = wrapVal(f * cloudSpan + t * (12 + i * 3) * u + walk * 26 * u, cloudSpan) - 170 * u;
        drawCloud(ctx, cx, h * (0.14 + i * 0.04), (0.85 + (i % 2) * 0.2) * u, 0.9);
      });

      // Floating hot air balloon
      const bx = wrapVal(w * 0.78 - t * 9 * u + walk * 20 * u, w + 180 * u) - 90 * u;
      const by = h * 0.24 + Math.sin(t * 1.4) * 12 * u * amp;
      ctx.save();
      ctx.translate(bx, by);
      ctx.scale(u * 0.85, u * 0.85);
      ctx.fillStyle = '#fbcfe8';
      ctx.strokeStyle = '#c98aa9';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, 44, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#b99c84';
      ctx.beginPath();
      ctx.moveTo(-12, 43); ctx.lineTo(-8, 66);
      ctx.moveTo(12, 43); ctx.lineTo(8, 66);
      ctx.stroke();
      ctx.fillStyle = '#fde68a';
      ctx.fillRect(-14, 66, 28, 18);
      ctx.strokeRect(-14, 66, 28, 18);
      ctx.restore();

      // L2: White picket fence + Playground toys + Sandbox floor (0.65x parallax)
      const pSpan = Math.max(w * 1.35, 1300 * u);
      const pShift = wrapVal(walk * 115 * u, pSpan);

      ctx.fillStyle = '#dcf2e4';
      ctx.fillRect(0, groundY - 85 * u, w, h - (groundY - 85 * u));

      // Fence rails
      ctx.fillStyle = '#fffdf7';
      ctx.strokeStyle = '#d8cfc0';
      ctx.lineWidth = 2.5 * u;
      ctx.fillRect(0, groundY - 95 * u, w, 12 * u);
      ctx.fillRect(0, groundY - 60 * u, w, 12 * u);
      const picketStep = 56 * u;
      const picketOff = wrapVal(walk * 115 * u, picketStep);
      for (let px = -picketStep + picketOff; px < w + picketStep; px += picketStep) {
        ctx.beginPath();
        ctx.roundRect(px, groundY - 122 * u, 20 * u, 92 * u, 8 * u);
        ctx.fill();
        ctx.stroke();
      }

      // Grass + warm sand circle
      ctx.fillStyle = '#d3efd9';
      ctx.fillRect(0, groundY - 40 * u, w, h - (groundY - 40 * u));
      ctx.fillStyle = '#fcedcf';
      ctx.strokeStyle = '#e4cfa6';
      ctx.lineWidth = 4 * u;
      ctx.beginPath();
      ctx.ellipse(w * 0.5, groundY + 70 * u, w * 0.56, 130 * u, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Animated Swing Set
      const swX = wrapVal(pSpan * 0.14 + pShift, pSpan) - 120 * u;
      const swY = groundY - 260 * u;
      ctx.save();
      ctx.translate(swX, swY);
      ctx.scale(u * 0.85, u * 0.85);
      ctx.strokeStyle = '#a5b4fc';
      ctx.lineWidth = 12;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-95, 255); ctx.lineTo(-28, 0);
      ctx.moveTo(35, 255); ctx.lineTo(-28, 0);
      ctx.moveTo(105, 255); ctx.lineTo(175, 0);
      ctx.moveTo(235, 255); ctx.lineTo(175, 0);
      ctx.stroke();
      ctx.strokeStyle = '#818cf8';
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.moveTo(-36, 0); ctx.lineTo(185, 0);
      ctx.stroke();

      // Swinging seat pendulum
      ctx.save();
      ctx.translate(74, 0);
      ctx.rotate(Math.sin(t * 2.1) * 0.18 * amp);
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(-26, 4); ctx.lineTo(-26, 175);
      ctx.moveTo(26, 4); ctx.lineTo(26, 175);
      ctx.stroke();
      ctx.fillStyle = '#fbcfe8';
      ctx.strokeStyle = '#c788a8';
      ctx.beginPath();
      ctx.roundRect(-38, 172, 76, 16, 8);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      ctx.restore();

      // Pastel Slide
      const slX = wrapVal(pSpan * 0.84 + pShift, pSpan) - 110 * u;
      ctx.save();
      ctx.translate(slX, groundY - 250 * u);
      ctx.scale(u * 0.85, u * 0.85);
      ctx.strokeStyle = '#93c5fd';
      ctx.lineWidth = 12;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(110, 245); ctx.lineTo(148, 25);
      ctx.moveTo(158, 245); ctx.lineTo(196, 25);
      ctx.stroke();
      ctx.fillStyle = '#fbcfe8';
      ctx.strokeStyle = '#c788a8';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(140, 38);
      ctx.bezierCurveTo(90, 44, 65, 185, -38, 242);
      ctx.lineTo(-20, 256);
      ctx.bezierCurveTo(90, 198, 114, 64, 156, 56);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

    } else if (id === 'sala_aula') {
      const swayX = Math.sin(walk * 0.85) * 28 * u;
      // L1: Warm Cream Wall + Window with moving clouds
      ctx.fillStyle = '#fdf6e9';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#f7ead6';
      ctx.fillRect(0, groundY - 190 * u, w, 190 * u);

      const wx = w * 0.08 + swayX * 0.35;
      const wy = h * 0.16;
      const ww = Math.min(250 * u, w * 0.24);
      const wh = ww * 0.94;
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(wx, wy, ww, wh, 18 * u);
      ctx.clip();
      ctx.fillStyle = '#d4efff';
      ctx.fillRect(wx, wy, ww, wh);
      const cOff = wrapVal(t * 18 * u, ww + 120 * u) - 60 * u;
      drawCloud(ctx, wx + cOff, wy + wh * 0.35, 0.52 * u, 0.9);
      drawCloud(ctx, wx + wrapVal(cOff + ww * 0.55, ww + 120 * u) - 60 * u, wy + wh * 0.68, 0.38 * u, 0.8);
      ctx.restore();
      ctx.strokeStyle = '#d8b49a';
      ctx.lineWidth = 10 * u;
      ctx.beginPath();
      ctx.roundRect(wx, wy, ww, wh, 18 * u);
      ctx.stroke();
      ctx.lineWidth = 6 * u;
      ctx.beginPath();
      ctx.moveTo(wx + ww / 2, wy); ctx.lineTo(wx + ww / 2, wy + wh);
      ctx.moveTo(wx, wy + wh / 2); ctx.lineTo(wx + ww, wy + wh / 2);
      ctx.stroke();

      // L2: Chalkboard + Clock + Swaying Pennants + Wood Floor
      const bw = Math.min(680 * u, w * 0.64);
      const bh = bw * 0.5;
      const bx = (w - bw) / 2 + swayX * 0.7;
      const by = h * 0.14;
      ctx.fillStyle = '#9fd3b8';
      ctx.strokeStyle = '#d4a373';
      ctx.lineWidth = 14 * u;
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, bh, 20 * u);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = 'rgba(254, 249, 195, 0.88)';
      ctx.font = `bold ${Math.round(36 * u)}px Nunito, sans-serif`;
      ctx.fillText('A B C', bx + 36 * u, by + 64 * u);
      ctx.fillStyle = 'rgba(251, 207, 232, 0.9)';
      ctx.fillText('1 2 3', bx + bw - 135 * u, by + 64 * u);

      // Gentle swaying bunting pennants
      const pCols = ['#fbcfe8', '#bae6fd', '#fde68a', '#a7f3d0', '#ddd6fe'];
      const bCount = 9;
      for (let i = 0; i < bCount; i++) {
        const px = w * 0.08 + (w * 0.84 * i) / (bCount - 1) + swayX * 0.5;
        const py = 28 * u + Math.sin((i / (bCount - 1)) * Math.PI) * 18 * u;
        const bSway = Math.sin(t * 2.2 + i * 0.6) * 4 * amp;
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate((bSway * Math.PI) / 180);
        ctx.fillStyle = pCols[i % pCols.length];
        ctx.strokeStyle = '#c2b4a3';
        ctx.lineWidth = 2 * u;
        ctx.beginPath();
        ctx.moveTo(-22 * u, 0);
        ctx.lineTo(22 * u, 0);
        ctx.lineTo(0, 42 * u);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Animated Wall Clock
      const clx = w * 0.88 + swayX * 0.65;
      const cly = h * 0.24;
      const clr = 48 * u;
      ctx.save();
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#b5a3d1';
      ctx.lineWidth = 8 * u;
      ctx.beginPath();
      ctx.arc(clx, cly, clr, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 4.5 * u;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(clx, cly);
      ctx.lineTo(clx + Math.cos(t * 0.25 - 1.5) * clr * 0.55, cly + Math.sin(t * 0.25 - 1.5) * clr * 0.55);
      ctx.stroke();
      ctx.strokeStyle = '#f472b6';
      ctx.lineWidth = 3.5 * u;
      ctx.beginPath();
      ctx.moveTo(clx, cly);
      ctx.lineTo(clx + Math.cos(t * 1.4) * clr * 0.72, cly + Math.sin(t * 1.4) * clr * 0.72);
      ctx.stroke();
      ctx.restore();

      // Light-wood floor
      ctx.fillStyle = '#f3dfc1';
      ctx.strokeStyle = '#d9be98';
      ctx.lineWidth = 3.5 * u;
      ctx.fillRect(0, groundY - 30 * u, w, h - (groundY - 30 * u));
      ctx.beginPath();
      ctx.moveTo(0, groundY - 30 * u); ctx.lineTo(w, groundY - 30 * u);
      ctx.stroke();

    } else if (id === 'quarto') {
      const swayX = Math.sin(walk * 0.85) * 26 * u;
      // L1: Soft Lavender Nursery Wall + Twinkling Stars + Window
      ctx.fillStyle = '#f3ecff';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#ebe0ff';
      ctx.fillRect(0, groundY - 180 * u, w, 180 * u);

      // Gentle twinkling pastel stars
      [[0.14, 0.16], [0.30, 0.11], [0.72, 0.14], [0.89, 0.19]].forEach(([fx, fy], i) => {
        const pulse = 0.55 + 0.45 * Math.sin(t * 2.2 + i * 1.5);
        ctx.fillStyle = i % 2 === 0 ? `rgba(253, 230, 138, ${pulse})` : `rgba(251, 207, 232, ${pulse})`;
        ctx.beginPath();
        ctx.arc(w * fx + swayX * 0.25, h * fy, 7 * u, 0, Math.PI * 2);
        ctx.fill();
      });

      // Window right
      const wx = w * 0.74 + swayX * 0.35;
      const wy = h * 0.16;
      const ww = Math.min(240 * u, w * 0.22);
      const wh = ww * 0.94;
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(wx, wy, ww, wh, 20 * u);
      ctx.clip();
      ctx.fillStyle = '#d9f0ff';
      ctx.fillRect(wx, wy, ww, wh);
      const cOff = wrapVal(t * 15 * u, ww + 110 * u) - 55 * u;
      drawCloud(ctx, wx + cOff, wy + wh * 0.38, 0.5 * u, 0.9);
      ctx.restore();
      ctx.strokeStyle = '#d8c7f0';
      ctx.lineWidth = 10 * u;
      ctx.beginPath();
      ctx.roundRect(wx, wy, ww, wh, 20 * u);
      ctx.stroke();

      // L2: Pastel Rainbow + Swaying Mobile + Plush Rug + Floor
      const rcx = w * 0.5 + swayX * 0.6;
      const rcy = h * 0.28;
      ['#fbcfe8', '#fde68a', '#a7f3d0', '#bae6fd'].forEach((col, i) => {
        ctx.strokeStyle = col;
        ctx.lineWidth = 18 * u;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(rcx, rcy, (125 - i * 20) * u, Math.PI, 0);
        ctx.stroke();
      });

      // Hanging nursery mobile (top-left)
      const mx = w * 0.22 + swayX * 0.65;
      ctx.save();
      ctx.translate(mx, 0);
      ctx.rotate(Math.sin(t * 1.5) * 0.06 * amp);
      ctx.strokeStyle = '#cbbba8';
      ctx.lineWidth = 4 * u;
      ctx.beginPath();
      ctx.moveTo(0, 0); ctx.lineTo(0, 88 * u);
      ctx.moveTo(-55 * u, 88 * u); ctx.lineTo(55 * u, 88 * u);
      ctx.moveTo(-45 * u, 88 * u); ctx.lineTo(-45 * u, 145 * u);
      ctx.moveTo(45 * u, 88 * u); ctx.lineTo(45 * u, 152 * u);
      ctx.stroke();
      ctx.fillStyle = '#fde68a';
      ctx.beginPath();
      ctx.arc(-45 * u, 160 * u, 18 * u, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fbcfe8';
      ctx.beginPath();
      ctx.arc(45 * u, 168 * u, 18 * u, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Cozy Bed on left (matching 3-layer PNG pack)
      const bedX = w * 0.04 + swayX * 0.65;
      const bedY = groundY - 220 * u;
      ctx.save();
      ctx.translate(bedX, bedY);
      ctx.scale(u * 0.78, u * 0.78);
      ctx.fillStyle = '#e4c5a8';
      ctx.strokeStyle = '#b99366';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.roundRect(0, 0, 34, 240, 12);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.roundRect(30, 125, 330, 96, 16);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#cbd5e1';
      ctx.beginPath();
      ctx.roundRect(36, 88, 315, 58, 18);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fef3c7';
      ctx.strokeStyle = '#d8be7c';
      ctx.beginPath();
      ctx.ellipse(92, 86, 52, 24, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fbcfe8';
      ctx.strokeStyle = '#c788a8';
      ctx.beginPath();
      ctx.roundRect(140, 88, 218, 86, 14);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Floor + Plush Pastel Rug
      ctx.fillStyle = '#f7e8d8';
      ctx.fillRect(0, groundY - 30 * u, w, h - (groundY - 30 * u));
      ctx.fillStyle = '#d9f2ec';
      ctx.strokeStyle = '#99d1c5';
      ctx.lineWidth = 4.5 * u;
      ctx.beginPath();
      ctx.ellipse(w * 0.5 + swayX * 0.65, groundY + 46 * u, side * 0.45, 76 * u, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#e9faf6';
      ctx.beginPath();
      ctx.ellipse(w * 0.5 + swayX * 0.65, groundY + 46 * u, side * 0.37, 52 * u, 0, 0, Math.PI * 2);
      ctx.fill();

    } else if (id === 'via_carros') {
      // L1: Sky + Clouds + Cute Pastel Houses Skyline (0.18x parallax)
      drawSkyGradient(ctx, w, h, '#cbe8ff', '#eff8ff', '#f8fafc');
      const cloudSpan = w + 340 * u;
      [0.15, 0.54, 0.88].forEach((f, i) => {
        const cx = wrapVal(f * cloudSpan + t * (13 + i * 3) * u + walk * 26 * u, cloudSpan) - 170 * u;
        drawCloud(ctx, cx, h * (0.13 + i * 0.04), (0.85 + (i % 2) * 0.2) * u, 0.9);
      });

      const houseSpan = Math.max(w * 1.35, 1300 * u);
      const hShift = wrapVal(walk * 40 * u, houseSpan);
      const houses = [
        { pos: 0.08, bw: 165, bh: 175, col: '#fde68a', roof: '#f9a8d4', st: '#d4b46c' },
        { pos: 0.32, bw: 185, bh: 210, col: '#d8b4fe', roof: null, st: '#a684cc' },
        { pos: 0.66, bw: 190, bh: 195, col: '#a7f3d0', roof: null, st: '#6bb897' },
        { pos: 0.88, bw: 175, bh: 165, col: '#fbcfe8', roof: '#93c5fd', st: '#c788a8' }
      ];
      houses.forEach(hs => {
        const hx = wrapVal(hs.pos * houseSpan + hShift, houseSpan) - 180 * u;
        const hy = groundY - 125 * u - hs.bh * u;
        ctx.fillStyle = hs.col;
        ctx.strokeStyle = hs.st;
        ctx.lineWidth = 4 * u;
        ctx.beginPath();
        ctx.roundRect(hx, hy, hs.bw * u, hs.bh * u, 14 * u);
        ctx.fill();
        ctx.stroke();
        if (hs.roof) {
          ctx.fillStyle = hs.roof;
          ctx.beginPath();
          ctx.moveTo(hx - 12 * u, hy + 8 * u);
          ctx.lineTo(hx + (hs.bw * u) / 2, hy - 68 * u);
          ctx.lineTo(hx + hs.bw * u + 12 * u, hy + 8 * u);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
        ctx.fillStyle = '#fef9c3';
        ctx.fillRect(hx + 32 * u, hy + 42 * u, 36 * u, 36 * u);
        ctx.fillRect(hx + hs.bw * u - 68 * u, hy + 42 * u, 36 * u, 36 * u);
      });

      // L2: Green verge + Road + Moving Pastel Cars + Sidewalk under FEFO
      ctx.fillStyle = '#bce3c8';
      ctx.fillRect(0, groundY - 145 * u, w, 30 * u);

      const roadY = groundY - 122 * u;
      const roadH = 112 * u;
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(0, roadY, w, roadH);

      // Dashed lane markings
      const dashStep = 150 * u;
      const dashOff = wrapVal(walk * 115 * u, dashStep);
      ctx.fillStyle = 'rgba(254, 249, 195, 0.9)';
      for (let dx = -dashStep + dashOff; dx < w + dashStep; dx += dashStep) {
        ctx.beginPath();
        ctx.roundRect(dx, roadY + roadH * 0.45, 84 * u, 10 * u, 5 * u);
        ctx.fill();
      }

      // Smoothly driving pastel cars in both directions
      const carSpan = w + 520 * u;
      const c1x = wrapVal(t * 115 * u + walk * 115 * u, carSpan) - 260 * u;
      drawCar(ctx, c1x, roadY + 26 * u, 0.68 * u, '#a7f3d0', '#d1fae5', '#5f9e84', false, t * 5.2);

      const c2x = wrapVal(carSpan * 0.55 - t * 140 * u + walk * 115 * u, carSpan) - 260 * u;
      drawCar(ctx, c2x, roadY + 46 * u, 0.74 * u, '#fbcfe8', '#fce7f3', '#b87a98', true, -t * 6.0);

      const c3x = wrapVal(carSpan * 0.35 + t * 90 * u + walk * 115 * u, carSpan) - 260 * u;
      drawCar(ctx, c3x, roadY + 24 * u, 0.64 * u, '#fde68a', '#fef3c7', '#bfa154', false, t * 4.4);

      // Sidewalk curb + safe cream sidewalk anchored at FEFO's feet
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(0, groundY - 14 * u, w, 16 * u);
      ctx.fillStyle = '#f7efe2';
      ctx.fillRect(0, groundY, w, h - groundY);
      const tileStep = 240 * u;
      const tileOff = wrapVal(walk * 115 * u, tileStep);
      ctx.strokeStyle = '#e4d6c1';
      ctx.lineWidth = 3 * u;
      for (let tx = -tileStep + tileOff; tx < w + tileStep; tx += tileStep) {
        ctx.beginPath();
        ctx.moveTo(tx, groundY);
        ctx.lineTo(tx - 32 * u, h);
        ctx.stroke();
      }
    }
  }

  // ==================== DRAW IN FRONT OF FEFO (LAYER 3 — 1.25x PARALLAX) ====================
  function drawInFrontOfFefo(ctx, geom, id, st) {
    const { w, h, side } = geom;
    const groundY = geom.oy + 0.77 * side;
    const t = st.scaledTime || 0;
    const walk = st.walkScroll || 0;
    const amp = st.calmMotion ? 0.35 : 1.0;
    const u = side * 0.001;

    if (id === 'parque') {
      const fgSpan = Math.max(w * 1.45, 1400 * u);
      const fgShift = wrapVal(walk * 220 * u, fgSpan);
      // Foreground corner bushes & flowers strictly along outer bottom edges
      const b1 = wrapVal(fgSpan * 0.06 + fgShift, fgSpan) - 160 * u;
      const b2 = wrapVal(fgSpan * 0.94 + fgShift, fgSpan) - 160 * u;
      drawBush(ctx, b1, h + 10 * u, 118 * u, '#9fd8b6', '#74b08e');
      drawBush(ctx, b2, h + 10 * u, 125 * u, '#9fd8b6', '#74b08e');
      drawFlower(ctx, b1 + 65 * u, h - 92 * u, 17 * u, '#fbcfe8', 38 * u, Math.sin(t * 2.1) * 5 * amp);
      drawFlower(ctx, b2 - 58 * u, h - 98 * u, 18 * u, '#ddd6fe', 40 * u, Math.sin(t * 2.1 + 1) * 5 * amp);

      // Gentle fluttering pastel butterflies near outer sides (never covering FEFO)
      drawButterfly(ctx, w * 0.14 + Math.sin(t * 1.1) * 18 * u, h * 0.44 + Math.cos(t * 1.6) * 16 * u, 0.85 * u, '#f9a8d4', '#be6a96', t * 9 * amp);
      drawButterfly(ctx, w * 0.86 + Math.cos(t * 1.0) * 18 * u, h * 0.38 + Math.sin(t * 1.5) * 16 * u, 0.78 * u, '#bae6fd', '#5fa8cc', t * 8.5 * amp);

    } else if (id === 'pracinha') {
      const fgSpan = Math.max(w * 1.45, 1400 * u);
      const fgShift = wrapVal(walk * 220 * u, fgSpan);
      const b1 = wrapVal(fgSpan * 0.06 + fgShift, fgSpan) - 150 * u;
      const b2 = wrapVal(fgSpan * 0.94 + fgShift, fgSpan) - 150 * u;
      drawBush(ctx, b1, h + 8 * u, 114 * u, '#b0e2c3', '#7db896');
      drawBush(ctx, b2, h + 8 * u, 120 * u, '#b0e2c3', '#7db896');

      // Spinning pastel pinwheel in bottom-right corner
      const px = w * 0.88;
      const py = h - 145 * u;
      ctx.strokeStyle = '#d8b49a';
      ctx.lineWidth = 7 * u;
      ctx.beginPath();
      ctx.moveTo(px, py); ctx.lineTo(px, h);
      ctx.stroke();

      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(t * 1.8 * amp);
      const cols = [['#f9a8d4', '#c788a8'], ['#93c5fd', '#6393c7'], ['#fde68a', '#c4a664'], ['#a7f3d0', '#6bb897']];
      cols.forEach(([fc, sc], idx) => {
        ctx.save();
        ctx.rotate((idx * Math.PI) / 2);
        ctx.fillStyle = fc;
        ctx.strokeStyle = sc;
        ctx.lineWidth = 2.5 * u;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.bezierCurveTo(-16 * u, -38 * u, 18 * u, -46 * u, 24 * u, -14 * u);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      });
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, 7 * u, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

    } else if (id === 'sala_aula') {
      const swayX = Math.sin(walk * 0.85) * 44 * u;
      ctx.save();
      // Left corner desk + pencil cup
      ctx.fillStyle = '#e6c49a';
      ctx.strokeStyle = '#b99366';
      ctx.lineWidth = 4.5 * u;
      ctx.beginPath();
      ctx.roundRect(-20 * u + swayX, h - 135 * u, 240 * u, 155 * u, 18 * u);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#bae6fd';
      ctx.strokeStyle = '#6393c7';
      ctx.beginPath();
      ctx.roundRect(45 * u + swayX, h - 190 * u, 52 * u, 60 * u, 8 * u);
      ctx.fill();
      ctx.stroke();
      [['#fda4af', 56], ['#fde047', 69], ['#86efac', 82]].forEach(([col, px], i) => {
        ctx.fillStyle = col;
        ctx.fillRect(px * u + swayX, h - (222 - i * 4) * u, 9 * u, 34 * u);
      });

      // Right corner desk + pastel notebooks
      ctx.fillStyle = '#e6c49a';
      ctx.strokeStyle = '#b99366';
      ctx.beginPath();
      ctx.roundRect(w - 220 * u + swayX, h - 135 * u, 240 * u, 155 * u, 18 * u);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fbcfe8';
      ctx.strokeStyle = '#c788a8';
      ctx.beginPath();
      ctx.roundRect(w - 175 * u + swayX, h - 165 * u, 130 * u, 30 * u, 7 * u);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#a7f3d0';
      ctx.strokeStyle = '#6bb897';
      ctx.beginPath();
      ctx.roundRect(w - 155 * u + swayX, h - 193 * u, 110 * u, 28 * u, 7 * u);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

    } else if (id === 'quarto') {
      const swayX = Math.sin(walk * 0.85) * 40 * u;
      ctx.save();
      // Left alphabet blocks
      ctx.fillStyle = '#fde68a';
      ctx.strokeStyle = '#c4a664';
      ctx.lineWidth = 4 * u;
      ctx.beginPath();
      ctx.roundRect(36 * u + swayX, h - 115 * u, 88 * u, 88 * u, 14 * u);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#b45309';
      ctx.font = `bold ${Math.round(44 * u)}px Nunito, sans-serif`;
      ctx.fillText('A', 64 * u + swayX, h - 55 * u);

      ctx.fillStyle = '#bae6fd';
      ctx.strokeStyle = '#6393c7';
      ctx.beginPath();
      ctx.roundRect(132 * u + swayX, h - 95 * u, 76 * u, 76 * u, 12 * u);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#1d4ed8';
      ctx.font = `bold ${Math.round(38 * u)}px Nunito, sans-serif`;
      ctx.fillText('B', 157 * u + swayX, h - 42 * u);

      // Right plush pink cushion corner
      ctx.fillStyle = '#fbcfe8';
      ctx.strokeStyle = '#c788a8';
      ctx.beginPath();
      ctx.ellipse(w - 85 * u + swayX, h - 42 * u, 115 * u, 65 * u, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

    } else if (id === 'via_carros') {
      const fgSpan = Math.max(w * 1.45, 1400 * u);
      const fgShift = wrapVal(walk * 220 * u, fgSpan);
      const b1 = wrapVal(fgSpan * 0.06 + fgShift, fgSpan) - 150 * u;
      const b2 = wrapVal(fgSpan * 0.94 + fgShift, fgSpan) - 150 * u;
      drawBush(ctx, b1, h + 10 * u, 110 * u, '#a7dec0', '#76b090');
      drawBush(ctx, b2, h + 10 * u, 115 * u, '#a7dec0', '#76b090');
      drawFlower(ctx, b1 + 55 * u, h - 84 * u, 15 * u, '#fbcfe8', 32 * u, Math.sin(t * 2.2) * 4 * amp);
      drawFlower(ctx, b2 - 52 * u, h - 84 * u, 15 * u, '#fde68a', 32 * u, Math.sin(t * 2.2 + 1) * 4 * amp);

      // Passing soft streetlight pole (1.25x foreground parallax)
      const poleX = wrapVal(fgSpan * 0.04 + fgShift, fgSpan) - 80 * u;
      ctx.save();
      ctx.globalAlpha = 0.68;
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath();
      ctx.roundRect(poleX, h * 0.22, 13 * u, h * 0.78, 6 * u);
      ctx.fill();
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 11 * u;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(poleX + 6 * u, h * 0.23);
      ctx.quadraticCurveTo(poleX + 58 * u, h * 0.21, poleX + 78 * u, h * 0.25);
      ctx.stroke();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.ellipse(poleX + 78 * u, h * 0.26, 22 * u, 10 * u, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function isScenarioId(id) {
    return SCENARIOS.some(s => s.id === id);
  }

  global.FefoScenarios = {
    SCENARIOS,
    isScenarioId,
    drawBehindFefo,
    drawInFrontOfFefo
  };
})(window);
