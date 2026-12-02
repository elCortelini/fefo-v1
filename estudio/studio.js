// FEFO Estúdio de Clipes Musicais — Engine Principal (Timeline + Waveform + Câmera + Diretor ao Vivo + Export)
(function () {
  'use strict';

  const Scenarios = window.FefoStudioScenarios;
  const Actors = window.FefoStudioActors;
  const Subtitles = window.FefoStudioSubtitles;

  const canvas = document.getElementById('stageCanvas');
  const ctx = canvas.getContext('2d', { alpha: true });
  const rulerCanvas = document.getElementById('rulerCanvas');
  const waveCanvas = document.getElementById('waveCanvas');
  const timelineScroll = document.getElementById('timelineScroll');
  const timelineInner = document.getElementById('timelineInner');
  const playheadEl = document.getElementById('playhead');

  // Áudio & Waveform
  const audioEl = new Audio();
  audioEl.crossOrigin = 'anonymous';
  let audioObjectUrl = null;
  let audioCtx = null;
  let audioDestNode = null;
  let hasAudio = false;
  let waveformPeaks = [];

  // Estado do Estúdio
  let project = null;
  let currentTime = 0;
  let isPlaying = false;
  let lastRafTime = performance.now();
  let timelineZoom = 1.5; // px/seg base multiplicado
  let selected = null; // { track, id }
  let editAnchor = 'both'; // 'A' | 'B' | 'both'
  let directorMode = false;
  let assetModalKind = 'actor'; // 'actor' | 'prop'

  // Exportação
  let isExporting = false;
  let exportStart = 0;
  let exportEnd = 120;
  let mediaRecorder = null;
  let recordedChunks = [];

  // Hitboxes desenhadas no frame atual (para clique/drag direto no palco)
  let stageHitboxes = [];

  function clamp(v, lo, hi) {
    return v < lo ? lo : (v > hi ? hi : v);
  }

  function easeInOutSine(x) {
    const k = clamp(x, 0, 1);
    return -(Math.cos(Math.PI * k) - 1) / 2;
  }

  function lerp(a, b, t) {
    return a + (b - a) * clamp(t, 0, 1);
  }

  function uid(prefix) {
    return `${prefix}_${Math.random().toString(36).slice(2, 8)}`;
  }

  function formatTime(sec) {
    if (!Number.isFinite(sec) || sec < 0) sec = 0;
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    const d = Math.floor((sec % 1) * 10);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${d}`;
  }

  function getPxPerSec() {
    const base = Math.max(8, (timelineScroll.clientWidth - 20) / Math.max(20, project ? project.duration : 120));
    return base * timelineZoom;
  }

  function escapeHtml(str) {
    return String(str || '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  // ---- ÁUDIO & WAVEFORM ----
  function ensureAudioGraph() {
    if (audioCtx) return;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    audioCtx = new Ctx();
    const src = audioCtx.createMediaElementSource(audioEl);
    audioDestNode = audioCtx.createMediaStreamDestination();
    src.connect(audioCtx.destination);
    src.connect(audioDestNode);
  }

  async function buildWaveformFromArrayBuffer(buf) {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      const tmpCtx = audioCtx || new Ctx();
      const decoded = await tmpCtx.decodeAudioData(buf.slice(0));
      const ch = decoded.getChannelData(0);
      const bins = 480;
      const step = Math.max(1, Math.floor(ch.length / bins));
      const peaks = [];
      for (let i = 0; i < bins; i++) {
        let max = 0;
        const start = i * step;
        const end = Math.min(ch.length, start + step);
        for (let j = start; j < end; j += Math.max(1, Math.floor(step / 24))) {
          const v = Math.abs(ch[j]);
          if (v > max) max = v;
        }
        peaks.push(max);
      }
      waveformPeaks = peaks;
      drawRulerAndWave();
    } catch (e) {
      waveformPeaks = [];
      drawRulerAndWave();
    }
  }

  async function loadAudioSource(url, name, arrayBufferOptional) {
    if (audioObjectUrl && url !== audioObjectUrl) {
      URL.revokeObjectURL(audioObjectUrl);
      audioObjectUrl = null;
    }
    hasAudio = false;
    waveformPeaks = [];
    document.getElementById('audioNameBadge').textContent = name || 'Carregando áudio...';
    audioEl.src = url;
    audioEl.load();

    if (arrayBufferOptional) {
      await buildWaveformFromArrayBuffer(arrayBufferOptional);
    } else if (url && !url.startsWith('blob:')) {
      try {
        const resp = await fetch(url);
        if (resp.ok) {
          const buf = await resp.arrayBuffer();
          await buildWaveformFromArrayBuffer(buf);
        }
      } catch (e) {
        drawRulerAndWave();
      }
    }
  }

  audioEl.addEventListener('loadedmetadata', () => {
    hasAudio = true;
    if (Number.isFinite(audioEl.duration) && audioEl.duration > 1) {
      project.duration = Math.ceil(audioEl.duration);
      document.getElementById('expEnd').value = project.duration;
      renderTimeline();
      updateTimeUI();
    }
  });

  audioEl.addEventListener('ended', () => {
    if (isExporting) {
      finishExport();
    } else {
      isPlaying = false;
      document.getElementById('btnPlay').textContent = '▶ Play';
    }
  });

  // ---- CARREGAR / CRIAR PROJETO ----
  function createEmptyProject() {
    return {
      version: 1,
      title: 'Novo Clipe FEFO',
      duration: 60,
      bpm: 120,
      calmMotion: true,
      showSubtitles: true,
      subtitleStyle: 'star_bounce',
      subtitlePos: 'bottom',
      subtitleSize: 'md',
      aspect: '16:9',
      audioUrl: '',
      audioName: 'Sem áudio',
      outroTransition: 'fade',
      outroDuration: 1.5,
      customActors: [],
      customProps: [],
      tracks: {
        scenarios: [{ id: uid('sc'), start: 0, end: 60, scenario: 'parque', todStart: 0, todEnd: 0, transition: 'fade', transDur: 0.8 }],
        camera: [{ id: uid('cam'), start: 0, end: 60, zoomStart: 1, zoomEnd: 1, panXStart: 0, panXEnd: 0, panYStart: 0, panYEnd: 0, label: 'Plano Aberto' }],
        fefo: [{ id: uid('ff'), start: 0, end: 60, move: 'bounce', expr: 1, facing: 1, xStart: 0, yStart: 0, scaleStart: 1, xEnd: 0, yEnd: 0, scaleEnd: 1, zLayer: 'front', particles: 'notes', label: 'FEFO Dançando' }],
        actors: [],
        props: [],
        lyrics: []
      }
    };
  }

  function applyProjectToUI(proj) {
    project = JSON.parse(JSON.stringify(proj));
    currentTime = 0;
    isPlaying = false;
    selected = project.tracks.fefo[0] ? { track: 'fefo', id: project.tracks.fefo[0].id } : null;

    if (project.showSubtitles == null) project.showSubtitles = true;
    project.subtitleStyle = project.subtitleStyle || 'star_bounce';
    project.subtitlePos = project.subtitlePos || 'bottom';
    project.subtitleSize = project.subtitleSize || 'md';

    document.getElementById('txtProjectTitle').value = project.title || 'Novo Clipe FEFO';
    document.getElementById('inpBpm').value = project.bpm || 120;
    document.getElementById('selAspect').value = project.aspect || '16:9';
    updateCanvasAspect(project.aspect || '16:9');
    document.getElementById('btnCalmToggle').classList.toggle('active', Boolean(project.calmMotion));
    syncSubtitleControlsUI();
    document.getElementById('expEnd').value = project.duration;

    if (project.audioUrl) {
      loadAudioSource(project.audioUrl, project.audioName || 'Áudio do Clipe');
    } else {
      audioEl.removeAttribute('src');
      hasAudio = false;
      waveformPeaks = [];
      document.getElementById('audioNameBadge').textContent = 'Sem áudio (carregue um MP3/WAV)';
    }

    renderTimeline();
    renderInspector();
    updateTimeUI();
    renderFrame(currentTime, false);
  }

  function updateCanvasAspect(aspect) {
    project.aspect = aspect;
    if (aspect === '9:16') {
      canvas.width = 1080; canvas.height = 1920;
    } else if (aspect === '1:1') {
      canvas.width = 1080; canvas.height = 1080;
    } else {
      canvas.width = 1920; canvas.height = 1080;
    }
  }

  // ---- CONSULTA DE BLOCOS NO TEMPO `t` ----
  function getActiveBlock(trackName, t) {
    const arr = project.tracks[trackName] || [];
    for (let i = arr.length - 1; i >= 0; i--) {
      if (t >= arr[i].start && t <= arr[i].end) return arr[i];
    }
    return null;
  }

  function getActiveList(trackName, t) {
    const arr = project.tracks[trackName] || [];
    return arr.filter(b => t >= b.start && t <= b.end);
  }

  function getPreviousFefoBlock(currentBlock) {
    const arr = project.tracks.fefo.slice().sort((a, b) => a.start - b.start);
    const idx = arr.findIndex(b => b.id === currentBlock.id);
    return idx > 0 ? arr[idx - 1] : null;
  }

  function getBlockProgress(block, t) {
    const len = Math.max(0.05, block.end - block.start);
    return easeInOutSine((t - block.start) / len);
  }

  // ---- PIPELINE DE RENDERIZAÇÃO ----
  function renderFrame(t, forExport) {
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    if (!forExport) stageHitboxes = [];

    // 1. Avaliar Câmera
    const camBlock = getActiveBlock('camera', t);
    let camZoom = 1, camPanX = 0, camPanY = 0;
    if (camBlock) {
      const k = getBlockProgress(camBlock, t);
      camZoom = lerp(camBlock.zoomStart ?? 1, camBlock.zoomEnd ?? 1, k);
      camPanX = lerp(camBlock.panXStart ?? 0, camBlock.panXEnd ?? 0, k);
      camPanY = lerp(camBlock.panYStart ?? 0, camBlock.panYEnd ?? 0, k);
    }

    // 2. Avaliar Cenário & Luz
    const scBlock = getActiveBlock('scenarios', t);
    const scenarioId = scBlock ? scBlock.scenario : 'stage';
    const todValue = scBlock ? lerp(scBlock.todStart ?? 0, scBlock.todEnd ?? 0, getBlockProgress(scBlock, t)) : 0;
    const isWorld = Scenarios.isWorldScenario(scenarioId);

    // Calcular scroll de caminhada determinístico dos blocos `waddle` do FEFO
    let walkScroll = 0;
    project.tracks.fefo.forEach(fb => {
      if (fb.move === 'waddle' && t > fb.start) {
        const dtWalk = Math.min(t, fb.end) - fb.start;
        walkScroll += dtWalk * (project.bpm / 125) * (fb.facing || 1) * (project.calmMotion ? 0.35 : 1);
      }
    });

    const scenState = { time: t, walkScroll, calmMotion: project.calmMotion, todValue };

    ctx.save();
    // Aplicar Transform da Câmera 2D
    ctx.translate(w / 2 - camPanX * w * camZoom, h / 2 - camPanY * h * camZoom);
    ctx.scale(camZoom, camZoom);
    ctx.translate(-w / 2, -h / 2);

    // Fundo
    if (isWorld) {
      Scenarios.drawBehind(ctx, { w, h }, scenarioId, scenState);
    } else if (scenarioId === 'chroma') {
      ctx.fillStyle = '#00ff00';
      ctx.fillRect(0, 0, w, h);
    } else if (scenarioId === 'white') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, h);
    } else if (scenarioId !== 'transparent') {
      const grad = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.05, w / 2, h / 2, Math.max(w, h) * 0.65);
      grad.addColorStop(0, '#3b0764'); grad.addColorStop(0.55, '#1e1b4b'); grad.addColorStop(1, '#090e1a');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    }

    // 3. Coletar e ordenar por zLayer ('back' < 'mid' < 'front')
    const zWeight = { back: 1, mid: 2, front: 3 };
    const renderItems = [];

    getActiveList('actors', t).forEach(b => renderItems.push({ track: 'actors', block: b, z: zWeight[b.zLayer || 'mid'] || 2 }));
    getActiveList('props', t).forEach(b => renderItems.push({ track: 'props', block: b, z: zWeight[b.zLayer || 'front'] || 3 }));
    getActiveList('fefo', t).forEach(b => renderItems.push({ track: 'fefo', block: b, z: zWeight[b.zLayer || 'front'] || 3 }));

    renderItems.sort((a, b) => a.z - b.z);

    let fefoAnchorBox = null;
    let fefoParticleKind = 'none';

    renderItems.forEach(item => {
      const b = item.block;
      const k = getBlockProgress(b, t);
      const x = lerp(b.xStart ?? 0, b.xEnd ?? 0, k);
      const y = lerp(b.yStart ?? 0, b.yEnd ?? 0, k);
      const sc = lerp(b.scaleStart ?? 1, b.scaleEnd ?? 1, k);
      let box = null;

      if (item.track === 'fefo') {
        const prev = getPreviousFefoBlock(b);
        const elapsedInBlock = t - b.start;
        const blendAlpha = (prev && Math.abs(b.start - prev.end) < 0.3 && elapsedInBlock < 0.35)
          ? elapsedInBlock / 0.35
          : 1;
        box = Actors.drawFefo(ctx, w, h, isWorld, {
          t,
          bpm: project.bpm,
          calmMotion: project.calmMotion,
          mode: b.move,
          exprId: b.expr,
          autoBlink: true,
          x, y, scale: sc,
          facing: b.facing || 1,
          showShadow: true,
          prevMode: prev ? prev.move : null,
          blendAlpha
        });
        fefoAnchorBox = box;
        fefoParticleKind = b.particles || 'none';
      } else if (item.track === 'actors') {
        if (b.actorId === 'crianca_piloto') {
          box = Actors.drawBuiltinChild(ctx, w, h, {
            t, bpm: project.bpm, calmMotion: project.calmMotion,
            poseId: b.poseId, x, y, scale: sc, facing: b.facing || 1
          });
        } else {
          const customActor = (project.customActors || []).find(a => a.id === b.actorId);
          const poseObj = customActor && customActor.poses.find(p => p.id === b.poseId);
          if (poseObj) {
            box = Actors.drawCustomActorOrProp(ctx, w, h, poseObj.dataUrl, {
              t, bpm: project.bpm, calmMotion: project.calmMotion,
              motion: b.motion || 'idle', x, y, scale: sc, facing: b.facing || 1, isProp: false
            });
          }
        }
      } else if (item.track === 'props') {
        const elapsed = t - b.start;
        let opacity = b.opacity == null ? 1 : b.opacity;
        let effScale = sc;
        if (b.enterEffect === 'fade' && elapsed < 0.6) {
          opacity *= elapsed / 0.6;
        } else if (b.enterEffect === 'pop' && elapsed < 0.45) {
          const p = elapsed / 0.45;
          effScale *= p < 0.7 ? (p / 0.7) * 1.12 : lerp(1.12, 1.0, (p - 0.7) / 0.3);
        }
        const customProp = (project.customProps || []).find(p => p.id === b.propId);
        if (customProp) {
          box = Actors.drawCustomActorOrProp(ctx, w, h, customProp.dataUrl, {
            t, bpm: project.bpm, calmMotion: project.calmMotion,
            motion: 'float', x, y, scale: effScale, facing: 1, opacity, isProp: true
          });
        } else {
          box = Actors.drawBuiltinProp(ctx, w, h, b.propId, {
            t, x, y, scale: effScale, opacity, calmMotion: project.calmMotion
          });
        }
      }

      if (!forExport && box) {
        stageHitboxes.push({ track: item.track, id: b.id, block: b, box });
      }
    });

    // 4. Camada frontal do cenário (cortina / folhagem) + Partículas
    if (isWorld) {
      Scenarios.drawFront(ctx, { w, h }, scenarioId, scenState);
    }
    Actors.drawParticles(ctx, w, h, t, fefoParticleKind, fefoAnchorBox, todValue >= 0.68, project.calmMotion);

    // Guia visual de seleção + trajetória A -> B (apenas no editor, nunca na exportação)
    if (!forExport && selected) {
      const hit = stageHitboxes.find(hItem => hItem.track === selected.track && hItem.id === selected.id);
      if (hit) {
        ctx.save();
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = Math.max(3, w * 0.0025);
        ctx.setLineDash([10, 6]);
        const bx = hit.box.cx - (hit.box.w || hit.box.side) / 2;
        const by = hit.box.cy - (hit.box.h || hit.box.side) / 2;
        const bw = hit.box.w || hit.box.side;
        const bh = hit.box.h || hit.box.side;
        ctx.strokeRect(bx, by, bw, bh);

        const b = hit.block;
        if (b.xStart !== b.xEnd || b.yStart !== b.yEnd) {
          const ax = w * 0.5 + (b.xStart || 0) * w;
          const ay = h * 0.5 + (b.yStart || 0) * h;
          const ex = w * 0.5 + (b.xEnd || 0) * w;
          const ey = h * 0.5 + (b.yEnd || 0) * h;
          ctx.strokeStyle = '#fbbf24';
          ctx.beginPath();
          ctx.moveTo(ax, ay);
          ctx.lineTo(ex, ey);
          ctx.stroke();
          ctx.fillStyle = '#34d399';
          ctx.beginPath(); ctx.arc(ax, ay, 8, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#f472b6';
          ctx.beginPath(); ctx.arc(ex, ey, 8, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
      }
    }

    ctx.restore(); // Fim do transform de câmera

    // 5. Transições de Entrada de Cenário & Outro Final
    if (scBlock && scBlock.transition && scBlock.transition !== 'cut' && scBlock.transDur > 0) {
      const elapsed = t - scBlock.start;
      if (elapsed >= 0 && elapsed < scBlock.transDur) {
        const prog = 1 - (elapsed / scBlock.transDur);
        Scenarios.drawTransitionOverlay(ctx, w, h, scBlock.transition, prog);
      }
    }
    if (project.outroTransition && project.outroTransition !== 'cut' && project.outroDuration > 0) {
      const rem = project.duration - t;
      if (rem <= project.outroDuration) {
        const prog = clamp(1 - (rem / project.outroDuration), 0, 1);
        Scenarios.drawTransitionOverlay(ctx, w, h, project.outroTransition, prog);
      }
    }

    // 6. Legenda animada sincronizada
    if (project.showSubtitles && Subtitles) {
      const ly = getActiveBlock('lyrics', t);
      if (ly && ly.text) {
        Subtitles.draw(ctx, w, h, ly, t, {
          style: project.subtitleStyle || 'star_bounce',
          pos: project.subtitlePos || 'bottom',
          size: project.subtitleSize || 'md',
          calmMotion: project.calmMotion
        });
      }
    }

    // Status pill
    const scInfo = Scenarios.SCENARIOS.find(s => s.id === scenarioId);
    const scName = scInfo ? `${scInfo.icon} ${scInfo.name}` : scenarioId;
    document.getElementById('stageStatusPill').textContent = `${scName} • ${formatTime(t)}`;
  }

  // ---- TIMELINE UI ----
  function drawRulerAndWave() {
    const pxSec = getPxPerSec();
    const totalW = Math.max(timelineScroll.clientWidth, Math.ceil(project.duration * pxSec));
    timelineInner.style.width = `${totalW}px`;

    rulerCanvas.width = totalW;
    rulerCanvas.height = 22;
    const rCtx = rulerCanvas.getContext('2d');
    rCtx.clearRect(0, 0, totalW, 22);
    rCtx.fillStyle = '#94a3b8';
    rCtx.font = '700 10px monospace';
    const step = pxSec < 12 ? 10 : (pxSec < 30 ? 5 : 2);
    for (let s = 0; s <= project.duration; s += step) {
      const x = s * pxSec;
      rCtx.fillRect(x, 12, 1, 10);
      rCtx.fillText(`${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`, x + 3, 10);
    }

    waveCanvas.width = totalW;
    waveCanvas.height = 38;
    const wCtx = waveCanvas.getContext('2d');
    wCtx.clearRect(0, 0, totalW, 38);
    if (waveformPeaks.length > 0) {
      wCtx.fillStyle = 'rgba(56, 189, 248, 0.55)';
      const barW = totalW / waveformPeaks.length;
      waveformPeaks.forEach((pk, i) => {
        const bh = Math.max(2, pk * 34);
        wCtx.fillRect(i * barW, (38 - bh) / 2, Math.max(1, barW - 0.5), bh);
      });
    } else {
      wCtx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
      wCtx.beginPath();
      wCtx.moveTo(0, 19);
      wCtx.lineTo(totalW, 19);
      wCtx.stroke();
    }
  }

  function getBlockLabel(track, b) {
    if (track === 'scenarios') {
      const sc = Scenarios.SCENARIOS.find(s => s.id === b.scenario) || Scenarios.EXTRA_BACKGROUNDS.find(s => s.id === b.scenario);
      return sc ? `${sc.icon} ${sc.name}` : b.scenario;
    }
    if (track === 'camera') return `🎥 ${b.label || `${(b.zoomStart || 1).toFixed(1)}×→${(b.zoomEnd || 1).toFixed(1)}×`}`;
    if (track === 'fefo') {
      const mv = Actors.MOVEMENTS.find(m => m.id === b.move);
      return `${mv ? mv.icon : '🐱'} ${b.label || (mv ? mv.name : b.move)}`;
    }
    if (track === 'actors') return `👧 ${b.label || b.poseId}`;
    if (track === 'props') return `✨ ${b.label || b.propId}`;
    if (track === 'lyrics') return b.text || '💬 Verso';
    return b.id;
  }

  function renderTimeline() {
    drawRulerAndWave();
    const pxSec = getPxPerSec();
    const lanes = document.querySelectorAll('.track-lane');
    lanes.forEach(lane => {
      const track = lane.dataset.track;
      lane.innerHTML = '';
      const list = project.tracks[track] || [];
      list.forEach(b => {
        const el = document.createElement('div');
        const isSel = selected && selected.track === track && selected.id === b.id;
        el.className = `clip-block clip-${track}` + (isSel ? ' selected' : '');
        el.style.left = `${b.start * pxSec}px`;
        el.style.width = `${Math.max(18, (b.end - b.start) * pxSec)}px`;
        el.textContent = getBlockLabel(track, b);
        el.title = `${el.textContent} (${formatTime(b.start)} – ${formatTime(b.end)})`;

        const hLeft = document.createElement('div');
        hLeft.className = 'clip-handle left';
        const hRight = document.createElement('div');
        hRight.className = 'clip-handle right';
        el.appendChild(hLeft);
        el.appendChild(hRight);

        attachClipDrag(el, hLeft, hRight, track, b);
        lane.appendChild(el);
      });
    });
    updatePlayheadPosition();
  }

  function attachClipDrag(el, hLeft, hRight, track, block) {
    let mode = null; // 'move' | 'left' | 'right'
    let startX = 0;
    let origStart = 0;
    let origEnd = 0;

    const onDown = (e, dragMode) => {
      e.stopPropagation();
      mode = dragMode;
      startX = e.clientX;
      origStart = block.start;
      origEnd = block.end;
      selected = { track, id: block.id };
      renderTimeline();
      renderInspector();
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
    };

    const onMove = (e) => {
      const pxSec = getPxPerSec();
      const dt = (e.clientX - startX) / pxSec;
      const snap = (v) => Math.round(v * 4) / 4;
      const len = origEnd - origStart;
      if (mode === 'move') {
        const ns = clamp(snap(origStart + dt), 0, Math.max(0, project.duration - len));
        block.start = ns;
        block.end = Number((ns + len).toFixed(2));
      } else if (mode === 'left') {
        block.start = clamp(snap(origStart + dt), 0, block.end - 0.5);
      } else if (mode === 'right') {
        block.end = clamp(snap(origEnd + dt), block.start + 0.5, project.duration);
      }
      renderTimeline();
      renderInspector();
      renderFrame(currentTime, false);
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };

    el.addEventListener('pointerdown', (e) => onDown(e, 'move'));
    hLeft.addEventListener('pointerdown', (e) => onDown(e, 'left'));
    hRight.addEventListener('pointerdown', (e) => onDown(e, 'right'));
  }

  function updatePlayheadPosition() {
    const pxSec = getPxPerSec();
    playheadEl.style.left = `${currentTime * pxSec}px`;
  }

  function updateTimeUI() {
    document.getElementById('timeReadout').textContent = `${formatTime(currentTime)} / ${formatTime(project.duration)}`;
    updatePlayheadPosition();
  }

  function seekTo(sec) {
    currentTime = clamp(sec, 0, project.duration);
    if (hasAudio && Number.isFinite(audioEl.duration)) {
      audioEl.currentTime = Math.min(currentTime, audioEl.duration);
    }
    updateTimeUI();
    renderFrame(currentTime, false);
  }

  // ---- INSPETOR CONTEXTUAL ----
  function renderInspector() {
    const body = document.getElementById('inspectorBody');
    const titleEl = document.getElementById('inspTitle');
    const actEl = document.getElementById('inspActions');
    actEl.innerHTML = '';

    if (!selected) {
      titleEl.textContent = '🎛️ Resumo do Projeto';
      body.innerHTML = `
        <div class="insp-group">
          <span class="insp-label">Duração total (s)</span>
          <input id="inspProjDur" type="number" min="10" max="600" value="${project.duration}" class="field-input">
          <span class="insp-label">Encerramento do Clipe</span>
          <select id="inspOutro" class="field-select">
            <option value="cut" ${project.outroTransition === 'cut' ? 'selected' : ''}>Corte Seco</option>
            <option value="fade" ${project.outroTransition === 'fade' ? 'selected' : ''}>Fade Suave</option>
            <option value="iris" ${project.outroTransition === 'iris' ? 'selected' : ''}>Íris Circular (Desenho)</option>
          </select>
        </div>
        ${buildSubtitleConfigHtml()}
        <div class="insp-group" style="font-size:12px; color:var(--text-muted); line-height:1.5;">
          Clique em qualquer bloco na linha do tempo ou diretamente num personagem no palco para editar movimento, expressão, posição A→B, luz e câmera.
        </div>`;
      document.getElementById('inspProjDur').onchange = (e) => {
        project.duration = Math.max(10, parseFloat(e.target.value) || 60);
        renderTimeline(); updateTimeUI();
      };
      document.getElementById('inspOutro').onchange = (e) => {
        project.outroTransition = e.target.value;
        renderFrame(currentTime, false);
      };
      bindSubtitleConfigEvents();
      return;
    }

    const list = project.tracks[selected.track] || [];
    const block = list.find(b => b.id === selected.id);
    if (!block) {
      selected = null;
      renderInspector();
      return;
    }

    const btnDup = document.createElement('button');
    btnDup.type = 'button';
    btnDup.className = 'btn-tool';
    btnDup.textContent = '⧉ Duplicar';
    btnDup.onclick = () => {
      const copy = JSON.parse(JSON.stringify(block));
      const len = block.end - block.start;
      copy.id = uid(selected.track.slice(0, 2));
      copy.start = Math.min(project.duration - 0.5, block.end);
      copy.end = Math.min(project.duration, copy.start + len);
      list.push(copy);
      selected = { track: selected.track, id: copy.id };
      renderTimeline(); renderInspector();
    };

    const btnDel = document.createElement('button');
    btnDel.type = 'button';
    btnDel.className = 'btn-tool danger';
    btnDel.textContent = '🗑 Excluir';
    btnDel.onclick = () => {
      const idx = list.findIndex(b => b.id === block.id);
      if (idx >= 0) list.splice(idx, 1);
      selected = null;
      renderTimeline(); renderInspector(); renderFrame(currentTime, false);
    };
    actEl.appendChild(btnDup);
    actEl.appendChild(btnDel);

    const commonTimingHtml = `
      <div class="insp-group">
        <span class="insp-label">Tempo do Bloco (segundos)</span>
        <div class="grid-2">
          <label class="insp-label">Início <input id="inStart" type="number" step="0.25" min="0" max="${project.duration}" value="${block.start}" class="field-input"></label>
          <label class="insp-label">Fim <input id="inEnd" type="number" step="0.25" min="0.5" max="${project.duration}" value="${block.end}" class="field-input"></label>
        </div>
      </div>`;

    if (selected.track === 'fefo') {
      titleEl.textContent = '🐱 Inspetor: FEFO';
      const moveBtns = Actors.MOVEMENTS.map(m =>
        `<button type="button" class="chip-btn ${block.move === m.id ? 'active' : ''}" data-mv="${m.id}">${m.icon} ${m.name}</button>`
      ).join('');
      const exprBtns = Actors.getExprList().map(ex =>
        `<button type="button" class="expr-mini-btn ${block.expr === ex.id ? 'active' : ''}" data-ex="${ex.id}" title="${ex.nome}">
          <img src="../animacao/assets/expressoes/${ex.arquivo}" alt="${ex.nome}">
          <span>${String(ex.id).padStart(2, '0')}</span>
        </button>`
      ).join('');

      body.innerHTML = commonTimingHtml + `
        <div class="insp-group">
          <span class="insp-label">Movimento</span>
          <div class="move-chips">${moveBtns}</div>
        </div>
        <div class="insp-group">
          <span class="insp-label">Expressão do Visor</span>
          <div class="expr-mini-grid">${exprBtns}</div>
        </div>
        ${buildPositionGroupHtml(block, true)}
        <div class="insp-group">
          <div class="grid-2">
            <label class="insp-label">Camada Z
              <select id="inZ" class="field-select">
                <option value="back" ${block.zLayer === 'back' ? 'selected' : ''}>Atrás</option>
                <option value="mid" ${block.zLayer === 'mid' ? 'selected' : ''}>Meio</option>
                <option value="front" ${block.zLayer === 'front' ? 'selected' : ''}>Frente</option>
              </select>
            </label>
            <label class="insp-label">Partículas
              <select id="inPart" class="field-select">
                <option value="none" ${block.particles === 'none' ? 'selected' : ''}>Nenhuma</option>
                <option value="notes" ${block.particles === 'notes' ? 'selected' : ''}>🎵 Notas</option>
                <option value="hearts" ${block.particles === 'hearts' ? 'selected' : ''}>💖 Corações</option>
                <option value="confetti" ${block.particles === 'confetti' ? 'selected' : ''}>🎉 Confetes</option>
                <option value="sleep" ${block.particles === 'sleep' ? 'selected' : ''}>💤 Zzz</option>
              </select>
            </label>
          </div>
        </div>`;

      body.querySelectorAll('[data-mv]').forEach(btn => btn.onclick = () => {
        block.move = btn.dataset.mv;
        renderTimeline(); renderInspector(); renderFrame(currentTime, false);
      });
      body.querySelectorAll('[data-ex]').forEach(btn => btn.onclick = () => {
        block.expr = parseInt(btn.dataset.ex, 10);
        renderInspector(); renderFrame(currentTime, false);
      });
      document.getElementById('inZ').onchange = (e) => { block.zLayer = e.target.value; renderFrame(currentTime, false); };
      document.getElementById('inPart').onchange = (e) => { block.particles = e.target.value; renderFrame(currentTime, false); };
      bindPositionGroupEvents(block, true);
    } else if (selected.track === 'actors') {
      titleEl.textContent = '👧 Inspetor: Personagem / Criança';
      const allActors = [...Actors.BUILTIN_ACTORS, ...(project.customActors || [])];
      const curActor = allActors.find(a => a.id === block.actorId) || allActors[0];
      const actorOpts = allActors.map(a => `<option value="${a.id}" ${a.id === curActor.id ? 'selected' : ''}>${escapeHtml(a.name)}</option>`).join('');
      const poseOpts = (curActor.poses || []).map(p => `<option value="${p.id}" ${p.id === block.poseId ? 'selected' : ''}>${escapeHtml(p.name)}</option>`).join('');

      body.innerHTML = commonTimingHtml + `
        <div class="insp-group">
          <span class="insp-label">Personagem</span>
          <select id="inActorId" class="field-select">${actorOpts}</select>
          <span class="insp-label">Pose</span>
          <select id="inPoseId" class="field-select">${poseOpts}</select>
          <div class="grid-2">
            <label class="insp-label">Animação Suave
              <select id="inMotion" class="field-select">
                <option value="idle" ${block.motion === 'idle' ? 'selected' : ''}>Respiração</option>
                <option value="bounce" ${block.motion === 'bounce' ? 'selected' : ''}>Ritmo BPM</option>
                <option value="float" ${block.motion === 'float' ? 'selected' : ''}>Flutuar</option>
                <option value="static" ${block.motion === 'static' ? 'selected' : ''}>Estático</option>
              </select>
            </label>
            <label class="insp-label">Camada Z
              <select id="inZ" class="field-select">
                <option value="back" ${block.zLayer === 'back' ? 'selected' : ''}>Atrás</option>
                <option value="mid" ${block.zLayer === 'mid' ? 'selected' : ''}>Meio</option>
                <option value="front" ${block.zLayer === 'front' ? 'selected' : ''}>Frente</option>
              </select>
            </label>
          </div>
        </div>` + buildPositionGroupHtml(block, true);

      document.getElementById('inActorId').onchange = (e) => {
        block.actorId = e.target.value;
        const found = allActors.find(a => a.id === block.actorId);
        if (found && found.poses[0]) block.poseId = found.poses[0].id;
        renderTimeline(); renderInspector(); renderFrame(currentTime, false);
      };
      document.getElementById('inPoseId').onchange = (e) => { block.poseId = e.target.value; renderTimeline(); renderFrame(currentTime, false); };
      document.getElementById('inMotion').onchange = (e) => { block.motion = e.target.value; renderFrame(currentTime, false); };
      document.getElementById('inZ').onchange = (e) => { block.zLayer = e.target.value; renderFrame(currentTime, false); };
      bindPositionGroupEvents(block, true);
    } else if (selected.track === 'props') {
      titleEl.textContent = '✨ Inspetor: Objeto / Prop';
      const allProps = [...Actors.BUILTIN_PROPS, ...(project.customProps || [])];
      const propOpts = allProps.map(p => `<option value="${p.id}" ${p.id === block.propId ? 'selected' : ''}>${escapeHtml((p.icon || '🖼️') + ' ' + p.name)}</option>`).join('');

      body.innerHTML = commonTimingHtml + `
        <div class="insp-group">
          <span class="insp-label">Objeto</span>
          <select id="inPropId" class="field-select">${propOpts}</select>
          <div class="grid-2">
            <label class="insp-label">Entrada
              <select id="inEnter" class="field-select">
                <option value="fade" ${block.enterEffect === 'fade' ? 'selected' : ''}>Fade</option>
                <option value="pop" ${block.enterEffect === 'pop' ? 'selected' : ''}>Pop Elástico</option>
                <option value="cut" ${block.enterEffect === 'cut' ? 'selected' : ''}>Direto</option>
              </select>
            </label>
            <label class="insp-label">Camada Z
              <select id="inZ" class="field-select">
                <option value="back" ${block.zLayer === 'back' ? 'selected' : ''}>Atrás</option>
                <option value="mid" ${block.zLayer === 'mid' ? 'selected' : ''}>Meio</option>
                <option value="front" ${block.zLayer === 'front' ? 'selected' : ''}>Frente</option>
              </select>
            </label>
          </div>
          <label class="insp-label">Opacidade <span>${Math.round((block.opacity ?? 1) * 100)}%</span></label>
          <input id="inOpacity" type="range" min="0.1" max="1" step="0.05" value="${block.opacity ?? 1}" class="slider">
        </div>` + buildPositionGroupHtml(block, false);

      document.getElementById('inPropId').onchange = (e) => { block.propId = e.target.value; renderTimeline(); renderFrame(currentTime, false); };
      document.getElementById('inEnter').onchange = (e) => { block.enterEffect = e.target.value; renderFrame(currentTime, false); };
      document.getElementById('inZ').onchange = (e) => { block.zLayer = e.target.value; renderFrame(currentTime, false); };
      document.getElementById('inOpacity').oninput = (e) => { block.opacity = parseFloat(e.target.value); renderFrame(currentTime, false); };
      bindPositionGroupEvents(block, false);
    } else if (selected.track === 'scenarios') {
      titleEl.textContent = '🎨 Inspetor: Cenário & Luz';
      const scOpts = [...Scenarios.SCENARIOS, ...Scenarios.EXTRA_BACKGROUNDS].map(s =>
        `<option value="${s.id}" ${s.id === block.scenario ? 'selected' : ''}>${s.icon} ${s.name}</option>`
      ).join('');

      body.innerHTML = commonTimingHtml + `
        <div class="insp-group">
          <span class="insp-label">Cenário</span>
          <select id="inScenario" class="field-select">${scOpts}</select>
          <label class="insp-label">Luz Inicial (0=Dia • 50=Tarde • 100=Noite) <span id="lblTodA">${Math.round((block.todStart || 0) * 100)}%</span></label>
          <input id="inTodA" type="range" min="0" max="1" step="0.02" value="${block.todStart ?? 0}" class="slider">
          <label class="insp-label">Luz Final (Transição gradual) <span id="lblTodB">${Math.round((block.todEnd || 0) * 100)}%</span></label>
          <input id="inTodB" type="range" min="0" max="1" step="0.02" value="${block.todEnd ?? 0}" class="slider">
          <div class="grid-2">
            <label class="insp-label">Transição Entrada
              <select id="inTrans" class="field-select">
                <option value="cut" ${block.transition === 'cut' ? 'selected' : ''}>Corte</option>
                <option value="fade" ${block.transition === 'fade' ? 'selected' : ''}>Fade</option>
                <option value="iris" ${block.transition === 'iris' ? 'selected' : ''}>Íris</option>
              </select>
            </label>
            <label class="insp-label">Duração (s)
              <input id="inTransDur" type="number" min="0" max="4" step="0.1" value="${block.transDur ?? 0.8}" class="field-input">
            </label>
          </div>
        </div>`;

      document.getElementById('inScenario').onchange = (e) => { block.scenario = e.target.value; renderTimeline(); renderFrame(currentTime, false); };
      document.getElementById('inTodA').oninput = (e) => {
        block.todStart = parseFloat(e.target.value);
        document.getElementById('lblTodA').textContent = `${Math.round(block.todStart * 100)}%`;
        renderFrame(currentTime, false);
      };
      document.getElementById('inTodB').oninput = (e) => {
        block.todEnd = parseFloat(e.target.value);
        document.getElementById('lblTodB').textContent = `${Math.round(block.todEnd * 100)}%`;
        renderFrame(currentTime, false);
      };
      document.getElementById('inTrans').onchange = (e) => { block.transition = e.target.value; renderFrame(currentTime, false); };
      document.getElementById('inTransDur').onchange = (e) => { block.transDur = parseFloat(e.target.value) || 0; };
    } else if (selected.track === 'camera') {
      titleEl.textContent = '🎥 Inspetor: Câmera 2D';
      body.innerHTML = commonTimingHtml + `
        <div class="insp-group">
          <span class="insp-label">Presets Rápidos</span>
          <div class="grid-2">
            <button type="button" class="chip-btn" id="camPreOpen">🌄 Plano Aberto</button>
            <button type="button" class="chip-btn" id="camPreCloseFefo">🔍 Close FEFO</button>
            <button type="button" class="chip-btn" id="camPreZoomIn">➕ Zoom Lento</button>
            <button type="button" class="chip-btn" id="camPreZoomOut">➖ Zoom Out</button>
          </div>
          <label class="insp-label">Zoom Inicial (A) <span>${(block.zoomStart ?? 1).toFixed(2)}×</span></label>
          <input id="inZoomA" type="range" min="0.8" max="1.8" step="0.02" value="${block.zoomStart ?? 1}" class="slider">
          <label class="insp-label">Zoom Final (B) <span>${(block.zoomEnd ?? 1).toFixed(2)}×</span></label>
          <input id="inZoomB" type="range" min="0.8" max="1.8" step="0.02" value="${block.zoomEnd ?? 1}" class="slider">
          <div class="grid-2">
            <label class="insp-label">Pan X A <input id="inPanXA" type="number" step="0.02" min="-0.4" max="0.4" value="${block.panXStart ?? 0}" class="field-input"></label>
            <label class="insp-label">Pan X B <input id="inPanXB" type="number" step="0.02" min="-0.4" max="0.4" value="${block.panXEnd ?? 0}" class="field-input"></label>
          </div>
        </div>`;

      document.getElementById('inZoomA').oninput = (e) => { block.zoomStart = parseFloat(e.target.value); renderFrame(currentTime, false); };
      document.getElementById('inZoomB').oninput = (e) => { block.zoomEnd = parseFloat(e.target.value); renderFrame(currentTime, false); };
      document.getElementById('inPanXA').onchange = (e) => { block.panXStart = parseFloat(e.target.value) || 0; renderFrame(currentTime, false); };
      document.getElementById('inPanXB').onchange = (e) => { block.panXEnd = parseFloat(e.target.value) || 0; renderFrame(currentTime, false); };
      document.getElementById('camPreOpen').onclick = () => { Object.assign(block, { zoomStart: 1, zoomEnd: 1, panXStart: 0, panXEnd: 0, panYStart: 0, panYEnd: 0, label: 'Plano Aberto' }); renderTimeline(); renderInspector(); renderFrame(currentTime, false); };
      document.getElementById('camPreCloseFefo').onclick = () => { Object.assign(block, { zoomStart: 1.25, zoomEnd: 1.32, panXStart: -0.06, panXEnd: -0.06, panYStart: 0.04, panYEnd: 0.04, label: 'Close FEFO' }); renderTimeline(); renderInspector(); renderFrame(currentTime, false); };
      document.getElementById('camPreZoomIn').onclick = () => { Object.assign(block, { zoomStart: 1.0, zoomEnd: 1.22, panXStart: 0, panXEnd: 0, label: 'Zoom Lento' }); renderTimeline(); renderInspector(); renderFrame(currentTime, false); };
      document.getElementById('camPreZoomOut').onclick = () => { Object.assign(block, { zoomStart: 1.2, zoomEnd: 0.98, panXStart: 0, panXEnd: 0, label: 'Zoom Out' }); renderTimeline(); renderInspector(); renderFrame(currentTime, false); };
    } else if (selected.track === 'lyrics') {
      titleEl.textContent = '💬 Inspetor: Letra & Animação';
      body.innerHTML = commonTimingHtml + `
        <div class="insp-group">
          <span class="insp-label">Texto do Verso</span>
          <input id="inLyricTxt" type="text" value="${escapeHtml(block.text || '')}" class="field-input">
        </div>` + buildSubtitleConfigHtml();
      document.getElementById('inLyricTxt').oninput = (e) => { block.text = e.target.value; renderTimeline(); renderFrame(currentTime, false); };
      bindSubtitleConfigEvents();
    }

    const inS = document.getElementById('inStart');
    const inE = document.getElementById('inEnd');
    if (inS && inE) {
      inS.onchange = () => { block.start = clamp(parseFloat(inS.value) || 0, 0, block.end - 0.25); renderTimeline(); renderFrame(currentTime, false); };
      inE.onchange = () => { block.end = clamp(parseFloat(inE.value) || 1, block.start + 0.25, project.duration); renderTimeline(); renderFrame(currentTime, false); };
    }
  }

  function buildPositionGroupHtml(block, hasFacing) {
    return `
      <div class="insp-group">
        <span class="insp-label">
          <span>Trajeto no Palco (Arraste na tela!)</span>
          ${hasFacing ? `<button type="button" id="btnFlipActor" class="btn-tool" style="min-height:26px; padding:2px 8px;">${(block.facing || 1) === 1 ? '⬅️ Esq' : '➡️ Dir'}</button>` : ''}
        </span>
        <div class="grid-3">
          <button type="button" class="chip-btn ${editAnchor === 'both' ? 'active' : ''}" data-anc="both">📍 Fixo (A=B)</button>
          <button type="button" class="chip-btn ${editAnchor === 'A' ? 'active' : ''}" data-anc="A">🟢 Ponto A</button>
          <button type="button" class="chip-btn ${editAnchor === 'B' ? 'active' : ''}" data-anc="B">🩷 Ponto B</button>
        </div>
        <div class="grid-3">
          <label class="insp-label">X A <input id="inXA" type="number" step="0.02" min="-0.7" max="0.7" value="${(block.xStart ?? 0).toFixed(2)}" class="field-input"></label>
          <label class="insp-label">Y A <input id="inYA" type="number" step="0.02" min="-0.6" max="0.4" value="${(block.yStart ?? 0).toFixed(2)}" class="field-input"></label>
          <label class="insp-label">Esc A <input id="inSA" type="number" step="0.05" min="0.3" max="1.8" value="${(block.scaleStart ?? 1).toFixed(2)}" class="field-input"></label>
        </div>
        <div class="grid-3">
          <label class="insp-label">X B <input id="inXB" type="number" step="0.02" min="-0.7" max="0.7" value="${(block.xEnd ?? 0).toFixed(2)}" class="field-input"></label>
          <label class="insp-label">Y B <input id="inYB" type="number" step="0.02" min="-0.6" max="0.4" value="${(block.yEnd ?? 0).toFixed(2)}" class="field-input"></label>
          <label class="insp-label">Esc B <input id="inSB" type="number" step="0.05" min="0.3" max="1.8" value="${(block.scaleEnd ?? 1).toFixed(2)}" class="field-input"></label>
        </div>
        <button type="button" id="btnCopyAB" class="btn-tool" style="justify-content:center;">📌 Copiar A → B (Ficar Parado)</button>
      </div>`;
  }

  function bindPositionGroupEvents(block, hasFacing) {
    document.querySelectorAll('[data-anc]').forEach(btn => btn.onclick = () => {
      editAnchor = btn.dataset.anc;
      renderInspector();
    });
    if (hasFacing) {
      document.getElementById('btnFlipActor').onclick = () => {
        block.facing = (block.facing || 1) * -1;
        renderInspector(); renderFrame(currentTime, false);
      };
    }
    document.getElementById('btnCopyAB').onclick = () => {
      block.xEnd = block.xStart; block.yEnd = block.yStart; block.scaleEnd = block.scaleStart;
      renderInspector(); renderFrame(currentTime, false);
    };
    const bindNum = (id, key) => {
      const el = document.getElementById(id);
      if (el) el.onchange = () => { block[key] = parseFloat(el.value) || 0; renderFrame(currentTime, false); };
    };
    bindNum('inXA', 'xStart'); bindNum('inYA', 'yStart'); bindNum('inSA', 'scaleStart');
    bindNum('inXB', 'xEnd');   bindNum('inYB', 'yEnd');   bindNum('inSB', 'scaleEnd');
  }

  // ---- INTERAÇÃO DIRETA NO PALCO (CLIQUE SELECIONA + ARRASTE MOVE A / B) ----
  let stageDrag = null;
  canvas.addEventListener('pointerdown', (e) => {
    const rect = canvas.getBoundingClientRect();
    const cx = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const cy = ((e.clientY - rect.top) / rect.height) * canvas.height;
    for (let i = stageHitboxes.length - 1; i >= 0; i--) {
      const hItem = stageHitboxes[i];
      const hw = (hItem.box.w || hItem.box.side) * 0.55;
      const hh = (hItem.box.h || hItem.box.side) * 0.55;
      if (Math.abs(cx - hItem.box.cx) <= hw && Math.abs(cy - hItem.box.cy) <= hh) {
        selected = { track: hItem.track, id: hItem.id };
        stageDrag = {
          block: hItem.block,
          startX: e.clientX,
          startY: e.clientY,
          xA: hItem.block.xStart || 0,
          yA: hItem.block.yStart || 0,
          xB: hItem.block.xEnd || 0,
          yB: hItem.block.yEnd || 0
        };
        canvas.setPointerCapture && canvas.setPointerCapture(e.pointerId);
        renderTimeline(); renderInspector(); renderFrame(currentTime, false);
        return;
      }
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!stageDrag) return;
    const rect = canvas.getBoundingClientRect();
    const dx = (e.clientX - stageDrag.startX) / rect.width;
    const dy = (e.clientY - stageDrag.startY) / rect.height;
    const b = stageDrag.block;
    if (editAnchor === 'A' || editAnchor === 'both') {
      b.xStart = clamp(Number((stageDrag.xA + dx).toFixed(3)), -0.7, 0.7);
      b.yStart = clamp(Number((stageDrag.yA + dy).toFixed(3)), -0.6, 0.4);
    }
    if (editAnchor === 'B' || editAnchor === 'both') {
      b.xEnd = clamp(Number((stageDrag.xB + dx).toFixed(3)), -0.7, 0.7);
      b.yEnd = clamp(Number((stageDrag.yB + dy).toFixed(3)), -0.6, 0.4);
    }
    renderFrame(currentTime, false);
  });

  canvas.addEventListener('pointerup', () => {
    if (stageDrag) {
      stageDrag = null;
      renderInspector();
    }
  });

  // ---- SCRUBBING NA RÉGUA / WAVEFORM ----
  let rulerScrubbing = false;
  const scrubFromPointer = (e) => {
    const box = document.getElementById('rulerWaveBox').getBoundingClientRect();
    const px = clamp(e.clientX - box.left, 0, box.width);
    seekTo(px / getPxPerSec());
  };
  document.getElementById('rulerWaveBox').addEventListener('pointerdown', (e) => {
    rulerScrubbing = true;
    scrubFromPointer(e);
  });
  window.addEventListener('pointermove', (e) => { if (rulerScrubbing) scrubFromPointer(e); });
  window.addEventListener('pointerup', () => { rulerScrubbing = false; });

  // ---- ADICIONAR BLOCOS (+) ----
  document.querySelectorAll('[data-add-track]').forEach(btn => {
    btn.onclick = () => {
      const track = btn.dataset.addTrack;
      const start = Number(currentTime.toFixed(2));
      const end = Math.min(project.duration, Number((start + 5).toFixed(2)));
      let block = null;

      if (track === 'scenarios') {
        block = { id: uid('sc'), start, end, scenario: 'parque', todStart: 0, todEnd: 0, transition: 'fade', transDur: 0.8 };
      } else if (track === 'camera') {
        block = { id: uid('cam'), start, end, zoomStart: 1, zoomEnd: 1.15, panXStart: 0, panXEnd: 0, panYStart: 0, panYEnd: 0, label: 'Zoom Suave' };
      } else if (track === 'fefo') {
        block = { id: uid('ff'), start, end, move: 'bounce', expr: 1, facing: 1, xStart: 0, yStart: 0, scaleStart: 1, xEnd: 0, yEnd: 0, scaleEnd: 1, zLayer: 'front', particles: 'none', label: 'Ação FEFO' };
      } else if (track === 'actors') {
        const firstCustom = (project.customActors || [])[0];
        const actorId = firstCustom ? firstCustom.id : 'crianca_piloto';
        const poseId = firstCustom ? firstCustom.poses[0].id : 'em_pe_acenando';
        block = { id: uid('ac'), start, end, actorId, poseId, motion: 'idle', facing: 1, xStart: 0.22, yStart: 0.02, scaleStart: 1, xEnd: 0.22, yEnd: 0.02, scaleEnd: 1, zLayer: 'mid', label: firstCustom ? firstCustom.name : 'Criança' };
      } else if (track === 'props') {
        const firstProp = (project.customProps || [])[0];
        block = { id: uid('pr'), start, end, propId: firstProp ? firstProp.id : 'notas_flutuantes', enterEffect: 'pop', xStart: 0, yStart: -0.22, scaleStart: 1, xEnd: 0, yEnd: -0.22, scaleEnd: 1, opacity: 1, zLayer: 'front', label: firstProp ? firstProp.name : 'Prop' };
      } else if (track === 'lyrics') {
        block = { id: uid('ly'), start, end, text: 'Novo verso da música' };
      }

      if (block) {
        project.tracks[track].push(block);
        selected = { track, id: block.id };
        renderTimeline(); renderInspector(); renderFrame(currentTime, false);
      }
    };
  });

  // ---- MODO DIRETOR AO VIVO (TECLADO) ----
  function cutAndInsertFefoKey(patch, label) {
    const t = Number(currentTime.toFixed(2));
    const cur = getActiveBlock('fefo', t);
    const base = cur ? JSON.parse(JSON.stringify(cur)) : {
      move: 'bounce', expr: 1, facing: 1, xStart: 0, yStart: 0, scaleStart: 1, xEnd: 0, yEnd: 0, scaleEnd: 1, zLayer: 'front', particles: 'none'
    };
    const origEnd = cur ? cur.end : Math.min(project.duration, t + 6);
    if (cur && t > cur.start + 0.2) cur.end = t;
    const nextBlock = Object.assign(base, patch, {
      id: uid('ff'),
      start: t,
      end: Math.max(t + 1.5, origEnd),
      xStart: base.xEnd ?? base.xStart ?? 0,
      yStart: base.yEnd ?? base.yStart ?? 0,
      scaleStart: base.scaleEnd ?? base.scaleStart ?? 1,
      label: label || patch.move || 'Direção ao Vivo'
    });
    project.tracks.fefo.push(nextBlock);
    selected = { track: 'fefo', id: nextBlock.id };
    renderTimeline(); renderInspector();
  }

  window.addEventListener('keydown', (e) => {
    const tag = (document.activeElement && document.activeElement.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (e.code === 'Space') {
      e.preventDefault();
      togglePlayback();
      return;
    }
    if (!directorMode) return;

    const k = e.key.toLowerCase();
    const moveKeys = { '1': 'bounce', '2': 'waddle', '3': 'sit', '4': 'wave', '5': 'jump', '6': 'curious', '7': 'sleep', '8': 'sing', '9': 'celebrate', '0': 'love' };
    if (moveKeys[k]) {
      cutAndInsertFefoKey({ move: moveKeys[k] }, `Diretor: ${moveKeys[k]}`);
    } else if (k === 'q') cutAndInsertFefoKey({ expr: 1 }, 'Expr #01 Feliz');
    else if (k === 'w') cutAndInsertFefoKey({ expr: 2 }, 'Expr #02 Calmo');
    else if (k === 'e') cutAndInsertFefoKey({ expr: 3 }, 'Expr #03 Sorrindo');
    else if (k === 'r') cutAndInsertFefoKey({ expr: 14 }, 'Expr #14 Corações');
    else if (k === 't') cutAndInsertFefoKey({ expr: 10 }, 'Expr #10 Dormindo');
    else if (k === 'f') {
      const cur = getActiveBlock('fefo', currentTime);
      if (cur) { cur.facing = (cur.facing || 1) * -1; renderInspector(); }
    } else if (k === 'a' || k === 'arrowleft') {
      const cur = getActiveBlock('fefo', currentTime);
      if (cur) { cur.xEnd = clamp((cur.xEnd ?? 0) - 0.06, -0.7, 0.7); cur.xStart = cur.xEnd; renderInspector(); }
    } else if (k === 'd' || k === 'arrowright') {
      const cur = getActiveBlock('fefo', currentTime);
      if (cur) { cur.xEnd = clamp((cur.xEnd ?? 0) + 0.06, -0.7, 0.7); cur.xStart = cur.xEnd; renderInspector(); }
    } else if (k === 'z' || k === 'x') {
      const t = Number(currentTime.toFixed(2));
      const curCam = getActiveBlock('camera', t);
      const origEnd = curCam ? curCam.end : Math.min(project.duration, t + 6);
      if (curCam && t > curCam.start + 0.2) curCam.end = t;
      const isClose = k === 'z';
      project.tracks.camera.push({
        id: uid('cam'), start: t, end: Math.max(t + 2, origEnd),
        zoomStart: isClose ? 1.05 : 1.22, zoomEnd: isClose ? 1.28 : 1.0,
        panXStart: 0, panXEnd: 0, panYStart: 0, panYEnd: 0,
        label: isClose ? 'Close Diretor' : 'Plano Aberto'
      });
      renderTimeline();
    } else if (k === 'n') {
      const sc = getActiveBlock('scenarios', currentTime);
      if (sc) { sc.todEnd = 1.0; renderInspector(); }
    }
  });

  // ---- CONTROLES DE TRANSPORTE & TOPO ----
  async function togglePlayback() {
    if (isPlaying) {
      isPlaying = false;
      if (hasAudio) audioEl.pause();
      document.getElementById('btnPlay').textContent = '▶ Play';
      return;
    }
    if (currentTime >= project.duration - 0.1) currentTime = 0;
    if (hasAudio) {
      ensureAudioGraph();
      if (audioCtx && audioCtx.state === 'suspended') await audioCtx.resume();
      audioEl.currentTime = Math.min(currentTime, audioEl.duration || currentTime);
      try { await audioEl.play(); } catch (err) {}
    }
    isPlaying = true;
    lastRafTime = performance.now();
    document.getElementById('btnPlay').textContent = '⏸ Pausar';
  }

  document.getElementById('btnPlay').onclick = togglePlayback;
  document.getElementById('btnRewind').onclick = () => seekTo(0);
  document.getElementById('txtProjectTitle').oninput = (e) => { project.title = e.target.value; };
  document.getElementById('inpBpm').onchange = (e) => { project.bpm = clamp(parseInt(e.target.value, 10) || 120, 40, 200); };
  document.getElementById('selAspect').onchange = (e) => { updateCanvasAspect(e.target.value); renderFrame(currentTime, false); };
  document.getElementById('slTimelineZoom').oninput = (e) => { timelineZoom = parseFloat(e.target.value); renderTimeline(); };

  document.getElementById('btnCalmToggle').onclick = () => {
    project.calmMotion = !project.calmMotion;
    document.getElementById('btnCalmToggle').classList.toggle('active', project.calmMotion);
    renderFrame(currentTime, false);
  };

  function syncSubtitleControlsUI() {
    const b = document.getElementById('btnSubtitles');
    const sel = document.getElementById('selSubtitleStyle');
    if (b) {
      b.classList.toggle('active', Boolean(project.showSubtitles));
      b.textContent = project.showSubtitles ? '💬 Legenda: Ativa' : '💬 Legenda: Desativada';
    }
    if (sel) {
      sel.value = project.subtitleStyle || 'star_bounce';
      sel.disabled = !project.showSubtitles;
    }
  }

  function buildSubtitleConfigHtml() {
    const st = project.subtitleStyle || 'star_bounce';
    const pos = project.subtitlePos || 'bottom';
    const sz = project.subtitleSize || 'md';
    const styleOpts = (Subtitles ? Subtitles.STYLES : []).map(s =>
      `<option value="${s.id}" ${s.id === st ? 'selected' : ''}>${s.label}</option>`
    ).join('');
    return `
      <div class="insp-group">
        <label class="insp-label" style="cursor:pointer;">
          <span>Exibir legenda da música no vídeo</span>
          <input id="inShowSubs" type="checkbox" ${project.showSubtitles ? 'checked' : ''}>
        </label>
        <span class="insp-label">Efeito de Animação</span>
        <select id="inSubStyle" class="field-select">${styleOpts}</select>
        <div class="grid-2">
          <label class="insp-label">Posição
            <select id="inSubPos" class="field-select">
              <option value="bottom" ${pos === 'bottom' ? 'selected' : ''}>Embaixo</option>
              <option value="top" ${pos === 'top' ? 'selected' : ''}>Em cima</option>
            </select>
          </label>
          <label class="insp-label">Tamanho
            <select id="inSubSize" class="field-select">
              <option value="sm" ${sz === 'sm' ? 'selected' : ''}>Compacto</option>
              <option value="md" ${sz === 'md' ? 'selected' : ''}>Médio</option>
              <option value="lg" ${sz === 'lg' ? 'selected' : ''}>Grande</option>
            </select>
          </label>
        </div>
      </div>`;
  }

  function bindSubtitleConfigEvents() {
    const chk = document.getElementById('inShowSubs');
    const st = document.getElementById('inSubStyle');
    const pos = document.getElementById('inSubPos');
    const sz = document.getElementById('inSubSize');
    if (chk) chk.onchange = () => {
      project.showSubtitles = chk.checked;
      syncSubtitleControlsUI();
      renderFrame(currentTime, false);
    };
    if (st) st.onchange = () => {
      project.subtitleStyle = st.value;
      syncSubtitleControlsUI();
      renderFrame(currentTime, false);
    };
    if (pos) pos.onchange = () => { project.subtitlePos = pos.value; renderFrame(currentTime, false); };
    if (sz) sz.onchange = () => { project.subtitleSize = sz.value; renderFrame(currentTime, false); };
  }

  document.getElementById('btnSubtitles').onclick = () => {
    project.showSubtitles = !project.showSubtitles;
    syncSubtitleControlsUI();
    renderInspector();
    renderFrame(currentTime, false);
  };

  document.getElementById('selSubtitleStyle').onchange = (e) => {
    project.subtitleStyle = e.target.value;
    syncSubtitleControlsUI();
    renderInspector();
    renderFrame(currentTime, false);
  };

  document.getElementById('btnDirectorMode').onclick = () => {
    directorMode = !directorMode;
    document.getElementById('btnDirectorMode').classList.toggle('active', directorMode);
    document.getElementById('directorPill').classList.toggle('active', directorMode);
    document.getElementById('directorCheat').classList.toggle('active', directorMode);
  };

  document.getElementById('btnLoadPilot').onclick = () => {
    applyProjectToUI(window.FefoPilotDorme.createProject());
  };

  document.getElementById('btnNewProj').onclick = () => {
    applyProjectToUI(createEmptyProject());
  };

  document.getElementById('btnSaveJson').onclick = () => {
    const blob = new Blob([JSON.stringify(project, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(project.title || 'clipe_fefo').toLowerCase().replace(/[^a-z0-9]+/g, '_')}.json`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  };

  document.getElementById('inpOpenJson').onchange = async (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      applyProjectToUI(parsed);
    } catch (err) {
      alert('Arquivo .json inválido para o Estúdio FEFO.');
    }
    e.target.value = '';
  };

  document.getElementById('inpAudio').onchange = async (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    if (audioObjectUrl) URL.revokeObjectURL(audioObjectUrl);
    audioObjectUrl = URL.createObjectURL(file);
    project.audioUrl = audioObjectUrl;
    project.audioName = file.name;
    const buf = await file.arrayBuffer();
    await loadAudioSource(audioObjectUrl, file.name, buf);
    e.target.value = '';
  };

  document.getElementById('btnSnapPng').onclick = () => {
    renderFrame(currentTime, true);
    canvas.toBlob((blob) => {
      renderFrame(currentTime, false);
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `fefo_frame_${Math.round(currentTime)}s.png`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 3000);
    }, 'image/png');
  };

  // ---- MODAIS NATIVOS (<dialog>) ----
  const dlgExport = document.getElementById('dlgExport');
  const dlgLyrics = document.getElementById('dlgLyrics');
  const dlgAsset = document.getElementById('dlgAsset');

  // Light-dismiss fallback para navegadores sem <dialog closedby="any">
  if (!('closedBy' in HTMLDialogElement.prototype)) {
    const outside = (e, d) => {
      const r = d.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    [dlgExport, dlgLyrics, dlgAsset].forEach(d => {
      let downOut = false;
      d.addEventListener('pointerdown', (e) => { downOut = outside(e, d); });
      d.addEventListener('pointerup', (e) => { if (downOut && outside(e, d) && !isExporting) d.close(); });
    });
  }

  [dlgExport, dlgLyrics, dlgAsset].forEach(d => {
    d.addEventListener('close', () => { d.returnValue = ''; });
  });

  // Modal Letra
  document.getElementById('btnEditLyrics').onclick = () => {
    const lines = (project.tracks.lyrics || []).map(l => {
      const m = Math.floor(l.start / 60);
      const s = Math.floor(l.start % 60);
      return `[${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}] ${l.text}`;
    });
    document.getElementById('txtLyricsBulk').value = lines.join('\n');
    dlgLyrics.showModal();
  };

  document.getElementById('btnApplyLyrics').onclick = () => {
    const rawLines = document.getElementById('txtLyricsBulk').value.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
    const parsed = [];
    const lrcRegex = /^\[(\d{1,2}):(\d{2}(?:\.\d+)?)\]\s*(.+)$/;
    const hasTimestamps = rawLines.some(l => lrcRegex.test(l));

    if (hasTimestamps) {
      rawLines.forEach(line => {
        const m = line.match(lrcRegex);
        if (m) {
          const t = parseInt(m[1], 10) * 60 + parseFloat(m[2]);
          parsed.push({ id: uid('ly'), start: t, end: t + 5, text: m[3] });
        }
      });
      parsed.sort((a, b) => a.start - b.start);
      for (let i = 0; i < parsed.length; i++) {
        parsed[i].end = i < parsed.length - 1 ? parsed[i + 1].start : project.duration;
      }
    } else if (rawLines.length > 0) {
      const step = project.duration / rawLines.length;
      rawLines.forEach((txt, i) => {
        parsed.push({ id: uid('ly'), start: Number((i * step).toFixed(2)), end: Number(((i + 1) * step).toFixed(2)), text: txt });
      });
    }
    project.tracks.lyrics = parsed;
    dlgLyrics.close();
    renderTimeline(); renderFrame(currentTime, false);
  };

  // Modal Upload Ator / Prop PNG
  function openAssetModal(kind) {
    assetModalKind = kind;
    document.getElementById('dlgAssetTitle').textContent = kind === 'actor'
      ? '👧 Adicionar Criança / Personagem (Poses PNG)'
      : '✨ Adicionar Objeto / Prop (PNG)';
    document.getElementById('txtAssetName').value = '';
    document.getElementById('inpAssetFiles').value = '';
    dlgAsset.showModal();
  }
  document.getElementById('btnAddActorAsset').onclick = () => openAssetModal('actor');
  document.getElementById('btnAddPropAsset').onclick = () => openAssetModal('prop');

  function fileToResizedDataUrl(file, maxDim = 1024) {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
          const c = document.createElement('canvas');
          c.width = Math.round(img.width * scale);
          c.height = Math.round(img.height * scale);
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          resolve(c.toDataURL('image/png'));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  document.getElementById('btnSaveAsset').onclick = async () => {
    const files = Array.from(document.getElementById('inpAssetFiles').files || []);
    if (files.length === 0) return;
    const baseName = document.getElementById('txtAssetName').value.trim() || files[0].name.replace(/\.[^.]+$/, '');
    const start = Number(currentTime.toFixed(2));
    const end = Math.min(project.duration, Number((start + 6).toFixed(2)));

    if (assetModalKind === 'actor') {
      const poses = [];
      for (const f of files) {
        const dataUrl = await fileToResizedDataUrl(f, 1024);
        poses.push({ id: uid('pose'), name: f.name.replace(/\.[^.]+$/, ''), dataUrl });
      }
      const actor = { id: uid('act'), name: `🧒 ${baseName}`, poses };
      project.customActors = project.customActors || [];
      project.customActors.push(actor);
      const block = {
        id: uid('ac'), start, end, actorId: actor.id, poseId: poses[0].id,
        motion: 'idle', facing: 1, xStart: 0.2, yStart: 0.02, scaleStart: 1, xEnd: 0.2, yEnd: 0.02, scaleEnd: 1,
        zLayer: 'mid', label: baseName
      };
      project.tracks.actors.push(block);
      selected = { track: 'actors', id: block.id };
    } else {
      const dataUrl = await fileToResizedDataUrl(files[0], 1024);
      const prop = { id: uid('cprop'), icon: '🖼️', name: baseName, dataUrl };
      project.customProps = project.customProps || [];
      project.customProps.push(prop);
      const block = {
        id: uid('pr'), start, end, propId: prop.id, enterEffect: 'pop',
        xStart: 0, yStart: -0.2, scaleStart: 1, xEnd: 0, yEnd: -0.2, scaleEnd: 1,
        opacity: 1, zLayer: 'front', label: baseName
      };
      project.tracks.props.push(block);
      selected = { track: 'props', id: block.id };
    }
    dlgAsset.close();
    renderTimeline(); renderInspector(); renderFrame(currentTime, false);
  };

  // ---- EXPORTAÇÃO DE VÍDEO ----
  function pickMime(hasAudioTrack, pref) {
    const mp4 = hasAudioTrack
      ? ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4;codecs=avc1', 'video/mp4']
      : ['video/mp4;codecs=avc1.42E01E', 'video/mp4'];
    const webm = hasAudioTrack
      ? ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm']
      : ['video/webm;codecs=vp9', 'video/webm'];
    if (pref === 'mp4') {
      const m = mp4.find(x => MediaRecorder.isTypeSupported(x));
      if (m) return { mime: m, ext: 'mp4', fallback: false };
      return { mime: webm.find(x => MediaRecorder.isTypeSupported(x)) || '', ext: 'webm', fallback: true };
    }
    return { mime: webm.find(x => MediaRecorder.isTypeSupported(x)) || '', ext: 'webm', fallback: false };
  }

  document.getElementById('btnOpenExport').onclick = () => {
    document.getElementById('expStart').value = 0;
    document.getElementById('expEnd').value = project.duration;
    document.getElementById('expProgressFill').style.width = '0%';
    document.getElementById('expStatusMsg').textContent = 'Pronto para gravar com áudio e transições.';
    dlgExport.showModal();
  };

  document.getElementById('btnCancelExport').onclick = () => {
    if (isExporting) finishExport();
    else dlgExport.close();
  };

  document.getElementById('btnStartExport').onclick = async () => {
    if (isExporting) return;
    if (typeof MediaRecorder === 'undefined') {
      document.getElementById('expStatusMsg').textContent = 'MediaRecorder não suportado neste navegador.';
      return;
    }
    const [rw, rh] = document.getElementById('expRes').value.split('x').map(Number);
    const fps = parseInt(document.getElementById('expFps').value, 10) || 30;
    const fmt = document.getElementById('expFmt').value;
    exportStart = clamp(parseFloat(document.getElementById('expStart').value) || 0, 0, project.duration - 0.5);
    exportEnd = clamp(parseFloat(document.getElementById('expEnd').value) || project.duration, exportStart + 0.5, project.duration);

    canvas.width = rw;
    canvas.height = rh;

    const stream = canvas.captureStream(fps);
    let includesAudio = false;
    if (hasAudio) {
      ensureAudioGraph();
      if (audioCtx && audioCtx.state === 'suspended') await audioCtx.resume();
      const tracks = audioDestNode ? audioDestNode.stream.getAudioTracks() : [];
      if (tracks.length > 0) {
        stream.addTrack(tracks[0]);
        includesAudio = true;
      }
    }

    const picked = pickMime(includesAudio, fmt);
    recordedChunks = [];
    try {
      const opts = { videoBitsPerSecond: 10000000 };
      if (picked.mime) opts.mimeType = picked.mime;
      mediaRecorder = new MediaRecorder(stream, opts);
    } catch (err) {
      document.getElementById('expStatusMsg').textContent = `Erro: ${err.message}`;
      return;
    }

    mediaRecorder.ondataavailable = (e) => { if (e.data && e.data.size > 0) recordedChunks.push(e.data); };
    mediaRecorder.onstop = () => {
      const blob = new Blob(recordedChunks, { type: picked.mime || `video/${picked.ext}` });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${(project.title || 'clipe_fefo').toLowerCase().replace(/[^a-z0-9]+/g, '_')}.${picked.ext}`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      const note = picked.fallback ? ' (salvo em .webm)' : '';
      document.getElementById('expStatusMsg').textContent = `✓ Exportado (${(blob.size / (1024 * 1024)).toFixed(2)} MB)${note}!`;
      document.getElementById('btnStartExport').disabled = false;
      updateCanvasAspect(project.aspect || '16:9');
    };

    isExporting = true;
    document.getElementById('btnStartExport').disabled = true;
    currentTime = exportStart;
    if (hasAudio) {
      audioEl.currentTime = exportStart;
      try { await audioEl.play(); } catch (err) {}
    }
    isPlaying = true;
    lastRafTime = performance.now();
    mediaRecorder.start(250);
  };

  function finishExport() {
    if (!isExporting) return;
    isExporting = false;
    isPlaying = false;
    if (hasAudio) audioEl.pause();
    document.getElementById('btnPlay').textContent = '▶ Play';
    if (mediaRecorder && mediaRecorder.state !== 'inactive') mediaRecorder.stop();
  }

  // ---- LOOP PRINCIPAL ----
  function tick(now) {
    const dt = Math.min(0.05, Math.max(0, (now - lastRafTime) / 1000));
    lastRafTime = now;

    if (isPlaying) {
      if (hasAudio && !audioEl.paused) {
        currentTime = audioEl.currentTime;
      } else {
        currentTime += dt;
      }

      if (isExporting) {
        const pct = clamp(((currentTime - exportStart) / Math.max(0.1, exportEnd - exportStart)) * 100, 0, 100);
        document.getElementById('expProgressFill').style.width = `${pct.toFixed(1)}%`;
        document.getElementById('expStatusMsg').textContent = `Gravando ${formatTime(currentTime)} / ${formatTime(exportEnd)}...`;
        if (currentTime >= exportEnd) finishExport();
      } else if (currentTime >= project.duration) {
        currentTime = project.duration;
        isPlaying = false;
        if (hasAudio) audioEl.pause();
        document.getElementById('btnPlay').textContent = '▶ Play';
      }
      updateTimeUI();
    }

    renderFrame(currentTime, isExporting);
    requestAnimationFrame(tick);
  }

  window.addEventListener('resize', drawRulerAndWave);

  window.addEventListener('DOMContentLoaded', () => {
    Actors.initAssets((loaded, total) => {
      const el = document.getElementById('assetStatus');
      if (loaded >= total) {
        el.textContent = `✓ Pronto (${total} assets)`;
        el.style.color = '#34d399';
      } else {
        el.textContent = `Carregando ${loaded}/${total}`;
      }
    });

    applyProjectToUI(window.FefoPilotDorme.createProject());
    requestAnimationFrame(tick);
  });
})();
