// FEFO — Motor de 5 Cenários Pastéis em 3 Camadas de Profundidade (Dia / Tarde / Noite • Escala de Gato • 60 FPS)
(function (global) {
  'use strict';

  const SCENARIOS = [
    { id: 'parque',     icon: '🌳', name: 'Parque' },
    { id: 'pracinha',   icon: '🛝', name: 'Pracinha' },
    { id: 'sala_aula',  icon: '🏫', name: 'Sala de Aula' },
    { id: 'quarto',     icon: '🛏️', name: 'Quarto' },
    { id: 'via_carros', icon: '🚗', name: 'Via e Carros' }
  ];

  const TIMES = [
    { id: 'dia',   icon: '☀️', name: 'Dia' },
    { id: 'tarde', icon: '🌅', name: 'Tarde' },
    { id: 'noite', icon: '🌙', name: 'Noite' }
  ];

  const SKY_PALETTES = {
    dia:   { top: '#c9ebff', mid: '#e8f8ff', bot: '#f7fde8', cloud: 'rgba(255,255,255,0.90)', sun: '#fde68a', glow: 'rgba(255,245,184,0.85)' },
    tarde: { top: '#fbcfe8', mid: '#fed7aa', bot: '#fef3c7', cloud: 'rgba(255,245,235,0.86)', sun: '#fb923c', glow: 'rgba(253,186,116,0.78)' },
    noite: { top: '#1e1b4b', mid: '#312e81', bot: '#4c1d95', cloud: 'rgba(199,210,254,0.22)', sun: '#fef08a', glow: 'rgba(254,240,138,0.28)' }
  };

  function wrapVal(val, period) {
    return ((val % period) + period) % period;
  }

  function drawCloud(ctx, x, y, s, colorStr) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.fillStyle = colorStr || 'rgba(255, 255, 255, 0.90)';
    ctx.beginPath();
    ctx.ellipse(0, 14, 76, 26, 0, 0, Math.PI * 2);
    ctx.arc(-38, 4, 30, 0, Math.PI * 2);
    ctx.arc(0, -10, 38, 0, Math.PI * 2);
    ctx.arc(42, 4, 28, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawCelestial(ctx, w, h, u, timeOfDay, t) {
    const pal = SKY_PALETTES[timeOfDay] || SKY_PALETTES.dia;
    if (timeOfDay === 'noite') {
      // Twinkling stars
      const stars = [[0.10,0.12],[0.22,0.22],[0.36,0.09],[0.48,0.18],[0.62,0.10],[0.74,0.20],[0.92,0.11]];
      stars.forEach(([fx, fy], i) => {
        const a = 0.45 + 0.55 * Math.sin(t * 2.4 + i * 1.3);
        ctx.fillStyle = `rgba(254, 249, 195, ${a.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(w * fx, h * fy, (3.2 + (i % 2) * 1.8) * u, 0, Math.PI * 2);
        ctx.fill();
      });
      // Crescent moon
      const mx = w * 0.84;
      const my = h * 0.16;
      ctx.save();
      ctx.fillStyle = pal.glow;
      ctx.beginPath();
      ctx.arc(mx, my, 76 * u, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pal.sun;
      ctx.beginPath();
      ctx.arc(mx, my, 46 * u, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pal.mid;
      ctx.beginPath();
      ctx.arc(mx + 18 * u, my - 10 * u, 40 * u, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    const sx = w * 0.85;
    const sy = timeOfDay === 'tarde' ? h * 0.28 : h * 0.16;
    ctx.save();
    ctx.fillStyle = pal.glow;
    ctx.beginPath();
    ctx.arc(sx, sy, 85 * u, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pal.sun;
    ctx.beginPath();
    ctx.arc(sx, sy, 56 * u, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function applyTimeTint(ctx, w, h, timeOfDay, strength = 1) {
    if (timeOfDay === 'tarde') {
      ctx.save();
      ctx.fillStyle = `rgba(251, 146, 60, ${(0.11 * strength).toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    } else if (timeOfDay === 'noite') {
      ctx.save();
      ctx.fillStyle = `rgba(15, 23, 42, ${(0.34 * strength).toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }
  }

  function drawTree(ctx, x, baseY, trunkH, crownR, swayDeg, fill, hi, stroke) {
    const tw = crownR * 0.22;
    const ty = baseY - trunkH;
    const cy = ty - crownR * 0.42;
    ctx.save();
    ctx.fillStyle = '#d8b49a';
    ctx.strokeStyle = '#ad856c';
    ctx.lineWidth = Math.max(2.5, crownR * 0.03);
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x - tw, baseY);
    ctx.lineTo(x - tw * 0.72, ty);
    ctx.lineTo(x + tw * 0.72, ty);
    ctx.lineTo(x + tw, baseY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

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
    drawPuff(x, cy - crownR * 0.14, crownR * 0.78);

    ctx.fillStyle = hi;
    ctx.globalAlpha = 0.68;
    ctx.beginPath();
    ctx.ellipse(x - crownR * 0.18, cy - crownR * 0.44, crownR * 0.42, crownR * 0.24, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawBush(ctx, x, baseY, r, fill, stroke) {
    ctx.save();
    ctx.fillStyle = fill;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = Math.max(2, r * 0.04);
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

  function drawCar(ctx, x, y, s, bodyCol, roofCol, strokeCol, flip, wheelAngle, isNight) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(flip ? -s : s, s);
    ctx.lineWidth = 4.2;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = strokeCol;

    ctx.fillStyle = 'rgba(100, 116, 139, 0.28)';
    ctx.beginPath();
    ctx.ellipse(0, 46, 108, 12, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = roofCol;
    ctx.beginPath();
    ctx.moveTo(-66, -6);
    ctx.bezierCurveTo(-52, -56, -24, -62, 16, -62);
    ctx.bezierCurveTo(50, -62, 70, -42, 80, -6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = isNight ? '#fef9c3' : '#e0f2fe';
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

    ctx.fillStyle = bodyCol;
    ctx.beginPath();
    ctx.roundRect(-110, -10, 220, 48, 22);
    ctx.fill();
    ctx.stroke();

    // Headlight beam at night
    if (isNight) {
      ctx.save();
      const beam = ctx.createLinearGradient(96, 10, 230, 18);
      beam.addColorStop(0, 'rgba(254, 240, 138, 0.55)');
      beam.addColorStop(1, 'rgba(254, 240, 138, 0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(98, 4);
      ctx.lineTo(230, -16);
      ctx.lineTo(230, 38);
      ctx.lineTo(98, 18);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(94, 10, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fda4af';
    ctx.beginPath();
    ctx.arc(-96, 10, 7, 0, Math.PI * 2);
    ctx.fill();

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

  function drawSkyGradient(ctx, w, h, timeOfDay) {
    const pal = SKY_PALETTES[timeOfDay] || SKY_PALETTES.dia;
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, pal.top);
    grad.addColorStop(0.65, pal.mid);
    grad.addColorStop(1, pal.bot);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  }

  // ==================== LAYER 1 (FUNDO) + LAYER 2 (MEIO / PLANO DO FEFO) ====================
  function drawBehindFefo(ctx, geom, id, st) {
    const { w, h } = geom;
    const groundY = geom.groundY || (geom.oy + 0.77 * geom.side);
    const t = st.scaledTime || 0;
    const walk = st.walkScroll || 0;
    const amp = st.calmMotion ? 0.35 : 1.0;
    const tod = st.timeOfDay || 'dia';
    const isNight = tod === 'noite';
    const pal = SKY_PALETTES[tod] || SKY_PALETTES.dia;
    const u = h / 1080;

    if (id === 'parque') {
      drawSkyGradient(ctx, w, h, tod);
      drawCelestial(ctx, w, h, u, tod, t);

      const cloudSpan = w + 380 * u;
      [0.14, 0.50, 0.82].forEach((frac, i) => {
        const cx = wrapVal(frac * cloudSpan + t * (16 + i * 4) * u + walk * 34 * u, cloudSpan) - 190 * u;
        drawCloud(ctx, cx, h * (0.12 + i * 0.045), (0.95 + (i % 2) * 0.25) * u, pal.cloud);
      });

      const hillShift1 = wrapVal(walk * 45 * u, w);
      ctx.fillStyle = isNight ? '#334e5c' : (tod === 'tarde' ? '#d4e8cb' : '#d9f2e1');
      for (let rep = -1; rep <= 1; rep++) {
        const bx = rep * w + hillShift1;
        ctx.beginPath();
        ctx.moveTo(bx, groundY - 220 * u);
        ctx.quadraticCurveTo(bx + w * 0.25, groundY - 380 * u, bx + w * 0.5, groundY - 260 * u);
        ctx.quadraticCurveTo(bx + w * 0.75, groundY - 170 * u, bx + w, groundY - 220 * u);
        ctx.lineTo(bx + w, h);
        ctx.lineTo(bx, h);
        ctx.closePath();
        ctx.fill();
      }

      const midSpan = Math.max(w * 1.35, 1920 * u);
      ctx.fillStyle = '#c5ebd2';
      ctx.fillRect(0, groundY - 140 * u, w, h - (groundY - 140 * u));

      const treeSpecs = [
        { pos: 0.08, th: 360, cr: 215, col: '#b7e4c7', hi: '#d8f3dc', st: '#7fb896' },
        { pos: 0.27, th: 290, cr: 170, col: '#c6e9d1', hi: '#e2f6e9', st: '#87bd9c' },
        { pos: 0.74, th: 310, cr: 182, col: '#b7e4c7', hi: '#d8f3dc', st: '#7fb896' },
        { pos: 0.92, th: 375, cr: 225, col: '#aee0c0', hi: '#d3f0dd', st: '#75af8d' }
      ];
      treeSpecs.forEach((tr, idx) => {
        const tx = wrapVal(tr.pos * midSpan + walk * 145 * u, midSpan) - midSpan * 0.12;
        const sway = Math.sin(t * 1.5 + idx * 1.4) * 2.2 * amp;
        drawTree(ctx, tx, groundY - 115 * u, tr.th * u, tr.cr * u, sway, tr.col, tr.hi, tr.st);
      });

      const benchX = wrapVal(midSpan * 0.62 + walk * 145 * u, midSpan) - 160 * u;
      const benchY = groundY - 255 * u;
      ctx.save();
      ctx.translate(benchX, benchY);
      ctx.scale(u, u);
      ctx.fillStyle = '#ad856c';
      ctx.fillRect(0, 125, 20, 74);
      ctx.fillRect(260, 125, 20, 74);
      ctx.fillStyle = '#e6c49a';
      ctx.strokeStyle = '#b99366';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.roundRect(-14, 16, 308, 32, 9); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.roundRect(-14, 60, 308, 32, 9); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#edd3b0';
      ctx.beginPath(); ctx.roundRect(-20, 108, 320, 28, 9); ctx.fill(); ctx.stroke();
      ctx.restore();

      ctx.fillStyle = '#d5f0dc';
      ctx.fillRect(0, groundY - 90 * u, w, h - (groundY - 90 * u));
      ctx.fillStyle = '#fef3d8';
      ctx.strokeStyle = '#e4cfa6';
      ctx.lineWidth = 4 * u;
      ctx.beginPath();
      ctx.moveTo(0, groundY + 12 * u);
      ctx.bezierCurveTo(w * 0.3, groundY - 58 * u, w * 0.7, groundY - 52 * u, w, groundY + 18 * u);
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      applyTimeTint(ctx, w, h, tod, 1);

    } else if (id === 'pracinha') {
      drawSkyGradient(ctx, w, h, tod);
      drawCelestial(ctx, w, h, u, tod, t);

      const cloudSpan = w + 360 * u;
      [0.14, 0.55, 0.85].forEach((f, i) => {
        const cx = wrapVal(f * cloudSpan + t * (14 + i * 3) * u + walk * 32 * u, cloudSpan) - 180 * u;
        drawCloud(ctx, cx, h * (0.13 + i * 0.04), (0.95 + (i % 2) * 0.2) * u, pal.cloud);
      });

      const bx = wrapVal(w * 0.72 - t * 10 * u + walk * 24 * u, w + 200 * u) - 100 * u;
      const by = h * 0.22 + Math.sin(t * 1.4) * 14 * u * amp;
      ctx.save();
      ctx.translate(bx, by);
      ctx.scale(u * 0.95, u * 0.95);
      ctx.fillStyle = '#fbcfe8';
      ctx.strokeStyle = '#c98aa9';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(0, 0, 44, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#b99c84';
      ctx.beginPath();
      ctx.moveTo(-12, 43); ctx.lineTo(-8, 66);
      ctx.moveTo(12, 43); ctx.lineTo(8, 66);
      ctx.stroke();
      ctx.fillStyle = '#fde68a';
      ctx.fillRect(-14, 66, 28, 18);
      ctx.strokeRect(-14, 66, 28, 18);
      ctx.restore();

      const pSpan = Math.max(w * 1.35, 1920 * u);
      const pShift = wrapVal(walk * 145 * u, pSpan);

      ctx.fillStyle = '#dcf2e4';
      ctx.fillRect(0, groundY - 220 * u, w, h - (groundY - 220 * u));

      ctx.fillStyle = '#fffdf7';
      ctx.strokeStyle = '#d8cfc0';
      ctx.lineWidth = 3 * u;
      ctx.fillRect(0, groundY - 235 * u, w, 16 * u);
      ctx.fillRect(0, groundY - 175 * u, w, 16 * u);
      const picketStep = 74 * u;
      const picketOff = wrapVal(walk * 145 * u, picketStep);
      for (let px = -picketStep + picketOff; px < w + picketStep; px += picketStep) {
        ctx.beginPath();
        ctx.roundRect(px, groundY - 285 * u, 28 * u, 165 * u, 10 * u);
        ctx.fill();
        ctx.stroke();
      }

      ctx.fillStyle = '#d3efd9';
      ctx.fillRect(0, groundY - 130 * u, w, h - (groundY - 130 * u));
      ctx.fillStyle = '#fcedcf';
      ctx.strokeStyle = '#e4cfa6';
      ctx.lineWidth = 4.5 * u;
      ctx.beginPath();
      ctx.ellipse(w * 0.5, groundY + 35 * u, w * 0.56, 155 * u, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      const swX = wrapVal(pSpan * 0.14 + pShift, pSpan) - 180 * u;
      const swY = groundY - 640 * u;
      ctx.save();
      ctx.translate(swX, swY);
      ctx.scale(u, u);
      ctx.strokeStyle = '#a5b4fc';
      ctx.lineWidth = 18;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-170, 540); ctx.lineTo(-50, 0);
      ctx.moveTo(65, 540); ctx.lineTo(-50, 0);
      ctx.moveTo(210, 540); ctx.lineTo(325, 0);
      ctx.moveTo(445, 540); ctx.lineTo(325, 0);
      ctx.stroke();
      ctx.strokeStyle = '#818cf8';
      ctx.lineWidth = 22;
      ctx.beginPath();
      ctx.moveTo(-65, 0); ctx.lineTo(340, 0);
      ctx.stroke();

      ctx.save();
      ctx.translate(135, 0);
      ctx.rotate(Math.sin(t * 2.1) * 0.16 * amp);
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(-48, 6); ctx.lineTo(-48, 380);
      ctx.moveTo(48, 6); ctx.lineTo(48, 380);
      ctx.stroke();
      ctx.fillStyle = '#fbcfe8';
      ctx.strokeStyle = '#c788a8';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.roundRect(-64, 376, 128, 24, 11);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      ctx.restore();

      const slX = wrapVal(pSpan * 0.78 + pShift, pSpan) - 160 * u;
      ctx.save();
      ctx.translate(slX, groundY - 600 * u);
      ctx.scale(u, u);
      ctx.strokeStyle = '#93c5fd';
      ctx.lineWidth = 18;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(185, 515); ctx.lineTo(258, 35);
      ctx.moveTo(272, 515); ctx.lineTo(345, 35);
      ctx.stroke();
      ctx.fillStyle = '#fde68a';
      [135, 235, 335, 435].forEach((ry, i) => {
        ctx.beginPath(); ctx.roundRect(232 - i * 14, ry, 86, 14, 7); ctx.fill();
      });
      ctx.fillStyle = '#a7f3d0';
      ctx.strokeStyle = '#6bb897';
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.roundRect(228, 22, 132, 32, 12); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fbcfe8';
      ctx.strokeStyle = '#c788a8';
      ctx.beginPath();
      ctx.moveTo(240, 52);
      ctx.bezierCurveTo(155, 66, 105, 380, -78, 495);
      ctx.lineTo(-46, 520);
      ctx.bezierCurveTo(145, 400, 195, 100, 270, 84);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      const ssX = wrapVal(pSpan * 0.65 + pShift, pSpan) - 80 * u;
      const ssY = groundY - 105 * u;
      ctx.save();
      ctx.translate(ssX, ssY);
      ctx.scale(u, u);
      ctx.save();
      ctx.rotate(Math.sin(t * 1.8) * 0.11 * amp);
      ctx.fillStyle = '#fde68a';
      ctx.strokeStyle = '#c4a664';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.roundRect(-135, -12, 270, 18, 9); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#93c5fd';
      ctx.fillRect(-108, -32, 14, 22);
      ctx.fillRect(94, -32, 14, 22);
      ctx.restore();
      ctx.fillStyle = '#f9a8d4';
      ctx.strokeStyle = '#c788a8';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-28, 36); ctx.lineTo(0, -2); ctx.lineTo(28, 36); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.restore();

      applyTimeTint(ctx, w, h, tod, 1);

    } else if (id === 'sala_aula') {
      const swayX = Math.sin(walk * 0.85) * 32 * u;
      ctx.fillStyle = '#fdf6e9';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#f7ead6';
      ctx.fillRect(0, groundY - 330 * u, w, 330 * u);

      const wx = w * 0.05 + swayX * 0.35;
      const wy = h * 0.12;
      const ww = Math.min(340 * u, w * 0.22);
      const wh = ww * 0.94;
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(wx, wy, ww, wh, 20 * u);
      ctx.clip();
      ctx.fillStyle = isNight ? '#1e1b4b' : (tod === 'tarde' ? '#fed7aa' : '#d4efff');
      ctx.fillRect(wx, wy, ww, wh);
      if (isNight) {
        ctx.fillStyle = '#fef08a';
        ctx.beginPath(); ctx.arc(wx + ww * 0.72, wy + wh * 0.32, 22 * u, 0, Math.PI * 2); ctx.fill();
      } else {
        const cOff = wrapVal(t * 20 * u, ww + 140 * u) - 70 * u;
        drawCloud(ctx, wx + cOff, wy + wh * 0.35, 0.72 * u, pal.cloud);
        drawCloud(ctx, wx + wrapVal(cOff + ww * 0.55, ww + 140 * u) - 70 * u, wy + wh * 0.68, 0.52 * u, pal.cloud);
      }
      ctx.restore();
      ctx.strokeStyle = '#d8b49a';
      ctx.lineWidth = 12 * u;
      ctx.beginPath();
      ctx.roundRect(wx, wy, ww, wh, 20 * u);
      ctx.stroke();
      ctx.lineWidth = 8 * u;
      ctx.beginPath();
      ctx.moveTo(wx + ww / 2, wy); ctx.lineTo(wx + ww / 2, wy + wh);
      ctx.moveTo(wx, wy + wh / 2); ctx.lineTo(wx + ww, wy + wh / 2);
      ctx.stroke();

      const bw = Math.min(880 * u, w * 0.52);
      const bh = 395 * u;
      const bx = (w - bw) / 2 + swayX * 0.65;
      const by = 115 * u;
      ctx.fillStyle = '#9fd3b8';
      ctx.strokeStyle = '#d4a373';
      ctx.lineWidth = 18 * u;
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, bh, 24 * u);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = 'rgba(254, 249, 195, 0.9)';
      ctx.font = `bold ${Math.round(48 * u)}px Nunito, sans-serif`;
      ctx.fillText('A B C', bx + 48 * u, by + 85 * u);
      ctx.fillStyle = 'rgba(251, 207, 232, 0.9)';
      ctx.fillText('1 2 3', bx + bw - 165 * u, by + 85 * u);

      const pCols = ['#fbcfe8', '#bae6fd', '#fde68a', '#a7f3d0', '#ddd6fe'];
      const bCount = 11;
      for (let i = 0; i < bCount; i++) {
        const px = w * 0.06 + (w * 0.88 * i) / (bCount - 1) + swayX * 0.5;
        const py = 26 * u + Math.sin((i / (bCount - 1)) * Math.PI) * 20 * u;
        const bSway = Math.sin(t * 2.2 + i * 0.6) * 4 * amp;
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate((bSway * Math.PI) / 180);
        ctx.fillStyle = pCols[i % pCols.length];
        ctx.strokeStyle = '#c2b4a3';
        ctx.lineWidth = 2.5 * u;
        ctx.beginPath();
        ctx.moveTo(-26 * u, 0); ctx.lineTo(26 * u, 0); ctx.lineTo(0, 48 * u);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      const clx = w * 0.87 + swayX * 0.65;
      const cly = 210 * u;
      const clr = 72 * u;
      ctx.save();
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#b5a3d1';
      ctx.lineWidth = 11 * u;
      ctx.beginPath(); ctx.arc(clx, cly, clr, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 6 * u;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(clx, cly);
      ctx.lineTo(clx + Math.cos(t * 0.25 - 1.5) * clr * 0.55, cly + Math.sin(t * 0.25 - 1.5) * clr * 0.55);
      ctx.stroke();
      ctx.strokeStyle = '#f472b6';
      ctx.lineWidth = 5 * u;
      ctx.beginPath();
      ctx.moveTo(clx, cly);
      ctx.lineTo(clx + Math.cos(t * 1.4) * clr * 0.72, cly + Math.sin(t * 1.4) * clr * 0.72);
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = '#f3dfc1';
      ctx.strokeStyle = '#d9be98';
      ctx.lineWidth = 4 * u;
      ctx.fillRect(0, groundY - 110 * u, w, h - (groundY - 110 * u));
      ctx.beginPath(); ctx.moveTo(0, groundY - 110 * u); ctx.lineTo(w, groundY - 110 * u); ctx.stroke();

      const shX = w * 0.77 + swayX * 0.65;
      const shY = groundY - 540 * u;
      ctx.save();
      ctx.translate(shX, shY);
      ctx.scale(u, u);
      ctx.fillStyle = '#edd3b0';
      ctx.strokeStyle = '#c7a57b';
      ctx.lineWidth = 6;
      ctx.beginPath(); ctx.roundRect(0, 0, 340, 445, 16); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#faedcd';
      ctx.beginPath(); ctx.roundRect(28, 38, 284, 112, 10); ctx.fill();
      ctx.beginPath(); ctx.roundRect(28, 178, 284, 112, 10); ctx.fill();
      ctx.fillStyle = '#a7f3d0'; ctx.fillRect(42, 62, 34, 88);
      ctx.fillStyle = '#fbcfe8'; ctx.fillRect(82, 72, 34, 78);
      ctx.fillStyle = '#bae6fd'; ctx.fillRect(122, 54, 36, 96);
      ctx.fillStyle = '#fde68a'; ctx.beginPath(); ctx.arc(235, 236, 36, 0, Math.PI * 2); ctx.fill();
      ctx.restore();

      const dkX = w * 0.08 + swayX * 0.65;
      const dkY = groundY - 375 * u;
      ctx.save();
      ctx.translate(dkX, dkY);
      ctx.scale(u, u);
      ctx.fillStyle = '#e6c49a';
      ctx.strokeStyle = '#b99366';
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.roundRect(0, 0, 300, 32, 12); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#cbd5e1';
      ctx.strokeStyle = '#94a3b8';
      ctx.beginPath(); ctx.roundRect(26, 32, 24, 248, 8); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.roundRect(250, 32, 24, 248, 8); ctx.fill(); ctx.stroke();
      ctx.restore();

      applyTimeTint(ctx, w, h, tod, 0.72);

    } else if (id === 'quarto') {
      const swayX = Math.sin(walk * 0.85) * 30 * u;
      ctx.fillStyle = '#f3ecff';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#ebe0ff';
      ctx.fillRect(0, groundY - 330 * u, w, 330 * u);

      [[0.14, 0.14], [0.30, 0.10], [0.71, 0.13], [0.92, 0.16]].forEach(([fx, fy], i) => {
        const pulse = 0.55 + 0.45 * Math.sin(t * 2.2 + i * 1.5);
        ctx.fillStyle = i % 2 === 0 ? `rgba(253, 230, 138, ${pulse})` : `rgba(251, 207, 232, ${pulse})`;
        ctx.beginPath(); ctx.arc(w * fx + swayX * 0.25, h * fy, 8 * u, 0, Math.PI * 2); ctx.fill();
      });

      const wx = w * 0.76 + swayX * 0.35;
      const wy = 125 * u;
      const ww = Math.min(330 * u, w * 0.21);
      const wh = ww * 0.94;
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(wx, wy, ww, wh, 24 * u);
      ctx.clip();
      ctx.fillStyle = isNight ? '#1e1b4b' : (tod === 'tarde' ? '#fed7aa' : '#d9f0ff');
      ctx.fillRect(wx, wy, ww, wh);
      if (isNight) {
        ctx.fillStyle = '#fef08a';
        ctx.beginPath(); ctx.arc(wx + ww * 0.7, wy + wh * 0.32, 24 * u, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#1e1b4b';
        ctx.beginPath(); ctx.arc(wx + ww * 0.7 + 9 * u, wy + wh * 0.30, 20 * u, 0, Math.PI * 2); ctx.fill();
      } else {
        const cOff = wrapVal(t * 16 * u, ww + 120 * u) - 60 * u;
        drawCloud(ctx, wx + cOff, wy + wh * 0.38, 0.68 * u, pal.cloud);
      }
      ctx.restore();
      ctx.strokeStyle = '#d8c7f0';
      ctx.lineWidth = 12 * u;
      ctx.beginPath(); ctx.roundRect(wx, wy, ww, wh, 24 * u); ctx.stroke();

      const rcx = w * 0.5 + swayX * 0.6;
      const rcy = 335 * u;
      ['#fbcfe8', '#fde68a', '#a7f3d0', '#bae6fd'].forEach((col, i) => {
        ctx.strokeStyle = col;
        ctx.lineWidth = 28 * u;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(rcx, rcy, (205 - i * 32) * u, Math.PI, 0);
        ctx.stroke();
      });

      const mx = w * 0.18 + swayX * 0.65;
      ctx.save();
      ctx.translate(mx, 0);
      ctx.rotate(Math.sin(t * 1.5) * 0.06 * amp);
      ctx.strokeStyle = '#cbbba8';
      ctx.lineWidth = 5 * u;
      ctx.beginPath();
      ctx.moveTo(0, 0); ctx.lineTo(0, 115 * u);
      ctx.moveTo(-85 * u, 115 * u); ctx.lineTo(85 * u, 115 * u);
      ctx.moveTo(-70 * u, 115 * u); ctx.lineTo(-70 * u, 190 * u);
      ctx.moveTo(70 * u, 115 * u); ctx.lineTo(70 * u, 200 * u);
      ctx.stroke();
      ctx.fillStyle = '#fde68a';
      ctx.beginPath(); ctx.arc(-70 * u, 210 * u, 23 * u, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fbcfe8';
      ctx.beginPath(); ctx.arc(70 * u, 220 * u, 23 * u, 0, Math.PI * 2); ctx.fill();
      ctx.restore();

      ctx.fillStyle = '#f7e8d8';
      ctx.fillRect(0, groundY - 110 * u, w, h - (groundY - 110 * u));
      ctx.fillStyle = '#d9f2ec';
      ctx.strokeStyle = '#99d1c5';
      ctx.lineWidth = 5 * u;
      ctx.beginPath();
      ctx.ellipse(w * 0.5 + swayX * 0.65, groundY + 18 * u, 470 * u, 74 * u, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#e9faf6';
      ctx.beginPath();
      ctx.ellipse(w * 0.5 + swayX * 0.65, groundY + 18 * u, 390 * u, 52 * u, 0, 0, Math.PI * 2);
      ctx.fill();

      const bedX = w * 0.03 + swayX * 0.65;
      const bedY = groundY - 435 * u;
      ctx.save();
      ctx.translate(bedX, bedY);
      ctx.scale(u, u);
      ctx.fillStyle = '#e4c5a8';
      ctx.strokeStyle = '#b99366';
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.roundRect(0, 0, 48, 365, 16); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.roundRect(44, 195, 550, 145, 20); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#cbd5e1';
      ctx.beginPath(); ctx.roundRect(52, 140, 530, 90, 26); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fef3c7';
      ctx.strokeStyle = '#d8be7c';
      ctx.beginPath(); ctx.ellipse(145, 135, 80, 38, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fbcfe8';
      ctx.strokeStyle = '#c788a8';
      ctx.beginPath(); ctx.roundRect(225, 140, 360, 130, 18); ctx.fill(); ctx.stroke();
      ctx.restore();

      const tsX = w * 0.77 + swayX * 0.65;
      const tsY = groundY - 495 * u;
      ctx.save();
      ctx.translate(tsX, tsY);
      ctx.scale(u, u);
      ctx.fillStyle = '#f5e3cf';
      ctx.strokeStyle = '#cba988';
      ctx.lineWidth = 6;
      ctx.beginPath(); ctx.roundRect(0, 0, 330, 405, 18); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fffaf3';
      ctx.beginPath(); ctx.roundRect(28, 38, 274, 105, 10); ctx.fill();
      ctx.beginPath(); ctx.roundRect(28, 168, 274, 105, 10); ctx.fill();
      ctx.fillStyle = '#a7f3d0'; ctx.strokeStyle = '#6bb897'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(105, 90, 36, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#bae6fd'; ctx.strokeStyle = '#6393c7';
      ctx.beginPath(); ctx.roundRect(180, 52, 90, 76, 14); ctx.fill(); ctx.stroke();
      ctx.restore();

      applyTimeTint(ctx, w, h, tod, 0.85);

    } else if (id === 'via_carros') {
      drawSkyGradient(ctx, w, h, tod);
      drawCelestial(ctx, w, h, u, tod, t);

      const cloudSpan = w + 360 * u;
      [0.14, 0.52, 0.86].forEach((f, i) => {
        const cx = wrapVal(f * cloudSpan + t * (14 + i * 3) * u + walk * 32 * u, cloudSpan) - 180 * u;
        drawCloud(ctx, cx, h * (0.12 + i * 0.04), (0.95 + (i % 2) * 0.2) * u, pal.cloud);
      });

      const houseSpan = Math.max(w * 1.35, 1920 * u);
      const hShift = wrapVal(walk * 45 * u, houseSpan);
      const houses = [
        { pos: 0.06, bw: 280, bh: 340, col: '#fde68a', roof: '#f9a8d4', st: '#d4b46c' },
        { pos: 0.28, bw: 300, bh: 430, col: '#d8b4fe', roof: null, st: '#a684cc' },
        { pos: 0.68, bw: 305, bh: 390, col: '#a7f3d0', roof: null, st: '#6bb897' },
        { pos: 0.90, bw: 280, bh: 330, col: '#fbcfe8', roof: '#93c5fd', st: '#c788a8' }
      ];
      houses.forEach(hs => {
        const hx = wrapVal(hs.pos * houseSpan + hShift, houseSpan) - 220 * u;
        const hy = groundY - 260 * u - hs.bh * u;
        ctx.fillStyle = hs.col;
        ctx.strokeStyle = hs.st;
        ctx.lineWidth = 4.5 * u;
        ctx.beginPath();
        ctx.roundRect(hx, hy, hs.bw * u, hs.bh * u, 18 * u);
        ctx.fill();
        ctx.stroke();
        if (hs.roof) {
          ctx.fillStyle = hs.roof;
          ctx.beginPath();
          ctx.moveTo(hx - 18 * u, hy + 12 * u);
          ctx.lineTo(hx + (hs.bw * u) / 2, hy - 125 * u);
          ctx.lineTo(hx + hs.bw * u + 18 * u, hy + 12 * u);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
        ctx.save();
        ctx.fillStyle = isNight ? '#fef08a' : '#fef9c3';
        if (isNight) {
          ctx.shadowColor = '#fde047';
          ctx.shadowBlur = 16 * u;
        }
        ctx.fillRect(hx + 52 * u, hy + 62 * u, 54 * u, 54 * u);
        ctx.fillRect(hx + hs.bw * u - 106 * u, hy + 62 * u, 54 * u, 54 * u);
        ctx.fillRect(hx + 52 * u, hy + 158 * u, 54 * u, 54 * u);
        ctx.fillRect(hx + hs.bw * u - 106 * u, hy + 158 * u, 54 * u, 54 * u);
        ctx.restore();
      });

      ctx.fillStyle = '#bce3c8';
      ctx.fillRect(0, groundY - 335 * u, w, 45 * u);

      const roadY = groundY - 300 * u;
      const roadH = 220 * u;
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(0, roadY, w, roadH);

      const dashStep = 200 * u;
      const dashOff = wrapVal(walk * 145 * u, dashStep);
      ctx.fillStyle = 'rgba(254, 249, 195, 0.9)';
      for (let dx = -dashStep + dashOff; dx < w + dashStep; dx += dashStep) {
        ctx.beginPath();
        ctx.roundRect(dx, roadY + roadH * 0.45, 115 * u, 14 * u, 7 * u);
        ctx.fill();
      }

      const carSpan = w + 640 * u;
      const c1x = wrapVal(t * 165 * u + walk * 145 * u, carSpan) - 320 * u;
      drawCar(ctx, c1x, roadY + 40 * u, 1.58 * u, '#a7f3d0', '#d1fae5', '#5f9e84', false, t * 5.2, isNight);

      const c2x = wrapVal(carSpan * 0.55 - t * 195 * u + walk * 145 * u, carSpan) - 320 * u;
      drawCar(ctx, c2x, roadY + 86 * u, 1.72 * u, '#fbcfe8', '#fce7f3', '#b87a98', true, -t * 6.0, isNight);

      const c3x = wrapVal(carSpan * 0.34 + t * 135 * u + walk * 145 * u, carSpan) - 320 * u;
      drawCar(ctx, c3x, roadY + 38 * u, 1.52 * u, '#fde68a', '#fef3c7', '#bfa154', false, t * 4.4, isNight);

      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(0, groundY - 94 * u, w, 24 * u);
      ctx.fillStyle = '#f7efe2';
      ctx.fillRect(0, groundY - 72 * u, w, h - (groundY - 72 * u));
      const tileStep = 320 * u;
      const tileOff = wrapVal(walk * 145 * u, tileStep);
      ctx.strokeStyle = '#e4d6c1';
      ctx.lineWidth = 3.5 * u;
      for (let tx = -tileStep + tileOff; tx < w + tileStep; tx += tileStep) {
        ctx.beginPath();
        ctx.moveTo(tx, groundY - 72 * u);
        ctx.lineTo(tx - 45 * u, h);
        ctx.stroke();
      }

      applyTimeTint(ctx, w, h, tod, 0.92);
    }
  }

  // ==================== LAYER 3 (PRIMEIRO PLANO — 1.25x PARALLAX) ====================
  function drawInFrontOfFefo(ctx, geom, id, st) {
    const { w, h } = geom;
    const t = st.scaledTime || 0;
    const walk = st.walkScroll || 0;
    const amp = st.calmMotion ? 0.35 : 1.0;
    const tod = st.timeOfDay || 'dia';
    const isNight = tod === 'noite';
    const u = h / 1080;

    if (id === 'parque') {
      const fgSpan = Math.max(w * 1.45, 1920 * u);
      const fgShift = wrapVal(walk * 260 * u, fgSpan);
      const b1 = wrapVal(fgSpan * 0.05 + fgShift, fgSpan) - 180 * u;
      const b2 = wrapVal(fgSpan * 0.95 + fgShift, fgSpan) - 180 * u;
      drawBush(ctx, b1, h + 10 * u, 122 * u, '#9fd8b6', '#74b08e');
      drawBush(ctx, b2, h + 10 * u, 128 * u, '#9fd8b6', '#74b08e');
      drawFlower(ctx, b1 + 65 * u, h - 92 * u, 15 * u, '#fbcfe8', 34 * u, Math.sin(t * 2.1) * 5 * amp);
      drawFlower(ctx, b2 - 58 * u, h - 98 * u, 16 * u, '#ddd6fe', 36 * u, Math.sin(t * 2.1 + 1) * 5 * amp);

      if (!isNight) {
        drawButterfly(ctx, w * 0.14 + Math.sin(t * 1.1) * 20 * u, h * 0.44 + Math.cos(t * 1.6) * 16 * u, 0.9 * u, '#f9a8d4', '#be6a96', t * 9 * amp);
        drawButterfly(ctx, w * 0.86 + Math.cos(t * 1.0) * 20 * u, h * 0.38 + Math.sin(t * 1.5) * 16 * u, 0.82 * u, '#bae6fd', '#5fa8cc', t * 8.5 * amp);
      }
      applyTimeTint(ctx, w, h, tod, 0.75);

    } else if (id === 'pracinha') {
      const fgSpan = Math.max(w * 1.45, 1920 * u);
      const fgShift = wrapVal(walk * 260 * u, fgSpan);
      const b1 = wrapVal(fgSpan * 0.05 + fgShift, fgSpan) - 160 * u;
      const b2 = wrapVal(fgSpan * 0.95 + fgShift, fgSpan) - 160 * u;
      drawBush(ctx, b1, h + 8 * u, 118 * u, '#b0e2c3', '#7db896');
      drawBush(ctx, b2, h + 8 * u, 124 * u, '#b0e2c3', '#7db896');

      const px = w * 0.88;
      const py = h - 165 * u;
      ctx.strokeStyle = '#d8b49a';
      ctx.lineWidth = 8 * u;
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px, h); ctx.stroke();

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
        ctx.bezierCurveTo(-18 * u, -42 * u, 20 * u, -50 * u, 26 * u, -16 * u);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      });
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(0, 0, 8 * u, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      applyTimeTint(ctx, w, h, tod, 0.75);

    } else if (id === 'sala_aula') {
      const swayX = Math.sin(walk * 0.85) * 48 * u;
      ctx.save();
      ctx.fillStyle = '#e6c49a';
      ctx.strokeStyle = '#b99366';
      ctx.lineWidth = 5 * u;
      ctx.beginPath(); ctx.roundRect(-20 * u + swayX, h - 135 * u, 280 * u, 155 * u, 20 * u); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#bae6fd'; ctx.strokeStyle = '#6393c7';
      ctx.beginPath(); ctx.roundRect(60 * u + swayX, h - 195 * u, 58 * u, 66 * u, 10 * u); ctx.fill(); ctx.stroke();
      [['#fda4af', 72], ['#fde047', 87], ['#86efac', 102]].forEach(([col, px], i) => {
        ctx.fillStyle = col;
        ctx.fillRect(px * u + swayX, h - (232 - i * 5) * u, 10 * u, 38 * u);
      });

      ctx.fillStyle = '#e6c49a'; ctx.strokeStyle = '#b99366';
      ctx.beginPath(); ctx.roundRect(w - 260 * u + swayX, h - 135 * u, 280 * u, 155 * u, 20 * u); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fbcfe8'; ctx.strokeStyle = '#c788a8';
      ctx.beginPath(); ctx.roundRect(w - 205 * u + swayX, h - 168 * u, 155 * u, 34 * u, 8 * u); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#a7f3d0'; ctx.strokeStyle = '#6bb897';
      ctx.beginPath(); ctx.roundRect(w - 185 * u + swayX, h - 200 * u, 128 * u, 32 * u, 8 * u); ctx.fill(); ctx.stroke();
      ctx.restore();
      applyTimeTint(ctx, w, h, tod, 0.65);

    } else if (id === 'quarto') {
      const swayX = Math.sin(walk * 0.85) * 44 * u;
      ctx.save();
      ctx.fillStyle = '#fde68a'; ctx.strokeStyle = '#c4a664'; ctx.lineWidth = 4.5 * u;
      ctx.beginPath(); ctx.roundRect(55 * u + swayX, h - 115 * u, 84 * u, 84 * u, 14 * u); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#b45309';
      ctx.font = `bold ${Math.round(44 * u)}px Nunito, sans-serif`;
      ctx.fillText('A', 82 * u + swayX, h - 56 * u);

      ctx.fillStyle = '#bae6fd'; ctx.strokeStyle = '#6393c7';
      ctx.beginPath(); ctx.roundRect(148 * u + swayX, h - 98 * u, 74 * u, 74 * u, 12 * u); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#1d4ed8';
      ctx.font = `bold ${Math.round(40 * u)}px Nunito, sans-serif`;
      ctx.fillText('B', 172 * u + swayX, h - 46 * u);

      ctx.fillStyle = '#fbcfe8'; ctx.strokeStyle = '#c788a8';
      ctx.beginPath(); ctx.ellipse(w - 110 * u + swayX, h - 45 * u, 120 * u, 64 * u, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.restore();
      applyTimeTint(ctx, w, h, tod, 0.72);

    } else if (id === 'via_carros') {
      const fgSpan = Math.max(w * 1.45, 1920 * u);
      const fgShift = wrapVal(walk * 260 * u, fgSpan);
      const b1 = wrapVal(fgSpan * 0.05 + fgShift, fgSpan) - 160 * u;
      const b2 = wrapVal(fgSpan * 0.95 + fgShift, fgSpan) - 160 * u;
      drawBush(ctx, b1, h + 10 * u, 114 * u, '#a7dec0', '#76b090');
      drawBush(ctx, b2, h + 10 * u, 120 * u, '#a7dec0', '#76b090');
      drawFlower(ctx, b1 + 55 * u, h - 84 * u, 14 * u, '#fbcfe8', 30 * u, Math.sin(t * 2.2) * 4 * amp);
      drawFlower(ctx, b2 - 52 * u, h - 84 * u, 14 * u, '#fde68a', 30 * u, Math.sin(t * 2.2 + 1) * 4 * amp);

      const poleX = wrapVal(fgSpan * 0.03 + fgShift, fgSpan) - 80 * u;
      ctx.save();
      ctx.globalAlpha = 0.78;
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath(); ctx.roundRect(poleX, h * 0.12, 18 * u, h * 0.88, 9 * u); ctx.fill();
      ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 15 * u; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(poleX + 8 * u, h * 0.13); ctx.quadraticCurveTo(poleX + 75 * u, h * 0.11, poleX + 105 * u, h * 0.16); ctx.stroke();
      if (isNight) {
        const cone = ctx.createRadialGradient(poleX + 108 * u, h * 0.17, 10 * u, poleX + 108 * u, h * 0.45, 290 * u);
        cone.addColorStop(0, 'rgba(254, 240, 138, 0.35)');
        cone.addColorStop(1, 'rgba(254, 240, 138, 0)');
        ctx.fillStyle = cone;
        ctx.beginPath();
        ctx.moveTo(poleX + 82 * u, h * 0.17);
        ctx.lineTo(poleX + 260 * u, h * 0.92);
        ctx.lineTo(poleX - 45 * u, h * 0.92);
        ctx.lineTo(poleX + 134 * u, h * 0.17);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = '#fef08a';
      ctx.beginPath(); ctx.ellipse(poleX + 108 * u, h * 0.17, 32 * u, 13 * u, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      applyTimeTint(ctx, w, h, tod, 0.65);
    }
  }

  function isScenarioId(id) {
    return SCENARIOS.some(s => s.id === id);
  }

  global.FefoScenarios = {
    SCENARIOS,
    TIMES,
    isScenarioId,
    drawBehindFefo,
    drawInFrontOfFefo
  };
})(window);
