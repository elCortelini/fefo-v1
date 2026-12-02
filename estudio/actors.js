// FEFO Estúdio de Clipes — Motor Multi-Personagens (FEFO Rig + Crianças + Props + Partículas Determinísticas)
(function (global) {
  'use strict';

  const PIVOTS = {
    pata_dianteira_direita:  { x: 1074 / 3840, y: 2450 / 3840 },
    pata_traseira_direita:   { x: 1734 / 3840, y: 2536 / 3840 },
    rabo:                    { x: 2812 / 3840, y: 2296 / 3840 },
    corpo:                   { x: 2146 / 3840, y: 2260 / 3840 },
    pata_traseira_esquerda:  { x: 2674 / 3840, y: 2406 / 3840 },
    orelha_direita:          { x: 1020 / 3840, y:  840 / 3840 },
    visor_face:              { x: 1374 / 3840, y: 1496 / 3840 },
    cabeca:                  { x: 1904 / 3840, y: 2092 / 3840 },
    pata_dianteira_esquerda: { x: 1974 / 3840, y: 2480 / 3840 },
    orelha_esquerda:         { x: 2008 / 3840, y:  940 / 3840 }
  };
  const WAVE_PAW_PIVOT = { x: 2063 / 3840, y: 2381 / 3840 };

  const PART_KEYS = Object.keys(PIVOTS);
  const VARIATION_KEYS = [
    'pata_dianteira_esquerda_acenando',
    'pata_traseira_esquerda_sentada',
    'pata_traseira_direita_sentada',
    'pata_dianteira_esquerda_deitada',
    'pata_dianteira_direita_deitada'
  ];

  const MOVEMENTS = [
    { id: 'bounce',    icon: '🎵', name: 'Dança Musical' },
    { id: 'waddle',    icon: '🐾', name: 'Caminhando' },
    { id: 'sit',       icon: '🐱', name: 'Sentado' },
    { id: 'wave',      icon: '👋', name: 'Acenando' },
    { id: 'jump',      icon: '🚀', name: 'Pulo de Alegria' },
    { id: 'curious',   icon: '🤔', name: 'Curioso' },
    { id: 'sleep',     icon: '😴', name: 'Deitado / Dormindo' },
    { id: 'sing',      icon: '🎤', name: 'Cantando' },
    { id: 'celebrate', icon: '🎉', name: 'Comemorando' },
    { id: 'love',      icon: '💖', name: 'Carinho' }
  ];

  const EXPRESSIONS_FALLBACK = [
    { id: 1,  arquivo: '01_feliz_normal.png',          nome: 'Feliz / Padrão' },
    { id: 2,  arquivo: '02_calmo_olhos_fechados.png',  nome: 'Calmo / Contente' },
    { id: 3,  arquivo: '03_sorrindo_alegre.png',       nome: 'Sorrindo Alegre' },
    { id: 4,  arquivo: '04_piscadela_suave.png',       nome: 'Piscadela Suave' },
    { id: 5,  arquivo: '05_piscadela_lingua.png',      nome: 'Piscadela Travessa' },
    { id: 6,  arquivo: '06_bravo_emburrado.png',       nome: 'Bravo / Emburrado' },
    { id: 7,  arquivo: '07_muito_bravo_rugindo.png',   nome: 'Muito Bravo / Rugindo' },
    { id: 8,  arquivo: '08_triste_chorando.png',       nome: 'Triste / Chorando' },
    { id: 9,  arquivo: '09_muito_feliz_bochechas.png', nome: 'Muito Feliz / Bochechas' },
    { id: 10, arquivo: '10_dormindo_zzz.png',          nome: 'Dormindo / Soneca' },
    { id: 11, arquivo: '11_rindo_gargalhando.png',     nome: 'Rindo / Gargalhando' },
    { id: 12, arquivo: '12_cantando_musica.png',       nome: 'Cantando / Música' },
    { id: 13, arquivo: '13_curioso_dentinho.png',      nome: 'Curioso / Dentinho' },
    { id: 14, arquivo: '14_apaixonado_coracoes.png',   nome: 'Apaixonado / Corações' },
    { id: 15, arquivo: '15_tonto_espiral.png',         nome: 'Tonto / Espiral' },
    { id: 16, arquivo: '16_falando_suave.png',         nome: 'Falando (Suave)' },
    { id: 17, arquivo: '17_falando_aberto.png',        nome: 'Falando (Aberto)' }
  ];

  const BUILTIN_ACTORS = [
    {
      id: 'crianca_piloto',
      name: '👧 Criança (Piloto)',
      poses: [
        { id: 'cama_acordada',  name: 'Na Caminha (Acordada)' },
        { id: 'cama_sonolenta', name: 'Na Caminha (Sonolenta)' },
        { id: 'cama_dormindo',  name: 'Na Caminha (Dormindo)' },
        { id: 'em_pe_acenando', name: 'De Pé (Acenando)' },
        { id: 'em_pe_dancando', name: 'De Pé (Dançando)' }
      ]
    }
  ];

  const BUILTIN_PROPS = [
    { id: 'lua_cheia',            icon: '🌙', name: 'Lua Cheia Brilhante' },
    { id: 'nuvem_sonho_estrelas', icon: '💭', name: 'Nuvem de Sonho (Estrelas)' },
    { id: 'nuvem_sonho_sol',      icon: '☀️', name: 'Nuvem de Sonho (Sol)' },
    { id: 'notas_flutuantes',     icon: '🎵', name: 'Notas Musicais' },
    { id: 'logo_fefo',            icon: '✨', name: 'Assinatura / Logo FEFO' }
  ];

  const partImages = {};
  const partVariations = {};
  const exprImages = {};
  const customImageCache = {};
  let exprList = EXPRESSIONS_FALLBACK.slice();
  let loadCallback = null;
  let loadedCount = 0;
  let totalAssetsToLoad = PART_KEYS.length + VARIATION_KEYS.length + EXPRESSIONS_FALLBACK.length;

  function notifyLoad() {
    loadedCount++;
    if (typeof loadCallback === 'function') {
      loadCallback(loadedCount, totalAssetsToLoad);
    }
  }

  async function initAssets(onProgress) {
    loadCallback = onProgress;
    PART_KEYS.forEach(key => {
      const img = new Image();
      img.onload = notifyLoad;
      img.onerror = notifyLoad;
      img.src = `../animacao/assets/pecas/${key}.png`;
      partImages[key] = img;
    });
    VARIATION_KEYS.forEach(vKey => {
      const img = new Image();
      img.onload = notifyLoad;
      img.onerror = notifyLoad;
      img.src = `../animacao/assets/pecas/variacoes/${vKey}.png`;
      partVariations[vKey] = img;
    });
    try {
      const resp = await fetch('../animacao/assets/expressoes/manifest.json');
      if (resp.ok) {
        exprList = await resp.json();
      }
    } catch (e) {}
    totalAssetsToLoad = PART_KEYS.length + VARIATION_KEYS.length + exprList.length;
    exprList.forEach(item => {
      const img = new Image();
      img.onload = notifyLoad;
      img.onerror = notifyLoad;
      img.src = `../animacao/assets/expressoes/${item.arquivo}`;
      exprImages[item.id] = img;
    });
  }

  function getCachedImage(dataUrl) {
    if (!dataUrl) return null;
    if (!customImageCache[dataUrl]) {
      const img = new Image();
      img.src = dataUrl;
      customImageCache[dataUrl] = img;
    }
    const img = customImageCache[dataUrl];
    return (img && img.complete && img.naturalWidth > 0) ? img : null;
  }

  function computePoseAt(mode, t, bpm, calmMotion) {
    const safeBpm = bpm || 125;
    const beatPhase = t * (safeBpm / 60) * 2 * Math.PI;
    const scaledTime = t * (safeBpm / 125);
    const amp = calmMotion ? 0.35 : 1.0;

    const p = {
      rootY: 0, rootScaleX: 1, rootScaleY: 1, rootRot: 0,
      headRot: 0, legFLRot: 0, legFRRot: 0, legRLRot: 0, legRRRot: 0,
      tailRot: 0, earLRot: 0, earRRot: 0, shadowScale: 1
    };

    if (mode === 'bounce') {
      const cycle = Math.sin(beatPhase);
      if (cycle < 0) {
        const sq = Math.abs(cycle) * 0.12 * amp;
        p.rootScaleY = 1 - sq; p.rootScaleX = 1 + sq * 0.7;
        p.rootY = Math.abs(cycle) * 12 * amp; p.shadowScale = 1 + sq * 1.5;
      } else {
        const stf = cycle * 0.08 * amp;
        p.rootScaleY = 1 + stf; p.rootScaleX = 1 - stf * 0.4;
        p.rootY = -cycle * 22 * amp; p.shadowScale = Math.max(0.65, 1 - cycle * 0.35 * amp);
      }
      p.headRot = Math.sin(beatPhase - 0.4) * 5 * amp;
      p.tailRot = Math.sin(beatPhase - 0.7) * 14 * amp;
      p.earLRot = Math.sin(beatPhase - 0.8) * 8 * amp;
      p.earRRot = -Math.sin(beatPhase - 0.8) * 6 * amp;
      p.legFLRot = Math.sin(beatPhase) * 4 * amp;
      p.legFRRot = -Math.sin(beatPhase) * 4 * amp;
      p.legRLRot = Math.sin(beatPhase) * 3 * amp;
      p.legRRRot = -Math.sin(beatPhase) * 3 * amp;
    } else if (mode === 'waddle') {
      const walk = Math.sin(beatPhase * 0.85);
      p.rootRot = walk * 4.5 * amp; p.rootY = Math.abs(walk) * -8 * amp;
      p.legFLRot = walk * 22 * amp; p.legRRRot = -walk * 18 * amp;
      p.legFRRot = -walk * 22 * amp; p.legRLRot = walk * 18 * amp;
      p.headRot = -walk * 4 * amp; p.tailRot = -walk * 12 * amp;
      p.earLRot = walk * 6 * amp; p.earRRot = -walk * 6 * amp; p.shadowScale = 0.95;
    } else if (mode === 'sit') {
      const breath = Math.sin(scaledTime * 2.2);
      p.rootY = 8 + breath * 2.2 * amp;
      p.rootScaleX = 1.02 + breath * 0.015 * amp; p.rootScaleY = 0.98 - breath * 0.015 * amp;
      p.headRot = Math.sin(scaledTime * 1.6) * 3 * amp;
      p.tailRot = Math.sin(scaledTime * 2.3) * 8 * amp;
      p.earLRot = 4 + Math.sin(scaledTime * 2.2) * 3 * amp; p.earRRot = -4 - Math.sin(scaledTime * 2.2) * 3 * amp;
      p.shadowScale = 1.08;
    } else if (mode === 'wave') {
      const breath = Math.sin(scaledTime * 2.4);
      const waveOsc = Math.sin(scaledTime * 7.2);
      p.rootRot = Math.sin(scaledTime * 3.6) * 2 * amp; p.rootY = 8 + breath * 2.2 * amp;
      p.rootScaleX = 1.02; p.rootScaleY = 0.98;
      p.headRot = -3 + Math.sin(scaledTime * 3.6) * 4 * amp;
      p.legFLRot = -2.5 + waveOsc * 7.5 * amp;
      p.tailRot = Math.sin(scaledTime * 4.8) * 12 * amp;
      p.earLRot = 5 + waveOsc * 3.5 * amp; p.earRRot = -5 - waveOsc * 3 * amp;
      p.shadowScale = 1.08;
    } else if (mode === 'jump') {
      const jumpCycle = Math.sin(beatPhase * 0.6);
      if (jumpCycle < -0.2) {
        const sq = Math.abs(jumpCycle) * 0.2 * amp;
        p.rootScaleY = 1 - sq; p.rootScaleX = 1 + sq; p.rootY = 16 * amp; p.shadowScale = 1.35;
      } else {
        p.rootScaleY = 1 + 0.12 * amp; p.rootScaleX = 1 - 0.08 * amp;
        p.rootY = -jumpCycle * 50 * amp; p.shadowScale = Math.max(0.55, 1 - jumpCycle * 0.45 * amp);
      }
      p.headRot = Math.sin(scaledTime * 2) * 5 * amp; p.tailRot = 15 * amp;
      p.legFLRot = 16 * amp; p.legFRRot = -12 * amp; p.earLRot = 10 * amp; p.earRRot = -10 * amp;
    } else if (mode === 'curious') {
      const slow = scaledTime * 2;
      p.rootY = Math.sin(slow * 1.5) * 2 * amp;
      p.headRot = 15 + Math.sin(slow * 2.5) * 5 * amp;
      p.tailRot = 10 + Math.sin(slow * 3) * 10 * amp;
      p.earLRot = Math.sin(slow * 5) > 0.8 ? Math.sin(slow * 22) * 12 * amp : 0;
      p.earRRot = -p.earLRot * 0.5;
    } else if (mode === 'sleep') {
      const br = Math.sin(scaledTime * 1.3);
      p.rootY = 14 + br * 2.4 * amp;
      p.rootScaleX = 1.02 + br * 0.02 * amp; p.rootScaleY = 0.97 - br * 0.02 * amp;
      p.headRot = -4 + br * 2 * amp;
      p.tailRot = -4 + br * 4 * amp;
      p.earLRot = 5 + br * 2 * amp; p.earRRot = -5 - br * 2 * amp; p.shadowScale = 1.15;
    } else if (mode === 'sing') {
      const beat = Math.sin(beatPhase);
      const sway = Math.sin(beatPhase * 0.5);
      p.rootRot = sway * 4 * amp; p.rootY = -Math.abs(beat) * 10 * amp;
      p.rootScaleY = 1 + Math.abs(beat) * 0.05 * amp; p.rootScaleX = 1 - Math.abs(beat) * 0.03 * amp;
      p.headRot = beat * 6 * amp; p.tailRot = sway * 16 * amp;
      p.earLRot = beat * 8 * amp; p.earRRot = -beat * 8 * amp;
      p.legFLRot = sway * 10 * amp; p.legFRRot = -sway * 10 * amp;
    } else if (mode === 'celebrate') {
      const fast = Math.sin(beatPhase * 1.4);
      const hop = Math.abs(fast);
      p.rootY = -hop * 28 * amp;
      p.rootScaleY = 1 + (hop - 0.4) * 0.14 * amp; p.rootScaleX = 1 - (hop - 0.4) * 0.07 * amp;
      p.rootRot = Math.sin(beatPhase * 0.7) * 5 * amp; p.headRot = -Math.sin(beatPhase * 0.7) * 6 * amp;
      p.legFLRot = 30 + fast * 15 * amp; p.legFRRot = 18 - fast * 12 * amp;
      p.legRLRot = -fast * 12 * amp; p.legRRRot = fast * 12 * amp;
      p.tailRot = fast * 24 * amp; p.earLRot = fast * 13 * amp; p.earRRot = -fast * 13 * amp;
      p.shadowScale = Math.max(0.7, 1 - hop * 0.28 * amp);
    } else if (mode === 'love') {
      const sway = Math.sin(scaledTime * 2.4);
      p.rootRot = sway * 6.5 * amp; p.rootY = -Math.abs(sway) * 5 * amp;
      p.rootScaleY = 1 + Math.abs(sway) * 0.03 * amp;
      p.headRot = Math.sin(scaledTime * 2.4 - 0.5) * 9 * amp;
      p.tailRot = Math.sin(scaledTime * 2.4 - 0.8) * 16 * amp;
      p.earLRot = Math.sin(scaledTime * 2.4 - 0.6) * 7 * amp; p.earRRot = -Math.sin(scaledTime * 2.4 - 0.6) * 7 * amp;
      p.legFLRot = sway * 6 * amp; p.legFRRot = -sway * 6 * amp;
    }
    return p;
  }

  function lerpPose(a, b, alpha) {
    const out = {};
    Object.keys(a).forEach(k => {
      out[k] = a[k] + (b[k] - a[k]) * alpha;
    });
    return out;
  }

  function getActivePartImage(slotKey, mode) {
    const useVar = (vKey) => {
      const vImg = partVariations[vKey];
      return (vImg && vImg.complete && vImg.naturalWidth > 0) ? vImg : partImages[slotKey];
    };
    if (mode === 'sit') {
      if (slotKey === 'pata_traseira_esquerda') return useVar('pata_traseira_esquerda_sentada');
    } else if (mode === 'wave') {
      if (slotKey === 'pata_dianteira_esquerda') return useVar('pata_dianteira_esquerda_acenando');
      if (slotKey === 'pata_traseira_esquerda')  return useVar('pata_traseira_esquerda_sentada');
      if (slotKey === 'pata_traseira_direita')   return useVar('pata_traseira_direita_sentada');
    } else if (mode === 'sleep') {
      if (slotKey === 'pata_dianteira_esquerda') return useVar('pata_dianteira_esquerda_deitada');
      if (slotKey === 'pata_dianteira_direita')  return useVar('pata_dianteira_direita_deitada');
      if (slotKey === 'pata_traseira_esquerda')  return useVar('pata_traseira_esquerda_sentada');
      if (slotKey === 'pata_traseira_direita')   return useVar('pata_traseira_direita_sentada');
    }
    return partImages[slotKey];
  }

  function resolveExpressionWithBlink(exprId, t, autoBlink) {
    const blinkEligible = exprId === 1 || exprId === 13 || exprId === 12 || exprId === 16 || exprId === 17;
    if (autoBlink && blinkEligible) {
      const cycle = t % 3.8;
      if (cycle >= 3.64 && exprImages[2]) return 2;
    }
    return exprId;
  }

  function getFefoBox(w, h, isWorld, xNorm, yNorm, scale) {
    const sc = scale == null ? 1 : scale;
    if (isWorld) {
      const side = Math.min(w * 0.56, h * 0.48) * sc;
      const groundY = h * 0.88 + yNorm * h;
      const ox = (w - side) / 2 + xNorm * w;
      const oy = groundY - 0.77 * side;
      return { side, ox, oy, groundY, cx: ox + side * 0.5, cy: oy + side * 0.46 };
    }
    const side = Math.min(w, h) * 0.86 * sc;
    const ox = (w - side) / 2 + xNorm * w;
    const oy = (h - side) / 2 + yNorm * h;
    const groundY = oy + 0.77 * side;
    return { side, ox, oy, groundY, cx: ox + side * 0.5, cy: oy + side * 0.46 };
  }

  function drawFefo(ctx, w, h, isWorld, opts) {
    const {
      t, bpm, calmMotion, mode, exprId, autoBlink,
      x, y, scale, facing, showShadow, prevMode, blendAlpha
    } = opts;

    const box = getFefoBox(w, h, isWorld, x, y, scale);
    let pose = computePoseAt(mode, t, bpm, calmMotion);
    if (prevMode && blendAlpha != null && blendAlpha < 1) {
      const prevPose = computePoseAt(prevMode, t, bpm, calmMotion);
      pose = lerpPose(prevPose, pose, blendAlpha);
    }

    if (showShadow !== false) {
      const cx = box.ox + 0.49 * box.side;
      const cy = box.groundY;
      const rx = 0.25 * box.side * pose.shadowScale;
      const ry = 0.026 * box.side * Math.max(0.7, pose.shadowScale * 0.9);
      ctx.save();
      const grad = ctx.createRadialGradient(cx, cy, rx * 0.1, cx, cy, rx);
      grad.addColorStop(0, 'rgba(10, 6, 24, 0.42)');
      grad.addColorStop(1, 'rgba(10, 6, 24, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    const activeExprId = resolveExpressionWithBlink(exprId || 1, t, autoBlink !== false);
    const visorImg = exprImages[activeExprId] || partImages.visor_face;
    const cxFlip = box.ox + box.side * 0.5;

    const applyBody = () => {
      const bx = box.ox + PIVOTS.corpo.x * box.side;
      const by = box.oy + PIVOTS.corpo.y * box.side;
      const pxScale = box.side / 480;
      ctx.translate(bx, by + pose.rootY * pxScale);
      ctx.rotate((pose.rootRot * Math.PI) / 180);
      ctx.scale(pose.rootScaleX, pose.rootScaleY);
      ctx.translate(-bx, -by);
    };

    const applyHead = () => {
      const hx = box.ox + PIVOTS.cabeca.x * box.side;
      const hy = box.oy + PIVOTS.cabeca.y * box.side;
      ctx.translate(hx, hy);
      ctx.rotate((pose.headRot * Math.PI) / 180);
      ctx.translate(-hx, -hy);
    };

    const drawPart = (img, pvKey, deg, customPv) => {
      if (!img || !img.complete || img.naturalWidth === 0) return;
      if (deg !== 0) {
        const pv = customPv || PIVOTS[pvKey];
        const px = box.ox + pv.x * box.side;
        const py = box.oy + pv.y * box.side;
        ctx.translate(px, py);
        ctx.rotate((deg * Math.PI) / 180);
        ctx.translate(-px, -py);
      }
      ctx.drawImage(img, box.ox, box.oy, box.side, box.side);
    };

    const drawBodyChild = (key, rot) => {
      ctx.save();
      ctx.translate(cxFlip, 0); ctx.scale(facing || 1, 1); ctx.translate(-cxFlip, 0);
      applyBody();
      const activeImg = getActivePartImage(key, mode);
      const customPv = (mode === 'wave' && key === 'pata_dianteira_esquerda' && activeImg === partVariations.pata_dianteira_esquerda_acenando)
        ? WAVE_PAW_PIVOT : null;
      drawPart(activeImg, key, rot, customPv);
      ctx.restore();
    };

    const drawHeadChild = (img, key, rot) => {
      ctx.save();
      ctx.translate(cxFlip, 0); ctx.scale(facing || 1, 1); ctx.translate(-cxFlip, 0);
      applyBody();
      applyHead();
      drawPart(img, key, rot, null);
      ctx.restore();
    };

    drawBodyChild('pata_dianteira_direita', pose.legFRRot);
    drawBodyChild('pata_traseira_direita', pose.legRRRot);
    drawBodyChild('rabo', pose.tailRot);
    drawBodyChild('corpo', 0);
    drawBodyChild('pata_traseira_esquerda', pose.legRLRot);
    drawHeadChild(partImages.orelha_direita, 'orelha_direita', pose.earRRot);
    drawHeadChild(visorImg, 'visor_face', 0);
    drawHeadChild(partImages.cabeca, 'cabeca', 0);
    drawBodyChild('pata_dianteira_esquerda', pose.legFLRot);
    drawHeadChild(partImages.orelha_esquerda, 'orelha_esquerda', pose.earLRot);

    return box;
  }

  // Criança Provisória Ilustrada (estilo chibi infantil com contorno #5a3b78 compatível com FEFO)
  function drawBuiltinChild(ctx, w, h, opts) {
    const { t, bpm, calmMotion, poseId, x, y, scale, facing } = opts;
    const sc = scale == null ? 1 : scale;
    const size = Math.min(w * 0.44, h * 0.44) * sc;
    const cx = w * 0.5 + x * w;
    const cy = h * 0.88 + y * h - size * 0.42;
    const amp = calmMotion ? 0.35 : 1.0;
    const beat = t * ((bpm || 90) / 60) * 2 * Math.PI;
    const breath = Math.sin(t * 1.9) * 0.025 * amp;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(facing || 1, 1);

    const outline = '#5a3b78';
    const lw = Math.max(2, size * 0.015);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    const isBed = poseId === 'cama_acordada' || poseId === 'cama_sonolenta' || poseId === 'cama_dormindo';

    if (isBed) {
      // Sombra sob a caminha
      ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
      ctx.beginPath();
      ctx.ellipse(0, size * 0.38, size * 0.62, size * 0.06, 0, 0, Math.PI * 2);
      ctx.fill();

      // Cabeceira e estrutura da cama
      ctx.fillStyle = '#d9b48f';
      ctx.strokeStyle = outline;
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.roundRect(size * 0.25, -size * 0.24, size * 0.32, size * 0.56, size * 0.07);
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.roundRect(-size * 0.56, size * 0.10, size * 1.12, size * 0.24, size * 0.06);
      ctx.fill();
      ctx.stroke();

      // Colchão + travesseiro fofo
      ctx.fillStyle = '#fffbeb';
      ctx.beginPath();
      ctx.roundRect(-size * 0.52, size * 0.02, size * 1.02, size * 0.14, size * 0.05);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#fde68a';
      ctx.beginPath();
      ctx.ellipse(size * 0.32, -size * 0.02, size * 0.16, size * 0.08, -0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Cabecinha da criança apoiada no travesseiro
      ctx.save();
      ctx.translate(size * 0.25, -size * 0.05 + breath * size * 0.4);
      // Cabelo fundo
      ctx.fillStyle = '#7c4d3a';
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.175, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Rosto
      ctx.fillStyle = '#ffdfc4';
      ctx.beginPath();
      ctx.arc(-size * 0.02, size * 0.01, size * 0.145, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Franja fofa
      ctx.fillStyle = '#7c4d3a';
      ctx.beginPath();
      ctx.arc(-size * 0.02, -size * 0.07, size * 0.135, Math.PI * 1.05, Math.PI * 1.95);
      ctx.fill();
      ctx.stroke();
      // Bochechas rosadas
      ctx.fillStyle = 'rgba(244, 114, 182, 0.45)';
      ctx.beginPath();
      ctx.ellipse(-size * 0.09, size * 0.05, size * 0.032, size * 0.018, 0, 0, Math.PI * 2);
      ctx.ellipse(size * 0.05, size * 0.05, size * 0.032, size * 0.018, 0, 0, Math.PI * 2);
      ctx.fill();

      // Olhos conforme pose
      ctx.strokeStyle = outline;
      ctx.lineWidth = lw * 0.85;
      if (poseId === 'cama_acordada') {
        const blink = (t % 4.0) > 3.86;
        if (blink) {
          ctx.beginPath();
          ctx.arc(-size * 0.07, 0, size * 0.022, 0, Math.PI);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(size * 0.03, 0, size * 0.022, 0, Math.PI);
          ctx.stroke();
        } else {
          ctx.fillStyle = outline;
          ctx.beginPath();
          ctx.arc(-size * 0.07, 0, size * 0.021, 0, Math.PI * 2);
          ctx.arc(size * 0.03, 0, size * 0.021, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(-size * 0.076, -size * 0.007, size * 0.008, 0, Math.PI * 2);
          ctx.arc(size * 0.024, -size * 0.007, size * 0.008, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.beginPath();
        ctx.arc(-size * 0.02, size * 0.055, size * 0.03, 0.15, Math.PI - 0.15);
        ctx.stroke();
      } else if (poseId === 'cama_sonolenta') {
        // Olhos semicerrados relaxados
        ctx.beginPath();
        ctx.moveTo(-size * 0.095, 0); ctx.quadraticCurveTo(-size * 0.07, size * 0.02, -size * 0.045, 0);
        ctx.moveTo(size * 0.005, 0); ctx.quadraticCurveTo(size * 0.03, size * 0.02, size * 0.055, 0);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(-size * 0.02, size * 0.058, size * 0.018, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        // Dormindo sereno
        ctx.beginPath();
        ctx.arc(-size * 0.07, size * 0.005, size * 0.024, 0.1, Math.PI - 0.1);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(size * 0.03, size * 0.005, size * 0.024, 0.1, Math.PI - 0.1);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(-size * 0.02, size * 0.06, size * 0.02, 0.2, Math.PI - 0.2);
        ctx.stroke();
      }
      ctx.restore();

      // Cobertor com respiração suave
      ctx.save();
      ctx.scale(1, 1 + breath);
      ctx.fillStyle = '#93c5fd';
      ctx.strokeStyle = outline;
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.roundRect(-size * 0.50, -size * 0.07, size * 0.66, size * 0.23, size * 0.08);
      ctx.fill();
      ctx.stroke();
      // Dobra do cobertor
      ctx.fillStyle = '#e0f2fe';
      ctx.beginPath();
      ctx.roundRect(size * 0.07, -size * 0.075, size * 0.10, size * 0.235, size * 0.04);
      ctx.fill();
      ctx.stroke();
      // Estrelinhas no cobertor
      ctx.fillStyle = '#fef08a';
      [-0.34, -0.18, -0.05].forEach((fx, i) => {
        ctx.beginPath();
        ctx.arc(size * fx, size * (i % 2 === 0 ? 0.03 : 0.08), size * 0.022, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.restore();
    } else {
      // Criança de pé (acenando / dançando)
      const bounceY = poseId === 'em_pe_dancando' ? -Math.abs(Math.sin(beat)) * size * 0.06 * amp : breath * size * 0.5;
      const sway = poseId === 'em_pe_dancando' ? Math.sin(beat * 0.5) * 0.07 * amp : 0;
      ctx.translate(0, bounceY);
      ctx.rotate(sway);

      // Sombra
      ctx.fillStyle = 'rgba(15, 23, 42, 0.25)';
      ctx.beginPath();
      ctx.ellipse(0, size * 0.42 - bounceY, size * 0.24, size * 0.04, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = outline;
      ctx.lineWidth = lw;
      // Perninhas
      ctx.fillStyle = '#60a5fa';
      ctx.beginPath();
      ctx.roundRect(-size * 0.11, size * 0.16, size * 0.085, size * 0.22, size * 0.04);
      ctx.roundRect(size * 0.025, size * 0.16, size * 0.085, size * 0.22, size * 0.04);
      ctx.fill();
      ctx.stroke();

      // Corpinho / Camiseta
      ctx.fillStyle = '#f9a8d4';
      ctx.beginPath();
      ctx.roundRect(-size * 0.14, -size * 0.08, size * 0.28, size * 0.27, size * 0.10);
      ctx.fill();
      ctx.stroke();

      // Bracinho acenando
      const waveAng = poseId === 'em_pe_acenando' ? -0.9 + Math.sin(t * 7) * 0.32 * amp : 0.35 + Math.sin(beat) * 0.2 * amp;
      ctx.save();
      ctx.translate(size * 0.13, -size * 0.03);
      ctx.rotate(waveAng);
      ctx.fillStyle = '#ffdfc4';
      ctx.beginPath();
      ctx.roundRect(0, -size * 0.035, size * 0.16, size * 0.07, size * 0.035);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Cabeça
      ctx.fillStyle = '#7c4d3a';
      ctx.beginPath();
      ctx.arc(0, -size * 0.24, size * 0.185, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffdfc4';
      ctx.beginPath();
      ctx.arc(0, -size * 0.22, size * 0.155, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#7c4d3a';
      ctx.beginPath();
      ctx.arc(0, -size * 0.29, size * 0.145, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = outline;
      ctx.beginPath();
      ctx.arc(-size * 0.055, -size * 0.22, size * 0.021, 0, Math.PI * 2);
      ctx.arc(size * 0.055, -size * 0.22, size * 0.021, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, -size * 0.17, size * 0.04, 0.15, Math.PI - 0.15);
      ctx.stroke();
    }

    ctx.restore();
    return {
      cx,
      cy,
      w: isBed ? size * 1.15 : size * 0.55,
      h: isBed ? size * 0.65 : size * 0.90
    };
  }

  function drawCustomActorOrProp(ctx, w, h, dataUrl, opts) {
    const img = getCachedImage(dataUrl);
    const { t, bpm, calmMotion, motion, x, y, scale, facing, opacity, isProp } = opts;
    const sc = scale == null ? 1 : scale;
    const baseSize = Math.min(w, h) * (isProp ? 0.30 : 0.45) * sc;
    const cx = w * 0.5 + x * w;
    const cy = (isProp ? h * 0.5 : h * 0.85 - baseSize * 0.48) + y * h;
    const amp = calmMotion ? 0.35 : 1.0;

    if (!img) {
      ctx.save();
      ctx.globalAlpha = 0.45;
      ctx.fillStyle = '#8b5cf6';
      ctx.beginPath();
      ctx.roundRect(cx - baseSize * 0.35, cy - baseSize * 0.35, baseSize * 0.7, baseSize * 0.7, 16);
      ctx.fill();
      ctx.restore();
      return { cx, cy, w: baseSize * 0.7, h: baseSize * 0.7 };
    }

    const ratio = img.naturalWidth / img.naturalHeight;
    let dw = baseSize;
    let dh = baseSize / ratio;
    if (dh > baseSize) {
      dh = baseSize;
      dw = baseSize * ratio;
    }

    let dy = 0;
    let rot = 0;
    let sx = 1;
    let sy = 1;
    if (motion === 'bounce') {
      const beat = Math.sin(t * ((bpm || 120) / 60) * 2 * Math.PI);
      dy = -Math.abs(beat) * baseSize * 0.04 * amp;
      sy = 1 + beat * 0.04 * amp;
      sx = 1 - beat * 0.025 * amp;
    } else if (motion === 'float') {
      dy = Math.sin(t * 1.6) * baseSize * 0.04 * amp;
      rot = Math.sin(t * 1.1) * 0.04 * amp;
    } else if (motion === 'idle') {
      const br = Math.sin(t * 2.0);
      sy = 1 + br * 0.02 * amp;
      sx = 1 - br * 0.01 * amp;
    }

    ctx.save();
    ctx.globalAlpha = opacity == null ? 1 : opacity;
    ctx.translate(cx, cy + dy);
    ctx.scale((facing || 1) * sx, sy);
    ctx.rotate(rot);
    ctx.drawImage(img, -dw / 2, -dh / 2, dw, dh);
    ctx.restore();

    return { cx, cy, w: dw, h: dh };
  }

  function drawBuiltinProp(ctx, w, h, propId, opts) {
    const { t, x, y, scale, opacity, calmMotion } = opts;
    const sc = scale == null ? 1 : scale;
    const size = Math.min(w, h) * 0.24 * sc;
    const amp = calmMotion ? 0.35 : 1.0;
    const cx = w * 0.5 + x * w;
    const cy = h * 0.5 + y * h + Math.sin(t * 1.4) * size * 0.04 * amp;

    ctx.save();
    ctx.globalAlpha = opacity == null ? 1 : opacity;
    ctx.translate(cx, cy);

    if (propId === 'lua_cheia') {
      const glow = ctx.createRadialGradient(0, 0, size * 0.2, 0, 0, size * 0.9);
      glow.addColorStop(0, 'rgba(254, 240, 138, 0.55)');
      glow.addColorStop(1, 'rgba(254, 240, 138, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(0, 0, size * 0.9, 0, Math.PI * 2); ctx.fill();

      ctx.fillStyle = '#fef08a';
      ctx.beginPath(); ctx.arc(0, 0, size * 0.42, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(250, 204, 21, 0.35)';
      ctx.beginPath(); ctx.arc(-size * 0.14, -size * 0.08, size * 0.09, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(size * 0.16, size * 0.12, size * 0.06, 0, Math.PI * 2); ctx.fill();
    } else if (propId === 'nuvem_sonho_estrelas' || propId === 'nuvem_sonho_sol') {
      // Bolhinhas conectoras abaixo da nuvem
      ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
      ctx.beginPath(); ctx.arc(-size * 0.18, size * 0.42, size * 0.06, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(-size * 0.08, size * 0.30, size * 0.09, 0, Math.PI * 2); ctx.fill();

      // Nuvem fofa
      ctx.shadowColor = 'rgba(192, 132, 252, 0.35)';
      ctx.shadowBlur = size * 0.15;
      ctx.fillStyle = 'rgba(248, 250, 252, 0.94)';
      ctx.beginPath();
      ctx.ellipse(0, size * 0.04, size * 0.54, size * 0.25, 0, 0, Math.PI * 2);
      ctx.arc(-size * 0.26, -size * 0.04, size * 0.22, 0, Math.PI * 2);
      ctx.arc(0, -size * 0.13, size * 0.27, 0, Math.PI * 2);
      ctx.arc(size * 0.27, -size * 0.03, size * 0.21, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;

      if (propId === 'nuvem_sonho_estrelas') {
        const starPts = [[-0.18, -0.02, 0.11], [0.04, -0.10, 0.14], [0.24, 0.02, 0.09]];
        ctx.fillStyle = '#fbbf24';
        starPts.forEach(([sx, sy, sr], idx) => {
          const pulse = 0.85 + 0.15 * Math.sin(t * 3 + idx);
          ctx.beginPath();
          ctx.arc(size * sx, size * sy, size * sr * pulse, 0, Math.PI * 2);
          ctx.fill();
        });
      } else {
        // Solzinho brilhando dentro da nuvem ("Amanhã o sol vai te chamar")
        const pulse = 1 + 0.06 * Math.sin(t * 3.2);
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath(); ctx.arc(0, -size * 0.02, size * 0.16 * pulse, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = Math.max(2, size * 0.022);
        for (let i = 0; i < 8; i++) {
          const ang = (i / 8) * Math.PI * 2 + t * 0.4;
          ctx.beginPath();
          ctx.moveTo(Math.cos(ang) * size * 0.20, -size * 0.02 + Math.sin(ang) * size * 0.20);
          ctx.lineTo(Math.cos(ang) * size * 0.27, -size * 0.02 + Math.sin(ang) * size * 0.27);
          ctx.stroke();
        }
      }
    } else if (propId === 'notas_flutuantes') {
      const notes = [
        { dx: -0.25, dy: 0.05, sym: '♪', col: '#f472b6', ph: 0 },
        { dx: 0.02,  dy: -0.12, sym: '♫', col: '#38bdf8', ph: 1.3 },
        { dx: 0.26,  dy: 0.08, sym: '♪', col: '#c084fc', ph: 2.5 }
      ];
      ctx.font = `800 ${Math.round(size * 0.34)}px Nunito, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      notes.forEach(n => {
        ctx.fillStyle = n.col;
        ctx.fillText(n.sym, size * n.dx, size * n.dy + Math.sin(t * 2.4 + n.ph) * size * 0.06);
      });
    } else if (propId === 'logo_fefo') {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
      ctx.strokeStyle = 'rgba(192, 132, 252, 0.65)';
      ctx.lineWidth = Math.max(2, size * 0.015);
      ctx.beginPath();
      ctx.roundRect(-size * 0.78, -size * 0.26, size * 1.56, size * 0.52, size * 0.26);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#f8fafc';
      ctx.font = `700 ${Math.round(size * 0.24)}px Comfortaa, Nunito, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('✨ FEFO Pet ✨', 0, -size * 0.03);
      ctx.fillStyle = '#c084fc';
      ctx.font = `700 ${Math.round(size * 0.11)}px Nunito, sans-serif`;
      ctx.fillText('fefoplaneta.com.br', 0, size * 0.14);
    }

    ctx.restore();
    return { cx, cy, w: size * 1.1, h: size * 0.8 };
  }

  // Partículas 100% determinísticas a partir de `t` (scrubbing perfeito)
  function drawParticles(ctx, w, h, t, kind, anchorBox, isNight, calmMotion) {
    const u = Math.max(0.5, h / 1080);
    const speed = calmMotion ? 0.55 : 1.0;

    if (isNight) {
      ctx.save();
      for (let i = 0; i < 10; i++) {
        const life = ((t * 0.28 * speed + i * 0.37) % 1);
        const a = life < 0.2 ? life / 0.2 : Math.max(0, 1 - (life - 0.2) / 0.8);
        const fx = w * (0.08 + ((i * 0.137) % 0.84)) + Math.sin(t * 0.9 + i * 1.7) * 26 * u;
        const fy = h * (0.28 + ((i * 0.093) % 0.52)) - life * 45 * u;
        ctx.fillStyle = `rgba(254, 240, 138, ${(a * 0.75).toFixed(2)})`;
        ctx.shadowColor = '#fef08a';
        ctx.shadowBlur = 10 * u;
        ctx.beginPath();
        ctx.arc(fx, fy, (3.8 + (i % 2) * 1.8) * u, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    if (!kind || kind === 'none' || !anchorBox) return;
    const cx = anchorBox.cx;
    const topY = anchorBox.oy + anchorBox.side * 0.12;
    const sz = anchorBox.side;

    ctx.save();
    for (let i = 0; i < 5; i++) {
      const life = ((t * 0.42 * speed + i * 0.2) % 1);
      const a = life < 0.15 ? life / 0.15 : Math.max(0, 1 - (life - 0.15) / 0.85);
      const px = cx + Math.sin(i * 2.1 + life * 4) * sz * 0.22;
      const py = topY - life * sz * 0.38;
      ctx.save();
      ctx.globalAlpha = a * 0.9;
      ctx.translate(px, py);

      if (kind === 'notes') {
        ctx.fillStyle = ['#f472b6', '#38bdf8', '#c084fc', '#fbbf24'][i % 4];
        ctx.font = `800 ${Math.round(28 * u)}px Nunito, sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText(i % 2 === 0 ? '♪' : '♫', 0, 0);
      } else if (kind === 'hearts') {
        ctx.fillStyle = ['#f9a8d4', '#fda4af', '#c084fc'][i % 3];
        const s = 16 * u * 0.06;
        ctx.beginPath();
        ctx.moveTo(0, 6 * s);
        ctx.bezierCurveTo(-12 * s, -4 * s, -12 * s, -14 * s, 0, -6 * s);
        ctx.bezierCurveTo(12 * s, -14 * s, 12 * s, -4 * s, 0, 6 * s);
        ctx.fill();
      } else if (kind === 'sleep') {
        ctx.fillStyle = isNight ? '#e0e7ff' : '#64748b';
        ctx.font = `800 ${Math.round(24 * u)}px Nunito, sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText(i % 2 === 0 ? 'Z' : 'z', life * 26 * u, 0);
      } else if (kind === 'confetti') {
        ctx.fillStyle = ['#fbcfe8', '#fde68a', '#a7f3d0', '#bae6fd', '#ddd6fe'][i % 5];
        ctx.rotate(life * 5 + i);
        ctx.beginPath();
        ctx.roundRect(-8 * u, -4 * u, 16 * u, 8 * u, 3 * u);
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  global.FefoStudioActors = {
    MOVEMENTS,
    EXPRESSIONS: EXPRESSIONS_FALLBACK,
    BUILTIN_ACTORS,
    BUILTIN_PROPS,
    initAssets,
    getExprList: () => exprList,
    getExprImage: (id) => exprImages[id],
    drawFefo,
    drawBuiltinChild,
    drawCustomActorOrProp,
    drawBuiltinProp,
    drawParticles
  };
})(window);
