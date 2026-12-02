// FEFO Estúdio de Clipes — Motor de Cenários em 3 Camadas, Luz Contínua & Transições
(function (global) {
  'use strict';

  const SCENARIOS = [
    { id: 'quarto_ninar', icon: '🛏️', name: 'Quarto Aconchegante', kind: 'procedural' },
    { id: 'ceu_sonhos',   icon: '🌌', name: 'Céu de Sonhos',       kind: 'procedural' },
    { id: 'parque',       icon: '🌳', name: 'Parque',              kind: 'layers' },
    { id: 'floresta',     icon: '🌲', name: 'Floresta',            kind: 'layers' },
    { id: 'escola',       icon: '🏫', name: 'Escola',              kind: 'layers' },
    { id: 'sala_de_aula', icon: '🖍️', name: 'Sala de Aula',        kind: 'layers' },
    { id: 'quintal',      icon: '🏡', name: 'Quintal',             kind: 'layers' },
    { id: 'pracinha',     icon: '🏘️', name: 'Pracinha',            kind: 'layers' }
  ];

  const EXTRA_BACKGROUNDS = [
    { id: 'stage',       icon: '✨', name: 'Palco Galáxia' },
    { id: 'transparent', icon: '🏁', name: 'Transparente (Alpha)' },
    { id: 'chroma',      icon: '🟩', name: 'Chroma Verde (#00FF00)' },
    { id: 'white',       icon: '⬜', name: 'Branco (#FFFFFF)' }
  ];

  const FOLIAGE_FRONT_SCENES = new Set(['parque', 'floresta', 'quintal', 'pracinha']);
  const SKY_SCENES = new Set(['parque', 'floresta', 'escola', 'quintal', 'pracinha']);

  const layerCache = {};
  SCENARIOS.filter(s => s.kind === 'layers').forEach(sc => {
    layerCache[sc.id] = {};
    ['01_fundo', '02_meio', '03_frente'].forEach(layer => {
      const img = new Image();
      img.src = `../animacao/assets/cenarios/${sc.id}/${layer}.webp`;
      layerCache[sc.id][layer] = img;
    });
  });

  function isReady(img) {
    return Boolean(img && img.complete && img.naturalWidth > 0);
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : (v > hi ? hi : v);
  }

  function lerp(a, b, t) {
    return a + (b - a) * clamp(t, 0, 1);
  }

  function lerpColor(c1, c2, t) {
    const k = clamp(t, 0, 1);
    const r = Math.round(lerp(c1[0], c2[0], k));
    const g = Math.round(lerp(c1[1], c2[1], k));
    const b = Math.round(lerp(c1[2], c2[2], k));
    return `rgb(${r}, ${g}, ${b})`;
  }

  function wrapVal(val, period) {
    return ((val % period) + period) % period;
  }

  function isWorldScenario(id) {
    return SCENARIOS.some(s => s.id === id);
  }

  function getCamState(state) {
    const t = state.time || 0;
    const walk = state.walkScroll || 0;
    const amp = state.calmMotion ? 0.35 : 1.0;
    const todVal = clamp(state.todValue != null ? state.todValue : 0, 0, 1);
    const rawCam = Math.sin(walk * 0.65) * 0.72 + Math.sin(t * 0.22) * 0.18 * amp;
    return {
      t,
      amp,
      todVal,
      isNight: todVal >= 0.68,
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

  // Gradiente contínuo Dia (0) -> Tarde (0.5) -> Noite (1.0)
  function getSkyPalette(todVal) {
    if (todVal <= 0.5) {
      const k = todVal / 0.5;
      return {
        top: lerpColor([135, 206, 250], [251, 146, 60], k),
        bot: lerpColor([224, 242, 254], [254, 215, 170], k)
      };
    }
    const k = (todVal - 0.5) / 0.5;
    return {
      top: lerpColor([251, 146, 60], [15, 23, 66], k),
      bot: lerpColor([254, 215, 170], [49, 46, 129], k)
    };
  }

  function drawFallbackBackdrop(ctx, w, h, todVal) {
    const pal = getSkyPalette(todVal);
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, pal.top);
    g.addColorStop(1, pal.bot);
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
    const { t, amp, todVal, camNorm } = cam;
    const skyParallax = camNorm * 22 * u;
    const nightAlpha = clamp((todVal - 0.52) / 0.35, 0, 1);

    if (nightAlpha > 0.02) {
      const stars = [[0.18, 0.09], [0.33, 0.14], [0.49, 0.07], [0.64, 0.13], [0.78, 0.08], [0.89, 0.15]];
      stars.forEach(([fx, fy], i) => {
        const a = (0.35 + 0.55 * Math.sin(t * 2.1 + i * 1.4)) * nightAlpha;
        ctx.fillStyle = `rgba(254, 249, 195, ${a.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(w * fx + skyParallax * 0.4, h * fy, (2.6 + (i % 2) * 1.4) * u, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    const cloudAlpha = lerp(0.56, 0.16, todVal);
    const cloudCol = todVal > 0.65
      ? `rgba(199, 210, 254, ${cloudAlpha.toFixed(2)})`
      : (todVal > 0.3 ? `rgba(255, 240, 220, ${cloudAlpha.toFixed(2)})` : `rgba(255, 255, 255, ${cloudAlpha.toFixed(2)})`);
    const span = w + 320 * u;
    [0.24, 0.62, 0.88].forEach((frac, i) => {
      const cx = wrapVal(frac * span + t * (9 + i * 2.5) * u * amp + skyParallax, span) - 160 * u;
      const cy = h * (0.08 + i * 0.045);
      drawSoftCloud(ctx, cx, cy, (0.72 + (i % 2) * 0.18) * u, cloudCol);
    });

    if (todVal < 0.72 && (id === 'parque' || id === 'escola' || id === 'pracinha')) {
      for (let i = 0; i < 3; i++) {
        const bx = wrapVal(w * (0.28 + i * 0.18) + t * (22 + i * 3) * u * amp + skyParallax, w + 180 * u) - 90 * u;
        const by = h * (0.11 + (i % 2) * 0.045) + Math.sin(t * 2 + i) * 4 * u * amp;
        drawDistantBird(ctx, bx, by, (0.75 + i * 0.08) * u, t * 5.2 + i * 1.1);
      }
    }
  }

  function drawSunbeamsAndMotes(ctx, w, h, u, cam, id) {
    if (cam.todVal > 0.72) return;
    if (id !== 'sala_de_aula' && id !== 'floresta' && id !== 'parque') return;
    const { t, amp, todVal } = cam;
    const fadeDay = clamp(1 - (todVal - 0.5) / 0.25, 0, 1);
    const alphaRay = ((todVal > 0.3 ? 0.13 : 0.09) + Math.sin(t * 0.9) * 0.015 * amp) * fadeDay;

    ctx.save();
    ctx.fillStyle = todVal > 0.3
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

    for (let i = 0; i < 10; i++) {
      const mx = w * (0.22 + ((i * 0.081 + Math.sin(t * 0.4 + i) * 0.03) % 0.68));
      const my = h * (0.18 + ((i * 0.073 + t * 0.018 * amp) % 0.62));
      const a = (0.28 + 0.25 * Math.sin(t * 1.9 + i * 1.7)) * fadeDay;
      ctx.fillStyle = `rgba(254, 240, 138, ${a.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(mx, my, (2.2 + (i % 3) * 0.8) * u, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawButterflies(ctx, w, h, u, cam, id) {
    if (cam.todVal > 0.72) return;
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
    const nightAlpha = clamp((cam.todVal - 0.55) / 0.35, 0, 1);
    if (nightAlpha <= 0.02 || !rect) return;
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
      const a = sp.a * nightAlpha;
      const g = ctx.createRadialGradient(gx, gy, rad * 0.05, gx, gy, rad);
      g.addColorStop(0, `rgba(${sp.col}, ${a.toFixed(3)})`);
      g.addColorStop(0.5, `rgba(${sp.col}, ${(a * 0.45).toFixed(3)})`);
      g.addColorStop(1, `rgba(${sp.col}, 0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(gx, gy, rad, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  }

  function applyAtmosphereTint(ctx, w, h, todVal, frontWeight) {
    const fw = frontWeight == null ? 1 : frontWeight;
    // Tarde: pico em todVal = 0.5
    const sunsetWeight = Math.max(0, 1 - Math.abs(todVal - 0.5) * 2.2);
    if (sunsetWeight > 0.01) {
      ctx.save();
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, `rgba(251, 146, 60, ${(0.18 * sunsetWeight * fw).toFixed(3)})`);
      g.addColorStop(1, `rgba(253, 186, 116, ${(0.09 * sunsetWeight * fw).toFixed(3)})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }
    // Noite: cresce de 0.5 -> 1.0
    const nightWeight = clamp((todVal - 0.45) / 0.55, 0, 1);
    if (nightWeight > 0.01) {
      ctx.save();
      ctx.fillStyle = `rgba(15, 23, 56, ${(0.45 * nightWeight * fw).toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }
  }

  // CENÁRIO PROCEDURAL 1: QUARTO ACONCHEGANTE (3 camadas com janela animada Sol -> Lua/Estrelas)
  function drawQuartoBehind(ctx, w, h, u, cam) {
    const { t, amp, todVal, camNorm } = cam;
    const bgShift = camNorm * 16 * u;
    const midShift = camNorm * 32 * u;

    // 1. Parede + Piso
    const wallTop = lerpColor([254, 243, 199], [46, 36, 79], todVal);
    const wallBot = lerpColor([253, 230, 138], [30, 27, 65], todVal);
    const wg = ctx.createLinearGradient(0, 0, 0, h * 0.78);
    wg.addColorStop(0, wallTop);
    wg.addColorStop(1, wallBot);
    ctx.fillStyle = wg;
    ctx.fillRect(0, 0, w, h);

    // Piso madeira suave
    const floorCol = lerpColor([231, 194, 150], [45, 34, 62], todVal);
    ctx.fillStyle = floorCol;
    ctx.fillRect(0, h * 0.74, w, h * 0.26);
    ctx.fillStyle = lerpColor([217, 173, 124], [34, 24, 49], todVal);
    ctx.fillRect(0, h * 0.74, w, 6 * u);

    // Tapete macio central
    ctx.save();
    ctx.fillStyle = lerpColor([249, 168, 212], [91, 61, 128], todVal);
    ctx.beginPath();
    ctx.ellipse(w * 0.5 + midShift * 0.6, h * 0.87, w * 0.34, h * 0.09, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = lerpColor([253, 242, 248], [167, 139, 250], todVal);
    ctx.lineWidth = 4 * u;
    ctx.stroke();
    ctx.restore();

    // 2. Janela grande à esquerda/centro (camada 1: céu dinâmico dentro da janela)
    const winX = w * 0.14 + bgShift;
    const winY = h * 0.11;
    const winW = w * 0.36;
    const winH = h * 0.42;
    const winR = 26 * u;

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(winX, winY, winW, winH, winR);
    ctx.clip();

    const pal = getSkyPalette(todVal);
    const sg = ctx.createLinearGradient(0, winY, 0, winY + winH);
    sg.addColorStop(0, pal.top);
    sg.addColorStop(1, pal.bot);
    ctx.fillStyle = sg;
    ctx.fillRect(winX, winY, winW, winH);

    // Sol descendo conforme todVal sobe
    if (todVal < 0.72) {
      const sunAlpha = clamp(1 - (todVal - 0.35) / 0.35, 0, 1);
      const sunY = lerp(winY + winH * 0.26, winY + winH * 0.96, clamp(todVal / 0.7, 0, 1));
      const sunX = winX + winW * 0.32;
      ctx.fillStyle = `rgba(253, 224, 71, ${sunAlpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(sunX, sunY, 36 * u, 0, Math.PI * 2);
      ctx.fill();
    }

    // Estrelas e Lua surgindo à noite
    const nightAlpha = clamp((todVal - 0.48) / 0.38, 0, 1);
    if (nightAlpha > 0.02) {
      const winStars = [[0.18, 0.22], [0.42, 0.16], [0.58, 0.32], [0.80, 0.18], [0.28, 0.52], [0.68, 0.56]];
      winStars.forEach(([fx, fy], idx) => {
        const tw = (0.45 + 0.55 * Math.sin(t * 2.4 + idx * 1.3)) * nightAlpha;
        ctx.fillStyle = `rgba(254, 249, 195, ${tw.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(winX + winW * fx, winY + winH * fy, (2.8 + (idx % 2) * 1.5) * u, 0, Math.PI * 2);
        ctx.fill();
      });
      // Lua crescente
      const moonY = lerp(winY + winH * 0.9, winY + winH * 0.30, nightAlpha);
      const moonX = winX + winW * 0.72;
      ctx.save();
      ctx.globalAlpha = nightAlpha;
      ctx.fillStyle = '#fef08a';
      ctx.shadowColor = '#fef08a';
      ctx.shadowBlur = 22 * u;
      ctx.beginPath();
      ctx.arc(moonX, moonY, 32 * u, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Nuvens suaves passando pela janela
    const clX = winX + wrapVal(t * 14 * u * amp, winW + 140 * u) - 70 * u;
    drawSoftCloud(ctx, clX, winY + winH * 0.62, 0.45 * u, `rgba(255,255,255,${lerp(0.55, 0.16, todVal).toFixed(2)})`);

    // Montanhas distantes na base da janela
    ctx.fillStyle = lerpColor([134, 239, 172], [30, 41, 82], todVal);
    ctx.beginPath();
    ctx.moveTo(winX, winY + winH);
    ctx.quadraticCurveTo(winX + winW * 0.3, winY + winH * 0.72, winX + winW * 0.6, winY + winH * 0.85);
    ctx.quadraticCurveTo(winX + winW * 0.85, winY + winH * 0.76, winX + winW, winY + winH * 0.9);
    ctx.lineTo(winX + winW, winY + winH);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Moldura da janela
    ctx.save();
    ctx.strokeStyle = lerpColor([255, 255, 255], [76, 59, 114], todVal);
    ctx.lineWidth = 10 * u;
    ctx.beginPath();
    ctx.roundRect(winX, winY, winW, winH, winR);
    ctx.stroke();
    ctx.lineWidth = 6 * u;
    ctx.beginPath();
    ctx.moveTo(winX + winW * 0.5, winY);
    ctx.lineTo(winX + winW * 0.5, winY + winH);
    ctx.moveTo(winX, winY + winH * 0.55);
    ctx.lineTo(winX + winW, winY + winH * 0.55);
    ctx.stroke();
    ctx.restore();

    // Feixe de luar entrando pela janela à noite
    if (nightAlpha > 0.05) {
      ctx.save();
      ctx.fillStyle = `rgba(191, 219, 254, ${(0.09 * nightAlpha).toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(winX, winY + winH);
      ctx.lineTo(winX + winW, winY + winH);
      ctx.lineTo(winX + winW * 1.25, h * 0.88);
      ctx.lineTo(winX - winW * 0.1, h * 0.88);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // 3. Quadro decorativo + Prateleira à direita (camada 2)
    const shelfX = w * 0.62 + midShift * 0.8;
    const shelfY = h * 0.28;
    ctx.save();
    ctx.fillStyle = lerpColor([221, 214, 254], [67, 56, 110], todVal);
    ctx.strokeStyle = lerpColor([167, 139, 250], [109, 90, 165], todVal);
    ctx.lineWidth = 5 * u;
    ctx.beginPath();
    ctx.roundRect(shelfX, h * 0.14, w * 0.13, h * 0.11, 14 * u);
    ctx.fill();
    ctx.stroke();
    // Estrelinha no quadro
    ctx.fillStyle = '#fde68a';
    ctx.beginPath();
    ctx.arc(shelfX + w * 0.065, h * 0.195, 16 * u, 0, Math.PI * 2);
    ctx.fill();

    // Criado-mudo + Abajur acolhedor à direita
    const lampX = w * 0.86 + midShift;
    const lampY = h * 0.61;
    ctx.fillStyle = lerpColor([217, 173, 124], [68, 51, 88], todVal);
    ctx.beginPath();
    ctx.roundRect(lampX - 52 * u, h * 0.63, 104 * u, h * 0.13, 12 * u);
    ctx.fill();

    // Brilho quente do abajur crescendo à noite
    const lampGlow = 0.25 + 0.65 * todVal;
    const lg = ctx.createRadialGradient(lampX, lampY - 46 * u, 10 * u, lampX, lampY - 46 * u, 210 * u);
    lg.addColorStop(0, `rgba(254, 240, 138, ${(0.52 * lampGlow).toFixed(2)})`);
    lg.addColorStop(1, 'rgba(254, 240, 138, 0)');
    ctx.fillStyle = lg;
    ctx.beginPath();
    ctx.arc(lampX, lampY - 46 * u, 210 * u, 0, Math.PI * 2);
    ctx.fill();

    // Base e cúpula do abajur
    ctx.fillStyle = '#c084fc';
    ctx.fillRect(lampX - 7 * u, lampY - 26 * u, 14 * u, 28 * u);
    ctx.fillStyle = lerpColor([254, 240, 138], [253, 224, 71], todVal);
    ctx.beginPath();
    ctx.moveTo(lampX - 36 * u, lampY - 24 * u);
    ctx.lineTo(lampX + 36 * u, lampY - 24 * u);
    ctx.lineTo(lampX + 24 * u, lampY - 68 * u);
    ctx.lineTo(lampX - 24 * u, lampY - 68 * u);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawQuartoFront(ctx, w, h, u, cam) {
    const sway = Math.sin(cam.t * 1.1) * 4 * u * cam.amp;
    const shift = cam.camNorm * 40 * u;
    // Cortinas translúcidas nas bordas laterais dando profundidade 3D
    ctx.save();
    ctx.fillStyle = `rgba(244, 180, 212, ${lerp(0.28, 0.18, cam.todVal).toFixed(2)})`;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(w * 0.08 + shift * 0.3 + sway, 0);
    ctx.quadraticCurveTo(w * 0.05 + sway, h * 0.5, w * 0.09 + sway * 1.4, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(w, 0);
    ctx.lineTo(w * 0.93 + shift * 0.3 - sway, 0);
    ctx.quadraticCurveTo(w * 0.96 - sway, h * 0.5, w * 0.92 - sway * 1.4, h);
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // CENÁRIO PROCEDURAL 2: CÉU DE SONHOS ("No céu tem lua, no mar tem luz")
  function drawCeuSonhosBehind(ctx, w, h, u, cam) {
    const { t, amp, camNorm } = cam;
    const px = camNorm * 24 * u;

    // Céu índigo -> azul meia-noite
    const sg = ctx.createLinearGradient(0, 0, 0, h * 0.72);
    sg.addColorStop(0, '#0f172a');
    sg.addColorStop(0.55, '#1e1b4b');
    sg.addColorStop(1, '#1d4ed8');
    ctx.fillStyle = sg;
    ctx.fillRect(0, 0, w, h);

    // Estrelas cintilantes
    for (let i = 0; i < 38; i++) {
      const sx = w * (((i * 0.173) % 0.96) + 0.02) + px * (0.2 + (i % 3) * 0.15);
      const sy = h * (((i * 0.137) % 0.62) + 0.04);
      const tw = 0.3 + 0.7 * Math.abs(Math.sin(t * 1.8 + i * 0.9));
      ctx.fillStyle = `rgba(254, 249, 195, ${tw.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, (1.8 + (i % 3) * 1.2) * u, 0, Math.PI * 2);
      ctx.fill();
    }

    // Nuvens oníricas suaves
    const span = w + 380 * u;
    [0.18, 0.52, 0.84].forEach((f, i) => {
      const cx = wrapVal(f * span + t * (10 + i * 3) * u * amp + px, span) - 180 * u;
      drawSoftCloud(ctx, cx, h * (0.22 + i * 0.09), (0.85 + i * 0.12) * u, 'rgba(199, 210, 254, 0.16)');
    });

    // Mar sereno iluminado ("no mar tem luz")
    const seaY = h * 0.68;
    const seaGrad = ctx.createLinearGradient(0, seaY, 0, h);
    seaGrad.addColorStop(0, '#1e3a8a');
    seaGrad.addColorStop(0.5, '#1d4ed8');
    seaGrad.addColorStop(1, '#0f172a');
    ctx.fillStyle = seaGrad;
    ctx.fillRect(0, seaY, w, h - seaY);

    // Reflexos de luz na água
    ctx.save();
    for (let i = 0; i < 12; i++) {
      const ry = seaY + (i + 0.6) * ((h - seaY) / 13);
      const rw = (160 - i * 8 + Math.sin(t * 2 + i) * 24) * u;
      const rx = w * 0.68 + px * 0.5 + Math.sin(t * 1.5 + i * 0.7) * 12 * u;
      ctx.fillStyle = `rgba(186, 230, 253, ${(0.28 - i * 0.015).toFixed(2)})`;
      ctx.beginPath();
      ctx.roundRect(rx - rw / 2, ry, rw, 5 * u, 3 * u);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawBehind(ctx, geom, id, state) {
    const { w, h } = geom;
    const u = Math.max(0.5, h / 1080);
    const cam = getCamState(state);

    if (id === 'quarto_ninar') {
      drawQuartoBehind(ctx, w, h, u, cam);
      return;
    }
    if (id === 'ceu_sonhos') {
      drawCeuSonhosBehind(ctx, w, h, u, cam);
      return;
    }

    const cache = layerCache[id];
    drawFallbackBackdrop(ctx, w, h, cam.todVal);
    if (!cache) return;

    drawLayerCover(ctx, cache['01_fundo'], w, h, cam.camNorm * 0.28, 0, 0);
    drawSkyElements(ctx, w, h, u, cam, id);
    const midRect = drawLayerCover(ctx, cache['02_meio'], w, h, cam.camNorm * 0.62, 0, 0);

    applyAtmosphereTint(ctx, w, h, cam.todVal, 1.0);
    drawNightGlows(ctx, midRect, w, h, cam, id);
    drawSunbeamsAndMotes(ctx, w, h, u, cam, id);
    drawButterflies(ctx, w, h, u, cam, id);
    drawDriftingPetals(ctx, w, h, u, cam, id);
  }

  function drawFront(ctx, geom, id, state) {
    const { w, h } = geom;
    const u = Math.max(0.5, h / 1080);
    const cam = getCamState(state);

    if (id === 'quarto_ninar') {
      drawQuartoFront(ctx, w, h, u, cam);
      return;
    }
    if (id === 'ceu_sonhos') return;

    const cache = layerCache[id];
    if (!cache) return;

    const isFoliage = FOLIAGE_FRONT_SCENES.has(id);
    const swayX = isFoliage ? Math.sin(cam.t * 1.45) * 4.2 * u * cam.amp : 0;
    const swayY = isFoliage ? Math.cos(cam.t * 1.15) * 1.8 * u * cam.amp : 0;

    drawLayerCover(ctx, cache['03_frente'], w, h, cam.camNorm * 1.0, swayX, swayY);
    applyAtmosphereTint(ctx, w, h, cam.todVal, 0.72);
  }

  function drawTransitionOverlay(ctx, w, h, type, progress) {
    // progress: 0 = totalmente visível (sem overlay), 1 = totalmente coberto (escuro)
    const p = clamp(progress, 0, 1);
    if (p <= 0.005 || !type || type === 'cut') return;

    if (type === 'fade') {
      ctx.save();
      ctx.fillStyle = `rgba(9, 14, 26, ${p.toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
      return;
    }

    if (type === 'iris') {
      const maxR = Math.hypot(w, h) * 0.56;
      const r = Math.max(0, maxR * (1 - p));
      ctx.save();
      ctx.fillStyle = '#090e1a';
      ctx.beginPath();
      ctx.rect(0, 0, w, h);
      ctx.arc(w / 2, h / 2, r, 0, Math.PI * 2, true);
      ctx.fill('evenodd');
      ctx.restore();
    }
  }

  global.FefoStudioScenarios = {
    SCENARIOS,
    EXTRA_BACKGROUNDS,
    isWorldScenario,
    drawBehind,
    drawFront,
    drawTransitionOverlay
  };
})(window);
