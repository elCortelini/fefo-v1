// FEFO — Partículas Pastel Suaves & Sons Lúdicos (TEA-Friendly)
(function (global) {
  'use strict';

  const particles = [];
  let spawnTimer = 0;
  let audioCtx = null;

  function ensureFxAudio() {
    if (!audioCtx) {
      const Ctx = global.AudioContext || global.webkitAudioContext;
      if (Ctx) audioCtx = new Ctx();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playTone(freqStart, freqEnd, duration, vol = 0.06, type = 'sine') {
    const ctx = ensureFxAudio();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(freqEnd, now + duration);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function playTapChime() {
    playTone(523.25, 659.25, 0.16, 0.065, 'sine');
    setTimeout(() => playTone(659.25, 783.99, 0.20, 0.055, 'triangle'), 75);
  }

  function playSoftPop() {
    playTone(392, 523.25, 0.09, 0.04, 'sine');
  }

  function spawnParticle(p) {
    if (particles.length >= 65) particles.shift();
    particles.push(p);
  }

  function burstHearts(x, y, scale = 1) {
    const colors = ['#f9a8d4', '#fbcfe8', '#c084fc', '#93c5fd', '#fde68a'];
    for (let i = 0; i < 7; i++) {
      const ang = -Math.PI * 0.85 + (i / 6) * (Math.PI * 0.7);
      const speed = (65 + Math.random() * 55) * scale;
      spawnParticle({
        kind: 'heart',
        x: x + (Math.random() - 0.5) * 35 * scale,
        y: y + (Math.random() - 0.5) * 20 * scale,
        vx: Math.cos(ang) * speed,
        vy: Math.sin(ang) * speed - 20 * scale,
        life: 0,
        maxLife: 1.15 + Math.random() * 0.45,
        size: (13 + Math.random() * 7) * scale,
        color: colors[i % colors.length],
        rot: (Math.random() - 0.5) * 0.4
      });
    }
  }

  function emitAmbient(geom, opts) {
    const { animMode, timeOfDay, calmMotion, fefoCenterX, fefoTopY, fefoSize } = opts;
    const u = Math.max(0.5, geom.h / 1080);
    const rate = calmMotion ? 0.85 : 0.42;

    if (animMode === 'sing') {
      spawnParticle({
        kind: 'note',
        label: Math.random() > 0.45 ? '♪' : '♫',
        x: fefoCenterX + (Math.random() - 0.5) * fefoSize * 0.35,
        y: fefoTopY + fefoSize * 0.12,
        vx: (Math.random() - 0.5) * 28 * u,
        vy: -(48 + Math.random() * 32) * u,
        life: 0,
        maxLife: 1.8,
        size: 26 * u,
        color: ['#f472b6', '#38bdf8', '#c084fc', '#fbbf24'][Math.floor(Math.random() * 4)],
        rot: (Math.random() - 0.5) * 0.3
      });
      return rate;
    }

    if (animMode === 'love') {
      spawnParticle({
        kind: 'heart',
        x: fefoCenterX + (Math.random() - 0.5) * fefoSize * 0.45,
        y: fefoTopY + fefoSize * 0.15,
        vx: (Math.random() - 0.5) * 22 * u,
        vy: -(42 + Math.random() * 25) * u,
        life: 0,
        maxLife: 1.9,
        size: 16 * u,
        color: ['#f9a8d4', '#fda4af', '#c084fc'][Math.floor(Math.random() * 3)],
        rot: (Math.random() - 0.5) * 0.25
      });
      return rate * 1.1;
    }

    if (animMode === 'sleep') {
      spawnParticle({
        kind: 'text',
        label: Math.random() > 0.4 ? 'Z' : 'z',
        x: fefoCenterX + fefoSize * 0.16,
        y: fefoTopY + fefoSize * 0.08,
        vx: 16 * u,
        vy: -(28 + Math.random() * 14) * u,
        life: 0,
        maxLife: 2.3,
        size: 24 * u,
        color: timeOfDay === 'noite' ? '#e0e7ff' : '#64748b',
        rot: 0.12
      });
      return rate * 1.8;
    }

    if (animMode === 'celebrate' || animMode === 'jump') {
      spawnParticle({
        kind: 'confetti',
        x: fefoCenterX + (Math.random() - 0.5) * fefoSize * 0.9,
        y: fefoTopY - 20 * u,
        vx: (Math.random() - 0.5) * 60 * u,
        vy: (35 + Math.random() * 45) * u,
        life: 0,
        maxLife: 1.9,
        size: (8 + Math.random() * 5) * u,
        color: ['#fbcfe8', '#fde68a', '#a7f3d0', '#bae6fd', '#ddd6fe'][Math.floor(Math.random() * 5)],
        rot: Math.random() * Math.PI
      });
      return rate * 0.6;
    }

    if (timeOfDay === 'noite') {
      spawnParticle({
        kind: 'firefly',
        x: Math.random() * geom.w,
        y: geom.h * (0.25 + Math.random() * 0.6),
        vx: (Math.random() - 0.5) * 18 * u,
        vy: -(8 + Math.random() * 12) * u,
        life: 0,
        maxLife: 2.8,
        size: (4.5 + Math.random() * 3) * u,
        color: '#fef08a',
        rot: 0
      });
      return rate * 1.2;
    }

    return rate;
  }

  function drawHeart(ctx, size) {
    const s = size * 0.06;
    ctx.beginPath();
    ctx.moveTo(0, 6 * s);
    ctx.bezierCurveTo(-12 * s, -4 * s, -12 * s, -14 * s, 0, -6 * s);
    ctx.bezierCurveTo(12 * s, -14 * s, 12 * s, -4 * s, 0, 6 * s);
    ctx.fill();
  }

  function updateAndDraw(ctx, geom, opts) {
    const { dt, enabled, calmMotion } = opts;
    if (!enabled) {
      particles.length = 0;
      return;
    }

    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      spawnTimer = emitAmbient(geom, opts);
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        particles.splice(i, 1);
        continue;
      }
      const prog = p.life / p.maxLife;
      const alpha = prog < 0.15 ? prog / 0.15 : Math.max(0, 1 - (prog - 0.15) / 0.85);
      const speedMul = calmMotion ? 0.55 : 1.0;

      p.x += p.vx * dt * speedMul;
      p.y += p.vy * dt * speedMul;

      ctx.save();
      ctx.globalAlpha = alpha * 0.9;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot + Math.sin(p.life * 3) * 0.12);
      ctx.fillStyle = p.color;

      if (p.kind === 'heart') {
        drawHeart(ctx, p.size);
      } else if (p.kind === 'note' || p.kind === 'text') {
        ctx.font = `800 ${Math.round(p.size)}px Nunito, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(p.label, 0, 0);
      } else if (p.kind === 'confetti') {
        ctx.beginPath();
        ctx.roundRect(-p.size, -p.size * 0.55, p.size * 2, p.size * 1.1, p.size * 0.4);
        ctx.fill();
      } else if (p.kind === 'firefly') {
        ctx.shadowColor = p.color;
        ctx.shadowBlur = p.size * 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  global.FefoEffects = {
    burstHearts,
    updateAndDraw,
    playTapChime,
    playSoftPop
  };
})(window);
