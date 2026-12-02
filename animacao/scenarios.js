// FEFO — Motor de 6 Cenários Ilustrados em 3 Camadas com Parallax, Brisa, Luz e Elementos Vivos (TEA-Friendly)
(function (global) {
  'use strict';

  const SCENARIOS = [
    { id: 'sala_de_aula', icon: '🖍️', name: 'Sala de Aula' },
    { id: 'parque',       icon: '🌳', name: 'Parque' },
    { id: 'floresta',     icon: '🌲', name: 'Floresta' },
    { id: 'escola',       icon: '🏫', name: 'Escola' },
    { id: 'quintal',      icon: '🏡', name: 'Quintal' },
    { id: 'pracinha',     icon: '🏘️', name: 'Pracinha' }
  ];

  const TIMES = [
    { id: 'dia',   icon: '☀️', name: 'Dia' },
    { id: 'tarde', icon: '🌅', name: 'Tarde' },
    { id: 'noite', icon: '🌙', name: 'Noite' }
  ];

  const FOLIAGE_FRONT_SCENES = new Set(['parque', 'floresta', 'quintal', 'pracinha']);
  const SKY_SCENES = new Set(['parque', 'floresta', 'escola', 'quintal', 'pracinha']);

  const layerCache = {};
  SCENARIOS.forEach(sc => {
    layerCache[sc.id] = {};
    ['01_fundo', '02_meio', '03_frente'].forEach(layer => {
      const img = new Image();
      img.src = `assets/cenarios/${sc.id}/${layer}.webp`;
      layerCache[sc.id][layer] = img;
    });
  });

  function isReady(img) {
    return Boolean(img && img.complete && img.naturalWidth > 0);
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : (v > hi ? hi : v);
  }

  function wrapVal(val, period) {
    return ((val % period) + period) % period;
  }

  function getCamState(scenState) {
    const t = scenState.scaledTime || 0;
    const walk = scenState.walkScroll || 0;
    const amp = scenState.calmMotion ? 0.35 : 1.0;
    const tod = scenState.timeOfDay || 'dia';
    const rawCam = Math.sin(walk * 0.65) * 0.72 + Math.sin(t * 0.25) * 0.20 * amp;
    return {
      t,
      amp,
      tod,
      camNorm: clamp(rawCam, -0.92, 0.92)
    };
  }

  function getCoverRect(imgW, imgH, w, h, overscan) {
    const srcRatio = imgW / imgH;
    const dstRatio = w / h;
    let cw, ch;
    if (dstRatio > srcRatio) {
      cw = w * overscan;
      ch = cw / srcRatio;
    } else {
      ch = h * overscan;
      cw = ch * srcRatio;
    }
    return {
      cw,
      ch,
      cx: (w - cw) / 2,
      cy: (h - ch) / 2,
      maxShiftX: Math.max(8, (cw - w) * 0.44)
    };
  }

  function drawLayerCover(ctx, img, w, h, normX, swayX, swayY) {
    if (!isReady(img)) return null;
    const rect = getCoverRect(img.naturalWidth, img.naturalHeight, w, h, 1.10);
    const dx = rect.cx + normX * rect.maxShiftX + (swayX || 0);
    const dy = rect.cy + (swayY || 0);
    ctx.drawImage(img, dx, dy, rect.cw, rect.ch);
    return { x: dx, y: dy, w: rect.cw, h: rect.ch };
  }

  function drawFallbackBackdrop(ctx, w, h, tod) {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    if (tod === 'noite') {
      g.addColorStop(0, '#1e1b4b');
      g.addColorStop(1, '#312e81');
    } else if (tod === 'tarde') {
      g.addColorStop(0, '#fed7aa');
      g.addColorStop(1, '#fef3c7');
    } else {
      g.addColorStop(0, '#bae6fd');
      g.addColorStop(1, '#ecfccb');
    }
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }

  function drawSoftCloud(ctx, x, y, s, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(0, 10, 68, 22, 0, 0, Math.PI * 2);
    ctx.arc(-34, 2, 26, 0, Math.PI * 2);
    ctx.arc(0, -9, 34, 0, Math.PI * 2);
    ctx.arc(36, 3, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawDistantBird(ctx, x, y, s, flap) {
    const wing = Math.sin(flap) * 6 * s;
    ctx.save();
    ctx.strokeStyle = 'rgba(71, 85, 105, 0.55)';
    ctx.lineWidth = Math.max(1.5, 2.2 * s);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - 13 * s, y + wing);
    ctx.quadraticCurveTo(x - 6 * s, y - 5 * s, x, y);
    ctx.quadraticCurveTo(x + 6 * s, y - 5 * s, x + 13 * s, y + wing);
    ctx.stroke();
    ctx.restore();
  }

  function drawSkyElements(ctx, w, h, u, cam, id) {
    if (!SKY_SCENES.has(id)) return;
    const { t, amp, tod, camNorm } = cam;
    const skyParallax = camNorm * 22 * u;

    if (tod === 'noite') {
      const stars = [[0.18, 0.09], [0.33, 0.14], [0.49, 0.07], [0.64, 0.13], [0.78, 0.08], [0.89, 0.15]];
      stars.forEach(([fx, fy], i) => {
        const a = 0.35 + 0.55 * Math.sin(t * 2.1 + i * 1.4);
        ctx.fillStyle = `rgba(254, 249, 195, ${a.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(w * fx + skyParallax * 0.4, h * fy, (2.6 + (i % 2) * 1.4) * u, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    const cloudCol = tod === 'noite'
      ? 'rgba(199, 210, 254, 0.16)'
      : (tod === 'tarde' ? 'rgba(255, 240, 220, 0.52)' : 'rgba(255, 255, 255, 0.56)');
    const span = w + 320 * u;
    [0.24, 0.62, 0.88].forEach((frac, i) => {
      const cx = wrapVal(frac * span + t * (9 + i * 2.5) * u * amp + skyParallax, span) - 160 * u;
      const cy = h * (0.08 + i * 0.045);
      drawSoftCloud(ctx, cx, cy, (0.72 + (i % 2) * 0.18) * u, cloudCol);
    });

    if (tod !== 'noite' && (id === 'parque' || id === 'escola' || id === 'pracinha')) {
      for (let i = 0; i < 3; i++) {
        const bx = wrapVal(w * (0.28 + i * 0.18) + t * (22 + i * 3) * u * amp + skyParallax, w + 180 * u) - 90 * u;
        const by = h * (0.11 + (i % 2) * 0.045) + Math.sin(t * 2 + i) * 4 * u * amp;
        drawDistantBird(ctx, bx, by, (0.75 + i * 0.08) * u, t * 5.2 + i * 1.1);
      }
    }
  }

  function drawSunbeamsAndMotes(ctx, w, h, u, cam, id) {
    if (cam.tod === 'noite') return;
    if (id !== 'sala_de_aula' && id !== 'floresta' && id !== 'parque') return;
    const { t, amp, tod } = cam;
    const alphaRay = (tod === 'tarde' ? 0.13 : 0.09) + Math.sin(t * 0.9) * 0.015 * amp;

    ctx.save();
    ctx.fillStyle = tod === 'tarde'
      ? `rgba(253, 186, 116, ${alphaRay.toFixed(3)})`
      : `rgba(254, 249, 195, ${alphaRay.toFixed(3)})`;
    const rays = id === 'sala_de_aula'
      ? [[0.78, 0.0, 0.25, 0.92, 0.16], [0.92, 0.02, 0.44, 0.95, 0.14]]
      : [[0.22, 0.0, 0.36, 0.85, 0.12], [0.56, 0.0, 0.72, 0.88, 0.14]];
    rays.forEach(([x0, y0, x1, y1, spread]) => {
      ctx.beginPath();
      ctx.moveTo(w * (x0 - spread * 0.35), h * y0);
      ctx.lineTo(w * (x0 + spread * 0.35), h * y0);
      ctx.lineTo(w * (x1 + spread), h * y1);
      ctx.lineTo(w * (x1 - spread), h * y1);
      ctx.closePath();
      ctx.fill();
    });

    // Gentle floating golden dust motes
    for (let i = 0; i < 10; i++) {
      const mx = w * (0.22 + ((i * 0.081 + Math.sin(t * 0.4 + i) * 0.03) % 0.68));
      const my = h * (0.18 + ((i * 0.073 + t * 0.018 * amp) % 0.62));
      const a = 0.28 + 0.25 * Math.sin(t * 1.9 + i * 1.7);
      ctx.fillStyle = `rgba(254, 240, 138, ${a.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(mx, my, (2.2 + (i % 3) * 0.8) * u, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawButterflies(ctx, w, h, u, cam, id) {
    if (cam.tod === 'noite') return;
    if (id !== 'parque' && id !== 'floresta' && id !== 'quintal' && id !== 'pracinha') return;
    const { t, amp } = cam;
    const specs = [
      { bx: 0.32, by: 0.44, rx: 0.06, ry: 0.04, col: '#f9a8d4', spd: 0.75, ph: 0.4 },
      { bx: 0.72, by: 0.48, rx: 0.07, ry: 0.035, col: '#fde68a', spd: 0.62, ph: 2.3 }
    ];
    specs.forEach(sp => {
      const x = w * (sp.bx + Math.sin(t * sp.spd + sp.ph) * sp.rx * amp);
      const y = h * (sp.by + Math.sin(t * sp.spd * 2 + sp.ph) * sp.ry * amp);
      const wing = 0.35 + 0.65 * Math.abs(Math.sin(t * 7.5 + sp.ph));
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.sin(t * sp.spd + sp.ph) * 0.22);
      ctx.fillStyle = sp.col;
      ctx.strokeStyle = 'rgba(68, 35, 79, 0.45)';
      ctx.lineWidth = Math.max(1.2, 1.5 * u);
      [-1, 1].forEach(dir => {
        ctx.beginPath();
        ctx.ellipse(dir * 6.5 * u * wing, -2 * u, 7.5 * u * wing, 5.2 * u, dir * 0.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(dir * 5 * u * wing, 4.5 * u, 5.2 * u * wing, 4 * u, -dir * 0.25, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.restore();
    });
  }

  function drawDriftingPetals(ctx, w, h, u, cam, id) {
    if (id !== 'parque' && id !== 'floresta' && id !== 'quintal' && id !== 'pracinha') return;
    const { t, amp } = cam;
    const isPetal = id === 'quintal' || id === 'pracinha';
    const colors = isPetal ? ['#f9a8d4', '#fbcfe8', '#fde68a'] : ['#bef264', '#86efac', '#fde68a'];
    const count = cam.amp < 0.5 ? 5 : 8;
    ctx.save();
    for (let i = 0; i < count; i++) {
      const fall = wrapVal(t * (20 + (i % 3) * 6) * u * amp + i * 115 * u, h + 60 * u) - 30 * u;
      const swayX = w * ((0.12 + i * 0.115) % 0.88) + Math.sin(t * 1.4 + i * 1.7) * 28 * u * amp;
      ctx.save();
      ctx.translate(swayX, fall);
      ctx.rotate(t * 1.2 + i);
      ctx.globalAlpha = 0.72;
      ctx.fillStyle = colors[i % colors.length];
      ctx.beginPath();
      ctx.ellipse(0, 0, 7.5 * u, 4.2 * u, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  function drawNightGlows(ctx, rect, w, h, cam, id) {
    if (cam.tod !== 'noite' || !rect) return;
    const lights = {
      sala_de_aula: [{ fx: 0.78, fy: 0.15, rx: 0.28, a: 0.34, col: '254, 240, 138' }],
      escola:       [{ fx: 0.56, fy: 0.26, rx: 0.14, a: 0.32, col: '253, 224, 71' }, { fx: 0.70, fy: 0.24, rx: 0.14, a: 0.32, col: '253, 224, 71' }, { fx: 0.91, fy: 0.22, rx: 0.14, a: 0.30, col: '253, 224, 71' }],
      quintal:      [{ fx: 0.05, fy: 0.20, rx: 0.18, a: 0.36, col: '253, 224, 71' }],
      pracinha:     [{ fx: 0.937, fy: 0.205, rx: 0.22, a: 0.55, col: '254, 240, 138' }, { fx: 0.26, fy: 0.35, rx: 0.12, a: 0.28, col: '253, 224, 71' }, { fx: 0.67, fy: 0.39, rx: 0.10, a: 0.26, col: '253, 224, 71' }]
    };
    const spots = lights[id];
    if (!spots) return;
    ctx.save();
    spots.forEach(sp => {
      const gx = rect.x + sp.fx * rect.w;
      const gy = rect.y + sp.fy * rect.h;
      const rad = sp.rx * rect.w;
      const g = ctx.createRadialGradient(gx, gy, rad * 0.05, gx, gy, rad);
      g.addColorStop(0, `rgba(${sp.col}, ${sp.a})`);
      g.addColorStop(0.5, `rgba(${sp.col}, ${(sp.a * 0.45).toFixed(2)})`);
      g.addColorStop(1, `rgba(${sp.col}, 0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(gx, gy, rad, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  }

  function applyAtmosphereTint(ctx, w, h, tod, frontWeight = 1) {
    if (tod === 'tarde') {
      ctx.save();
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, `rgba(251, 146, 60, ${(0.16 * frontWeight).toFixed(3)})`);
      g.addColorStop(1, `rgba(253, 186, 116, ${(0.08 * frontWeight).toFixed(3)})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    } else if (tod === 'noite') {
      ctx.save();
      ctx.fillStyle = `rgba(15, 23, 56, ${(0.45 * frontWeight).toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }
  }

  function drawBehindFefo(ctx, geom, id, scenState) {
    const { w, h } = geom;
    const u = Math.max(0.5, h / 1080);
    const cam = getCamState(scenState);
    const cache = layerCache[id];

    drawFallbackBackdrop(ctx, w, h, cam.tod);
    if (!cache) return;

    // Layer 1: Background (slowest parallax)
    drawLayerCover(ctx, cache['01_fundo'], w, h, cam.camNorm * 0.28, 0, 0);

    // Living sky elements between Layer 1 (01_fundo) & Layer 2 (02_meio)
    drawSkyElements(ctx, w, h, u, cam, id);

    // Layer 2: Midground stage with cut sky/window & clean ground behind foreground
    const midRect = drawLayerCover(ctx, cache['02_meio'], w, h, cam.camNorm * 0.62, 0, 0);

    // Atmosphere tint + warm window/lamp glows at night
    applyAtmosphereTint(ctx, w, h, cam.tod, 1.0);
    drawNightGlows(ctx, midRect, w, h, cam, id);

    // Subtle atmospheric sunbeams, butterflies & petals behind FEFO
    drawSunbeamsAndMotes(ctx, w, h, u, cam, id);
    drawButterflies(ctx, w, h, u, cam, id);
    drawDriftingPetals(ctx, w, h, u, cam, id);
  }

  function drawInFrontOfFefo(ctx, geom, id, scenState) {
    const { w, h } = geom;
    const u = Math.max(0.5, h / 1080);
    const cam = getCamState(scenState);
    const cache = layerCache[id];
    if (!cache) return;

    const isFoliage = FOLIAGE_FRONT_SCENES.has(id);
    const swayX = isFoliage ? Math.sin(cam.t * 1.45) * 4.2 * u * cam.amp : 0;
    const swayY = isFoliage ? Math.cos(cam.t * 1.15) * 1.8 * u * cam.amp : 0;

    // Layer 3: Foreground depth framing in front of FEFO (fastest parallax)
    drawLayerCover(ctx, cache['03_frente'], w, h, cam.camNorm * 1.0, swayX, swayY);

    // Subtle twilight/night blend matching the rest of the scene
    applyAtmosphereTint(ctx, w, h, cam.tod, 0.72);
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
