// FEFO Estúdio de Clipes — Motor de Legendas Animadas (Karaokê Infantil / TEA-Friendly)
(function (global) {
  'use strict';

  const STYLES = [
    { id: 'star_bounce',    label: '⭐ Estrelinha Pulando' },
    { id: 'ball_bounce',    label: '🟣 Bolinha Mágica Pulando' },
    { id: 'word_highlight', label: '🌈 Destaque por Palavra' },
    { id: 'fill_sweep',     label: '✨ Preenchimento Karaokê' },
    { id: 'simple_pill',    label: '💬 Suave (TEA)' }
  ];

  function clamp(v, lo, hi) {
    return v < lo ? lo : (v > hi ? hi : v);
  }

  function isRealWord(token) {
    return /[a-zA-ZÀ-ÿ0-9]/.test(token);
  }

  function buildWordLayout(ctx, text, maxLineW, fontSize, spaceW) {
    const rawTokens = String(text || '').trim().split(/\s+/).filter(Boolean);
    if (rawTokens.length === 0) return { lines: [], tokens: [] };

    // Medir larguras e tentar balancear em até 2 linhas
    const measured = rawTokens.map(tok => ({
      text: tok,
      w: ctx.measureText(tok).width,
      real: isRealWord(tok),
      weight: isRealWord(tok) ? Math.max(2, tok.replace(/[^a-zA-ZÀ-ÿ0-9]/g, '').length) : 0
    }));

    const lines = [];
    let curLine = [];
    let curW = 0;
    for (let i = 0; i < measured.length; i++) {
      const m = measured[i];
      const nextW = curLine.length === 0 ? m.w : curW + spaceW + m.w;
      if (curLine.length > 0 && nextW > maxLineW && lines.length === 0) {
        lines.push(curLine);
        curLine = [m];
        curW = m.w;
      } else {
        curLine.push(m);
        curW = nextW;
      }
    }
    if (curLine.length > 0) lines.push(curLine);

    return { lines, tokens: measured };
  }

  function drawStar(ctx, x, y, outerR, innerR, rot) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot || 0);
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function draw(ctx, w, h, lyricBlock, t, opts) {
    if (!lyricBlock || !lyricBlock.text) return;
    const style = (opts && opts.style) || 'star_bounce';
    const pos = (opts && opts.pos) || 'bottom';
    const sizeKey = (opts && opts.size) || 'md';
    const calmMotion = Boolean(opts && opts.calmMotion);

    const u = Math.max(0.45, Math.min(w, h) / 1080);
    const sizeMult = sizeKey === 'lg' ? 1.24 : (sizeKey === 'sm' ? 0.82 : 1.0);
    const fontSize = Math.round(38 * u * sizeMult);
    const lineH = fontSize * 1.28;
    const spaceW = fontSize * 0.28;
    const padX = 34 * u * sizeMult;
    const padY = 18 * u * sizeMult;

    const len = Math.max(0.2, lyricBlock.end - lyricBlock.start);
    const elapsed = t - lyricBlock.start;
    const globalProg = clamp(elapsed / len, 0, 1);

    // Fade de entrada/saída suave da pílula
    let boxAlpha = 1;
    if (elapsed < 0.2) boxAlpha = clamp(elapsed / 0.2, 0, 1);
    else if (lyricBlock.end - t < 0.2) boxAlpha = clamp((lyricBlock.end - t) / 0.2, 0, 1);

    ctx.save();
    ctx.globalAlpha = boxAlpha;
    ctx.font = `800 ${fontSize}px Comfortaa, Nunito, sans-serif`;

    const maxLineW = w * 0.82;
    const { lines, tokens } = buildWordLayout(ctx, lyricBlock.text, maxLineW, fontSize, spaceW);
    if (lines.length === 0) {
      ctx.restore();
      return;
    }

    // Calcular larguras das linhas e posicionar centro (cx, cy) de cada token
    let maxActualW = 0;
    const lineWidths = lines.map(line => {
      const lw = line.reduce((acc, tok, idx) => acc + tok.w + (idx > 0 ? spaceW : 0), 0);
      if (lw > maxActualW) maxActualW = lw;
      return lw;
    });

    const boxW = Math.min(w * 0.92, maxActualW + padX * 2);
    const boxH = lines.length * lineH + padY * 2;
    const boxX = (w - boxW) / 2;
    const marginY = (pos === 'top' ? 30 : 34) * u;
    const boxY = pos === 'top' ? marginY : (h - boxH - marginY);

    // Fundo da pílula translúcida com borda suave
    ctx.fillStyle = 'rgba(9, 14, 26, 0.78)';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
    ctx.lineWidth = Math.max(2, 2.5 * u);
    ctx.beginPath();
    ctx.roundRect(boxX, boxY, boxW, boxH, Math.min(34 * u, boxH * 0.45));
    ctx.fill();
    ctx.stroke();

    // Calcular coordenadas de cada palavra
    lines.forEach((line, lIdx) => {
      const lw = lineWidths[lIdx];
      let cursorX = (w - lw) / 2;
      const lineCenterY = boxY + padY + lineH * (lIdx + 0.5);
      line.forEach((tok, tIdx) => {
        tok.cx = cursorX + tok.w / 2;
        tok.cy = lineCenterY;
        cursorX += tok.w + (tIdx < line.length - 1 ? spaceW : 0);
      });
    });

    // Mapear janelas temporais [startFrac, endFrac] nas palavras reais
    const realTokens = tokens.filter(tok => tok.real);
    const activeList = realTokens.length > 0 ? realTokens : tokens;
    const totalWeight = activeList.reduce((acc, tok) => acc + (tok.weight || 2), 0) || 1;
    let accW = 0;
    activeList.forEach((tok, idx) => {
      const wgt = tok.weight || 2;
      tok.startFrac = accW / totalWeight;
      accW += wgt;
      tok.endFrac = idx === activeList.length - 1 ? 1 : accW / totalWeight;
    });

    let activeIdx = 0;
    for (let i = 0; i < activeList.length; i++) {
      if (globalProg >= activeList[i].startFrac && globalProg <= activeList[i].endFrac) {
        activeIdx = i;
        break;
      }
      if (globalProg > activeList[i].endFrac) activeIdx = i;
    }
    const activeTok = activeList[activeIdx];
    const span = Math.max(0.01, activeTok.endFrac - activeTok.startFrac);
    const localProg = clamp((globalProg - activeTok.startFrac) / span, 0, 1);

    // Desenhar palavras conforme o estilo escolhido
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    if (style === 'fill_sweep') {
      // Base branca
      ctx.lineWidth = Math.max(2, 4 * u);
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.9)';
      tokens.forEach(tok => {
        ctx.strokeText(tok.text, tok.cx, tok.cy);
        ctx.fillStyle = '#e2e8f0';
        ctx.fillText(tok.text, tok.cx, tok.cy);
      });
      // Preenchimento progressivo em dourado/rosa
      lines.forEach((line, lIdx) => {
        const lw = lineWidths[lIdx];
        const lineStartX = (w - lw) / 2;
        const lineProgStart = lIdx / lines.length;
        const lineProgEnd = (lIdx + 1) / lines.length;
        const lineFrac = clamp((globalProg - lineProgStart) / (lineProgEnd - lineProgStart), 0, 1);
        if (lineFrac <= 0) return;

        ctx.save();
        ctx.beginPath();
        ctx.rect(lineStartX - 6 * u, boxY, (lw + 12 * u) * lineFrac, boxH);
        ctx.clip();
        line.forEach(tok => {
          ctx.fillStyle = '#fde047';
          ctx.fillText(tok.text, tok.cx, tok.cy);
        });
        ctx.restore();
      });
    } else {
      tokens.forEach(tok => {
        const isCurrent = tok === activeTok && style !== 'simple_pill';
        const isPast = tok.real && tok.endFrac != null && globalProg > tok.endFrac && style !== 'simple_pill';

        ctx.save();
        ctx.translate(tok.cx, tok.cy);

        if (isCurrent) {
          const popScale = style === 'word_highlight'
            ? (1.08 + Math.sin(localProg * Math.PI) * 0.05)
            : (1.0 + Math.sin(localProg * Math.PI) * 0.08);
          ctx.scale(popScale, popScale);

          if (style === 'word_highlight') {
            const pw = tok.w + 18 * u;
            const ph = fontSize * 1.15;
            const g = ctx.createLinearGradient(-pw / 2, 0, pw / 2, 0);
            g.addColorStop(0, 'rgba(244, 114, 182, 0.85)');
            g.addColorStop(1, 'rgba(139, 92, 246, 0.85)');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.roundRect(-pw / 2, -ph / 2, pw, ph, ph / 2);
            ctx.fill();
          }
        }

        ctx.lineWidth = Math.max(2, 4 * u);
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.92)';
        ctx.strokeText(tok.text, 0, 0);

        if (isCurrent) {
          ctx.fillStyle = style === 'word_highlight' ? '#ffffff' : '#fde047';
        } else if (isPast) {
          ctx.fillStyle = '#bae6fd';
        } else {
          ctx.fillStyle = '#f8fafc';
        }
        ctx.fillText(tok.text, 0, 0);
        ctx.restore();
      });
    }

    // Objeto saltitante (Estrelinha ou Bolinha Mágica) acima da palavra ativa
    if ((style === 'star_bounce' || style === 'ball_bounce') && activeTok) {
      const nextTok = activeList[Math.min(activeList.length - 1, activeIdx + 1)];
      const sameLine = nextTok && Math.abs(nextTok.cy - activeTok.cy) < 4;
      const jumpX = sameLine
        ? activeTok.cx + (nextTok.cx - activeTok.cx) * Math.max(0, (localProg - 0.35) / 0.65) * 0.65
        : activeTok.cx;

      const arcH = (calmMotion ? 22 : 38) * u * sizeMult;
      const bounce = Math.sin(localProg * Math.PI);
      const baseTopY = activeTok.cy - fontSize * 0.82;
      const objY = baseTopY - bounce * arcH;

      ctx.save();
      if (style === 'star_bounce') {
        const starR = 16 * u * sizeMult;
        ctx.fillStyle = '#fde047';
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = Math.max(1.5, 2.5 * u);
        ctx.shadowColor = '#fde047';
        ctx.shadowBlur = 16 * u;
        const spin = Math.sin(localProg * Math.PI) * 0.35;
        drawStar(ctx, jumpX, objY, starR, starR * 0.46, spin);

        // Brilhinho extra ao redor
        ctx.shadowBlur = 0;
        ctx.fillStyle = 'rgba(254, 249, 195, 0.9)';
        ctx.beginPath();
        ctx.arc(jumpX - starR * 1.15, objY + 4 * u, 2.6 * u, 0, Math.PI * 2);
        ctx.arc(jumpX + starR * 1.15, objY - 2 * u, 2.2 * u, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Bolinha Mágica (Sing-Along clássico) com squash ao tocar
        const ballR = 13 * u * sizeMult;
        const squash = bounce < 0.15 ? 1.18 : 1.0;
        const stretch = bounce < 0.15 ? 0.84 : 1.0;
        ctx.translate(jumpX, objY);
        ctx.scale(squash, stretch);
        const grad = ctx.createRadialGradient(-ballR * 0.3, -ballR * 0.3, ballR * 0.1, 0, 0, ballR);
        grad.addColorStop(0, '#fbcfe8');
        grad.addColorStop(0.55, '#f472b6');
        grad.addColorStop(1, '#9333ea');
        ctx.shadowColor = '#f472b6';
        ctx.shadowBlur = 14 * u;
        ctx.fillStyle = grad;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = Math.max(1.5, 2 * u);
        ctx.beginPath();
        ctx.arc(0, 0, ballR, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    ctx.restore();
  }

  global.FefoStudioSubtitles = {
    STYLES,
    draw
  };
})(window);
