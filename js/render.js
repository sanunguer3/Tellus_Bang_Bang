// Renderização do canvas: arena temática, sprites de verdade, caixas, perigos
// e avisos flutuantes acima dos personagens.
(function (T) {
  'use strict';

  const PAD = 36;             // margem escura em volta da arena
  const TS = 1.5;             // escala interna dos sprites
  const MAX_ARENAS = 2;       // caches de arena mantidos em memória
  const arenas = new Map();   // cache por arena + raio inicial + resolução
  const tokens = new WeakMap(); // cache de sprite por campeão
  const dots = new Map();

  // Sprites dos campeões: fator aplicado sobre a arte 36×44.
  const SPR = 1.95;
  const SPR_W = 36 * SPR;
  const SPR_H = 44 * SPR;

  T.cw = 0;
  T.ch = 0;
  T.sc = 1;
  T.cv = null;
  T.cx = null;
  T._infoTxt = '';

  function roundRect(g, x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    g.beginPath();
    g.moveTo(x + rr, y);
    g.arcTo(x + w, y, x + w, y + h, rr);
    g.arcTo(x + w, y + h, x, y + h, rr);
    g.arcTo(x, y + h, x, y, rr);
    g.arcTo(x, y, x + w, y, rr);
    g.closePath();
  }

  function arenaKey(arena, R0, px) {
    return arena.id + '|' + Math.round(R0) + '|' + px.toFixed(2);
  }

  // Piso e fosso desenhados uma vez por arena/raio, na resolução em que vão
  // aparecer na tela (evita downscales gigantes a cada quadro).
  function buildArena(arena, R0, px) {
    const side = (R0 + PAD) * 2;
    const res = Math.max(64, Math.round(side * px));

    const pit = document.createElement('canvas');
    pit.width = pit.height = res;
    let g = pit.getContext('2d');
    g.scale(res / side, res / side);
    g.translate(R0 + PAD, R0 + PAD);
    const halo = g.createRadialGradient(0, 0, R0 * 0.7, 0, 0, R0 + PAD);
    halo.addColorStop(0, T.rgba(arena.accent, 0.14));
    halo.addColorStop(0.65, '#151b17');
    halo.addColorStop(1, '#0a0f0c');
    g.fillStyle = halo;
    g.beginPath();
    g.arc(0, 0, R0 + PAD, 0, Math.PI * 2);
    g.fill();

    const floor = document.createElement('canvas');
    floor.width = floor.height = res;
    g = floor.getContext('2d');
    g.scale(res / side, res / side);
    g.translate(R0 + PAD, R0 + PAD);
    const grd = g.createRadialGradient(0, -R0 * 0.3, R0 * 0.08, 0, 0, R0);
    grd.addColorStop(0, arena.floor);
    grd.addColorStop(1, arena.floor2);
    g.fillStyle = grd;
    g.beginPath();
    g.arc(0, 0, R0, 0, Math.PI * 2);
    g.fill();

    g.save();
    g.beginPath();
    g.arc(0, 0, R0, 0, Math.PI * 2);
    g.clip();

    // Grade circular comum a todas as arenas.
    g.strokeStyle = 'rgba(0,0,0,.16)';
    g.lineWidth = 1.4;
    for (let r = 44; r < R0; r += 44) {
      g.beginPath();
      g.arc(0, 0, r, 0, Math.PI * 2);
      g.stroke();
    }
    for (let a = 0; a < 6.28; a += 0.523) {
      g.beginPath();
      g.moveTo(Math.cos(a) * 44, Math.sin(a) * 44);
      g.lineTo(Math.cos(a) * R0, Math.sin(a) * R0);
      g.stroke();
    }

    // Detalhes por tema.
    const accent = T.rgba(arena.accent, 0.5);
    if (arena.hazard === 'burn') {
      g.fillStyle = 'rgba(251,146,60,.22)';
      for (let i = 0; i < 34; i++) {
        const a = Math.random() * 6.28;
        const r = Math.random() * R0 * 0.94;
        g.beginPath();
        g.arc(Math.cos(a) * r, Math.sin(a) * r, 1 + Math.random() * 2.6, 0, 6.28);
        g.fill();
      }
    } else if (arena.hazard === 'slow') {
      g.strokeStyle = 'rgba(224,242,254,.30)';
      g.lineWidth = 1;
      for (let i = 0; i < 24; i++) {
        const a = Math.random() * 6.28;
        const r = Math.random() * R0 * 0.9;
        const x = Math.cos(a) * r;
        const y = Math.sin(a) * r;
        g.beginPath();
        for (let k = 0; k < 3; k++) {
          const ang = k * Math.PI / 3;
          g.moveTo(x, y);
          g.lineTo(x + Math.cos(ang) * 6, y + Math.sin(ang) * 6);
        }
        g.stroke();
      }
    } else if (arena.hazard === 'shock') {
      g.strokeStyle = 'rgba(253,224,71,.26)';
      g.lineWidth = 1.4;
      for (let i = 0; i < 14; i++) {
        let x = (Math.random() * 2 - 1) * R0 * 0.85;
        let y = (Math.random() * 2 - 1) * R0 * 0.85;
        g.beginPath();
        g.moveTo(x, y);
        for (let k = 0; k < 4; k++) {
          x += (Math.random() * 2 - 1) * 16;
          y += (Math.random() * 2 - 1) * 16;
          g.lineTo(x, y);
        }
        g.stroke();
      }
    } else if (arena.hazard === 'gust') {
      g.strokeStyle = 'rgba(94,234,212,.24)';
      g.lineWidth = 1.6;
      for (let i = 0; i < 12; i++) {
        const a = Math.random() * 6.28;
        const r = Math.random() * R0 * 0.8;
        g.beginPath();
        g.arc(Math.cos(a) * r, Math.sin(a) * r, 10 + Math.random() * 16, a, a + 2.2);
        g.stroke();
      }
    } else if (arena.hazard === 'spike') {
      g.fillStyle = 'rgba(163,230,53,.20)';
      for (let i = 0; i < 26; i++) {
        const a = Math.random() * 6.28;
        const r = Math.random() * R0 * 0.9;
        const x = Math.cos(a) * r;
        const y = Math.sin(a) * r;
        g.beginPath();
        g.moveTo(x, y - 5);
        g.lineTo(x + 3, y + 3);
        g.lineTo(x - 3, y + 3);
        g.closePath();
        g.fill();
      }
    } else {
      g.strokeStyle = 'rgba(0,0,0,.18)';
      g.lineWidth = 1.2;
      for (let i = 0; i < 16; i++) {
        let x = (Math.random() * 2 - 1) * R0 * 0.85;
        let y = (Math.random() * 2 - 1) * R0 * 0.85;
        g.beginPath();
        g.moveTo(x, y);
        x += (Math.random() * 2 - 1) * 26;
        y += (Math.random() * 2 - 1) * 26;
        g.lineTo(x, y);
        g.stroke();
      }
    }
    g.restore();

    // Borda interna.
    g.lineWidth = 3;
    g.strokeStyle = T.rgba(arena.wall, 0.55);
    g.beginPath();
    g.arc(0, 0, R0 - 2, 0, Math.PI * 2);
    g.stroke();

    return { pit, floor, side };
  }

  T.resizeCanvas = () => {
    const box = T.$('#cvw');
    const cv = T.$('#cv');
    if (!box || !cv) return;
    const w = box.clientWidth;
    const h = box.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(T.BAL.dprMax, window.devicePixelRatio || 1);
    T.cw = w;
    T.ch = h;
    T.cv = cv;
    T.cx = cv.getContext('2d');
    const bw = Math.round(w * dpr);
    const bh = Math.round(h * dpr);
    if (cv.width !== bw || cv.height !== bh) {
      cv.width = bw;
      cv.height = bh;
    }
    T.cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const R = (T.G && T.G.R0) || T.BAL.arenaMax;
    // +40 deixa o muro inteiro (até R+17) dentro do canvas sem cortes.
    T.sc = Math.min(w, h) / (2 * R + 40);
  };

  // Converte coordenadas da tela para o canvas lógico. O CSS zoom (80%) faz
  // getBoundingClientRect devolver o tamanho já escalado, enquanto T.cw/T.ch
  // continuam em pixels de layout — sem essa conversão o toque erra o alvo.
  T.canvasScale = () => {
    const cv = T.$('#cv');
    if (!cv || !T.cw) return 1;
    const b = cv.getBoundingClientRect();
    return b.width ? T.cw / b.width : 1;
  };

  T.clientToArena = e => {
    const cv = T.$('#cv');
    if (!cv) return { x: 0, y: 0 };
    const b = cv.getBoundingClientRect();
    const sx = b.width ? T.cw / b.width : 1;
    const sy = b.height ? T.ch / b.height : 1;
    const px = (e.clientX - b.left) * sx;
    const py = (e.clientY - b.top) * sy;
    const sc = T.sc || 1;
    return {
      x: (px - T.cw / 2) / sc + (T.camX || 0),
      y: (py - T.ch / 2) / sc + (T.camY || 0)
    };
  };

  let observer = null;
  T.observeCanvas = () => {
    const box = T.$('#cvw');
    if (!box || !window.ResizeObserver) return;
    if (observer) observer.disconnect();
    observer = new ResizeObserver(T.frameThrottle(() => {
      if (T.G) T.resizeCanvas();
    }));
    observer.observe(box);
  };

  // ---------------------------------------------------------------------------
  // Sprites / standees
  // ---------------------------------------------------------------------------

  function drawStandee(g, c, own, strong) {
    const im = T.img(c);
    const w = 36;
    const h = 44;
    g.save();
    g.translate(w * TS / 2, h * TS / 2);
    g.scale(TS, TS);
    g.translate(-w / 2, -h / 2);

    if (im) {
      // Ajusta a imagem inteira (sem cortar em círculo).
      const boxW = 34;
      const boxH = 42;
      const ratio = Math.min(boxW / im.naturalWidth, boxH / im.naturalHeight);
      const dw = im.naturalWidth * ratio;
      const dh = im.naturalHeight * ratio;
      const dx = (w - dw) / 2;
      const dy = h - dh;
      g.save();
      g.shadowColor = 'rgba(0,0,0,.55)';
      g.shadowBlur = 4;
      g.shadowOffsetY = 2;
      g.drawImage(im, dx, dy, dw, dh);
      g.restore();
      if (!own) {
        g.globalCompositeOperation = 'source-atop';
        g.fillStyle = strong ? 'rgba(239,68,68,.52)' : 'rgba(220,60,60,.34)';
        g.fillRect(0, 0, w, h);
        g.globalCompositeOperation = 'source-over';
      }
    } else {
      const col = T.TY[c.t] || '#9ca3af';
      roundRect(g, 3, 5, w - 6, h - 7, 7);
      g.fillStyle = own ? col : '#7f1d1d';
      g.fill();
      g.lineWidth = 2;
      g.strokeStyle = 'rgba(0,0,0,.55)';
      g.stroke();
      g.fillStyle = '#fff';
      g.font = 'bold 20px Georgia, serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.shadowColor = 'rgba(0,0,0,.5)';
      g.shadowBlur = 3;
      g.fillText((c.n || '?')[0], w / 2, h / 2 + 1);
    }
    g.restore();
  }

  function standee(u, spr) {
    const use = spr && T.OKIMG.test(spr) ? spr : '';
    const im = use ? T.img({ sprite: use }) : T.img(u.c);
    let cache = tokens.get(u.c);
    if (!cache) {
      cache = {};
      tokens.set(u.c, cache);
    }
    const own = u.team === 0;
    const strong = !own && (T.G && T.G._dups && T.G._dups.has(u.c.n));
    const key = (use || '_') + '|' + (own ? 'own' : strong ? 'foe2' : 'foe');

    // Sem imagem carregada: desenha o substituto direto, sem congelar no cache.
    if (!im && (use || u.c.sprite)) return null;
    if (cache[key]) return cache[key];

    const cv = document.createElement('canvas');
    cv.width = 36 * TS;
    cv.height = 44 * TS;
    const g = cv.getContext('2d');
    drawStandee(g, use ? { sprite: use, n: u.c.n, t: u.c.t } : u.c, own, strong);
    cache[key] = cv;
    return cv;
  }

  function dot(col) {
    let cv = dots.get(col);
    if (cv) return cv;
    cv = document.createElement('canvas');
    cv.width = cv.height = 32;
    const g = cv.getContext('2d');
    g.translate(16, 16);
    const grd = g.createRadialGradient(0, 0, 0, 0, 0, 14);
    grd.addColorStop(0, '#fff');
    grd.addColorStop(0.3, col);
    grd.addColorStop(1, T.rgba(col, 0));
    g.fillStyle = grd;
    g.beginPath();
    g.arc(0, 0, 14, 0, Math.PI * 2);
    g.fill();
    dots.set(col, cv);
    return cv;
  }

  // Brilho suave (sem núcleo branco) para auras, caixas e zonas de perigo.
  const glows = new Map();
  function glow(col) {
    let cv = glows.get(col);
    if (cv) return cv;
    cv = document.createElement('canvas');
    cv.width = cv.height = 64;
    const g = cv.getContext('2d');
    const grd = g.createRadialGradient(32, 32, 0, 32, 32, 31);
    grd.addColorStop(0, T.rgba(col, 0.55));
    grd.addColorStop(0.55, T.rgba(col, 0.20));
    grd.addColorStop(1, T.rgba(col, 0));
    g.fillStyle = grd;
    g.fillRect(0, 0, 64, 64);
    glows.set(col, cv);
    return cv;
  }

  // ---------------------------------------------------------------------------
  // Arena
  // ---------------------------------------------------------------------------

  function getArena(G) {
    const arena = G.arena || T.ARENAS[0];
    const R0 = G.R0 || T.BAL.arenaMax;
    // Resolução do cache casada com a tela: cada pixel do cache vira ~1 pixel
    // do canvas, então o desenho por quadro é um blit barato.
    const dpr = (T.cv && T.cw) ? T.cv.width / T.cw : 1;
    const px = T.clamp((T.sc || 0.5) * dpr, 0.4, 1.6);
    const key = arenaKey(arena, R0, px);
    let entry = arenas.get(key);
    if (!entry) {
      entry = buildArena(arena, R0, px);
      entry.arena = arena;
      entry.R0 = R0;
      arenas.set(key, entry);
      // Evita segurar várias arenas grandes na memória.
      while (arenas.size > MAX_ARENAS) {
        const oldest = arenas.keys().next().value;
        arenas.delete(oldest);
      }
    }
    return entry;
  }

  function drawArena(cx, G) {
    const entry = getArena(G);
    const arena = G.arena || T.ARENAS[0];
    const half = entry.side / 2;
    const R = G.R;

    cx.drawImage(entry.pit, -half, -half, entry.side, entry.side);

    // Zona de perigo fora do círculo atual.
    if (R < entry.R0 - 1) {
      cx.save();
      cx.fillStyle = 'rgba(190,30,30,' + (0.15 + 0.08 * Math.sin(G.T * 4)) + ')';
      cx.beginPath();
      cx.arc(0, 0, entry.R0 + 10, 0, Math.PI * 2);
      cx.arc(0, 0, R, 0, Math.PI * 2, true);
      cx.fill();
      cx.restore();
    }

    cx.save();
    cx.beginPath();
    cx.arc(0, 0, R, 0, Math.PI * 2);
    cx.clip();
    cx.drawImage(entry.floor, -half, -half, entry.side, entry.side);
    if (R <= T.BAL.minRadius + 0.5) {
      cx.fillStyle = 'rgba(220,38,38,' + (0.18 + 0.06 * Math.sin(G.T * 6)) + ')';
      cx.fillRect(-entry.R0, -entry.R0, entry.R0 * 2, entry.R0 * 2);
    }
    cx.restore();

    // Muro temático em camadas: brilho, pedra escura, cor e runas.
    const S = 1 / (T.sc || 1);
    cx.save();
    cx.lineWidth = 28;
    cx.strokeStyle = T.rgba(arena.accent, 0.10);
    cx.beginPath();
    cx.arc(0, 0, R + 7, 0, Math.PI * 2);
    cx.stroke();

    cx.lineWidth = 17;
    cx.strokeStyle = 'rgba(10,12,10,.58)';
    cx.beginPath();
    cx.arc(0, 0, R + 7, 0, Math.PI * 2);
    cx.stroke();

    cx.lineWidth = 12;
    cx.strokeStyle = arena.wall;
    cx.setLineDash([26, 5]);
    cx.lineDashOffset = -G.T * 16;
    cx.beginPath();
    cx.arc(0, 0, R + 7, 0, Math.PI * 2);
    cx.stroke();
    cx.setLineDash([]);
    cx.lineDashOffset = 0;

    cx.lineWidth = 3.5;
    cx.strokeStyle = T.rgba(arena.accent, 0.9);
    cx.beginPath();
    cx.arc(0, 0, R, 0, Math.PI * 2);
    cx.stroke();

    cx.lineWidth = 1.5;
    cx.strokeStyle = 'rgba(0,0,0,.45)';
    cx.beginPath();
    cx.arc(0, 0, R + 17, 0, Math.PI * 2);
    cx.stroke();

    // Amarrações/runas distribuídas pelo muro.
    const ticks = 24;
    for (let i = 0; i < ticks; i++) {
      const a = (i / ticks) * Math.PI * 2 + G.T * 0.05;
      const inner = R + 3, outer = R + 12;
      cx.strokeStyle = i % 2 ? T.rgba(arena.accent, 0.72) : T.rgba(arena.wall, 0.85);
      cx.lineWidth = (i % 2 ? 1.6 : 2.6) * S;
      cx.beginPath();
      cx.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
      cx.lineTo(Math.cos(a) * outer, Math.sin(a) * outer);
      cx.stroke();
    }
    cx.restore();
  }

  const HAZ_COL = {
    burn: '#f97316', slow: '#7dd3fc', shock: '#facc15', gust: '#5eead4',
    spike: '#a3e635', curse: '#a855f7', poison: '#84cc16', mire: '#a8a29e',
    siphon: '#f43f5e', vortex: '#38bdf8'
  };
  const HAZ_ICON = {
    burn: '🔥', slow: '❄️', shock: '⚡', gust: '🌪️', spike: '🌵',
    curse: '🌑', poison: '☠️', mire: '🕳️', siphon: '🩸', vortex: '🌀'
  };
  const HAZ_NAME = {
    burn: 'Chamas', slow: 'Lentidão', shock: 'Choque', gust: 'Vento',
    spike: 'Espinhos', curse: 'Maldição', poison: 'Veneno', mire: 'Atoleiro',
    siphon: 'Dreno', vortex: 'Vórtice'
  };

  function drawHazards(cx, G) {
    if (!G.haz || !G.haz.length) return;
    const S = 1 / (T.sc || 1);
    G.haz.forEach(h => {
      const col = HAZ_COL[h.type] || '#f97316';
      const pulse = 0.72 + 0.28 * Math.sin((G.T + h.x) * 3);
      const rad = h.r * 1.3;
      cx.globalAlpha = 0.75 * pulse;
      cx.drawImage(glow(col), h.x - rad, h.y - rad, rad * 2, rad * 2);
      cx.globalAlpha = 1;
      cx.strokeStyle = T.rgba(col, 0.5);
      cx.lineWidth = 1.5;
      cx.setLineDash([5, 5]);
      cx.beginPath();
      cx.arc(h.x, h.y, h.r, G.T, G.T + Math.PI * 2);
      cx.stroke();
      cx.setLineDash([]);

      // Dreno: setas apontando para o centro, para não parecer só um chão vermelho.
      if (h.type === 'siphon') {
        cx.strokeStyle = T.rgba(col, 0.9);
        cx.lineWidth = Math.max(1.5, 2 * S);
        for (let k = 0; k < 4; k++) {
          const a = G.T * 1.4 + k * Math.PI / 2;
          const r0 = h.r * 0.9;
          const r1 = h.r * 0.38;
          const c0 = Math.cos(a), s0 = Math.sin(a);
          cx.beginPath();
          cx.moveTo(h.x + c0 * r0, h.y + s0 * r0);
          cx.lineTo(h.x + c0 * r1, h.y + s0 * r1);
          cx.stroke();
        }
      } else if (h.type === 'vortex') {
        // Vórtice: espiral tracejada girando.
        cx.strokeStyle = T.rgba(col, 0.85);
        cx.lineWidth = Math.max(1.5, 2 * S);
        for (let k = 0; k < 3; k++) {
          const off = G.T * 2.2 + k * (Math.PI * 2 / 3);
          cx.beginPath();
          cx.arc(h.x, h.y, h.r * (0.32 + k * 0.2), off, off + Math.PI * 1.15);
          cx.stroke();
        }
      }

      const fs = Math.max(8, Math.min(11 * S, h.r * 0.62));
      cx.globalAlpha = 0.78;
      cx.textAlign = 'center';
      cx.textBaseline = 'middle';
      cx.font = 'bold ' + fs.toFixed(1) + 'px Georgia, serif';
      cx.fillStyle = '#fff';
      cx.fillText(HAZ_ICON[h.type] || '', h.x, h.y - fs * 0.5);
      cx.font = (fs * 0.72).toFixed(1) + 'px Georgia, serif';
      cx.fillStyle = col;
      cx.fillText(HAZ_NAME[h.type] || '', h.x, h.y + fs * 0.62);
      cx.globalAlpha = 1;
    });
  }

  function drawBoxes(cx, G) {
    if (!G.boxes || !G.boxes.length) return;
    const S = 1 / (T.sc || 1);
    const bs = 14 * S;          // lado da caixa ~14px na tela
    const glowR = 17 * S;
    G.boxes.forEach(b => {
      const box = T.BOXES[b.kind] || T.BOXES.heal;
      const bob = Math.sin((G.T + b.x) * 3) * (2.5 * S);
      const fade = Math.min(1, Math.max(0, b.t / 2.5));
      const pulse = 0.55 + 0.45 * Math.sin((G.T + b.y) * 4);
      const rad = glowR * 1.15;
      cx.globalAlpha = fade * (0.6 + 0.4 * pulse);
      cx.drawImage(glow(box.col), b.x - rad, b.y - rad, rad * 2, rad * 2);
      cx.globalAlpha = fade;

      cx.fillStyle = 'rgba(12,17,14,.86)';
      roundRect(cx, b.x - bs / 2, b.y - bs / 2 + bob, bs, bs, bs * 0.22);
      cx.fill();
      cx.lineWidth = Math.max(1.5, 1.3 * S);
      cx.strokeStyle = box.col;
      cx.stroke();
      cx.font = (bs * 0.72).toFixed(1) + 'px Georgia, serif';
      cx.textAlign = 'center';
      cx.textBaseline = 'middle';
      cx.fillText(box.icon, b.x, b.y + bob);
      cx.globalAlpha = 1;
    });
  }

  function drawObjs(cx, G) {
    const objs = G && G.objs;
    if (!objs || !objs.length) return;
    const S = 1 / (T.sc || 1);
    const t = (G && G.T) || 0;

    // Barra de vida compacta, com fundo e preenchimento arredondado.
    const bar = (x, y, w, frac, col) => {
      const h = Math.max(3, 3.2 * S);
      const f = Math.max(0, Math.min(1, frac));
      cx.fillStyle = 'rgba(0,0,0,.62)';
      roundRect(cx, x - w / 2, y, w, h, h / 2);
      cx.fill();
      cx.fillStyle = col;
      roundRect(cx, x - w / 2 + 1, y + 1, Math.max(1, (w - 2) * f), Math.max(1, h - 2), (h - 2) / 2);
      cx.fill();
    };
    const hpCol = f => f > 0.5 ? '#86efac' : f > 0.25 ? '#fbbf24' : '#f87171';

    objs.forEach(o => {
      if (!o || o.hp <= 0) return;
      const age = Math.max(0, t - (o.born || 0));
      const lifeLeft = Math.max(0, (o.life || 0) - age);
      const fade = lifeLeft < 0.6 ? Math.max(0.2, lifeLeft / 0.6) : 1;
      const hpP = Math.max(0, Math.min(1, (o.hp || 0) / Math.max(1, o.hpM || 1)));
      const team = Number.isFinite(o.team) && o.team >= 0 ? o.team : -1;
      const tint = team >= 0 ? (T.TC[team] || '#fbbf24') : '#94a3b8';
      cx.save();
      cx.globalAlpha = fade;

      if (o.type === 'trap') {
        const armed = !!o.armed;
        const r = o.r;
        const pulse = 0.5 + 0.5 * Math.sin(t * 5 + (o.uid || 0));
        // Sombra e zona de perigo.
        cx.fillStyle = 'rgba(0,0,0,.28)';
        cx.beginPath(); cx.ellipse(o.x, o.y + r * 0.16, r * 1.02, r * 0.5, 0, 0, Math.PI * 2); cx.fill();
        const zone = cx.createRadialGradient(o.x, o.y, r * 0.15, o.x, o.y, r);
        zone.addColorStop(0, armed ? `rgba(239,68,68,${0.04 + pulse * 0.10})` : 'rgba(120,120,120,.06)');
        zone.addColorStop(1, armed ? `rgba(239,68,68,${0.10 + pulse * 0.16})` : 'rgba(120,120,120,.10)');
        cx.fillStyle = zone;
        cx.beginPath(); cx.arc(o.x, o.y, r, 0, Math.PI * 2); cx.fill();
        // Aro tracejado girando.
        cx.strokeStyle = armed ? `rgba(248,113,113,${0.65 + pulse * 0.35})` : 'rgba(148,163,184,.5)';
        cx.lineWidth = Math.max(1.5, 1.6 * S);
        cx.setLineDash([6 * S, 5 * S]);
        cx.lineDashOffset = -t * 26;
        cx.beginPath(); cx.arc(o.x, o.y, r, 0, Math.PI * 2); cx.stroke();
        cx.setLineDash([]); cx.lineDashOffset = 0;
        // Espinhos ao redor.
        const n = 8;
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2 + t * 0.25;
          cx.strokeStyle = armed ? '#fca5a5' : '#94a3b8';
          cx.lineWidth = Math.max(1.5, 1.4 * S);
          cx.beginPath();
          cx.moveTo(o.x + Math.cos(a) * r * 0.88, o.y + Math.sin(a) * r * 0.88);
          cx.lineTo(o.x + Math.cos(a) * r * 1.02, o.y + Math.sin(a) * r * 1.02);
          cx.stroke();
        }
        // Bomba desenhada (sem emoji).
        const br = Math.max(5, r * 0.24);
        cx.fillStyle = 'rgba(0,0,0,.35)';
        cx.beginPath(); cx.ellipse(o.x, o.y + br * 0.9, br * 1.1, br * 0.4, 0, 0, Math.PI * 2); cx.fill();
        const bomb = cx.createRadialGradient(o.x - br * 0.35, o.y - br * 0.4, br * 0.2, o.x, o.y, br);
        bomb.addColorStop(0, armed ? '#6b7280' : '#4b5563');
        bomb.addColorStop(1, '#111827');
        cx.fillStyle = bomb;
        cx.beginPath(); cx.arc(o.x, o.y, br, 0, Math.PI * 2); cx.fill();
        cx.strokeStyle = armed ? '#f87171' : '#6b7280';
        cx.lineWidth = Math.max(1, 1.2 * S);
        cx.stroke();
        cx.fillStyle = 'rgba(255,255,255,.75)';
        cx.beginPath(); cx.arc(o.x - br * 0.33, o.y - br * 0.38, br * 0.2, 0, Math.PI * 2); cx.fill();
        // Pavio e faísca.
        cx.strokeStyle = '#a16207'; cx.lineWidth = Math.max(1.4, 1.4 * S);
        cx.beginPath();
        cx.moveTo(o.x + br * 0.35, o.y - br * 0.75);
        cx.quadraticCurveTo(o.x + br * 0.9, o.y - br * 1.35, o.x + br * 0.5, o.y - br * 1.7);
        cx.stroke();
        if (armed) {
          cx.fillStyle = `rgba(253,224,71,${0.7 + pulse * 0.3})`;
          cx.beginPath(); cx.arc(o.x + br * 0.5, o.y - br * 1.75, Math.max(1.5, 1.6 * S), 0, Math.PI * 2); cx.fill();
        }
      } else if (o.type === 'wall') {
        const w = Math.max(26, o.r * 1.9), h = Math.max(16, o.r * 1.15);
        const x = o.x - w / 2, y = o.y - h / 2;
        // Aura do time.
        cx.globalAlpha = fade * 0.35;
        const gr = Math.max(w, h) * 0.95;
        cx.drawImage(glow(tint), o.x - gr, o.y - gr, gr * 2, gr * 2);
        cx.globalAlpha = fade;
        // Sombra.
        cx.fillStyle = 'rgba(0,0,0,.32)';
        cx.beginPath(); cx.ellipse(o.x, o.y + h * 0.55, w * 0.52, h * 0.28, 0, 0, Math.PI * 2); cx.fill();
        // Corpo de pedra.
        const body = cx.createLinearGradient(x, y, x, y + h);
        body.addColorStop(0, '#8d7a5e');
        body.addColorStop(0.45, '#6d5c45');
        body.addColorStop(1, '#3d3325');
        cx.fillStyle = body;
        roundRect(cx, x, y, w, h, Math.max(4, 5 * S)); cx.fill();
        cx.strokeStyle = '#2a2218'; cx.lineWidth = Math.max(2, 2.2 * S); cx.stroke();
        // Tijolos.
        cx.save();
        roundRect(cx, x, y, w, h, Math.max(4, 5 * S)); cx.clip();
        const rows = 3, bw = w / 3;
        cx.strokeStyle = 'rgba(20,16,10,.45)'; cx.lineWidth = Math.max(1, 1.1 * S);
        for (let r2 = 1; r2 < rows; r2++) {
          const yy = y + h * (r2 / rows);
          cx.beginPath(); cx.moveTo(x + 2, yy); cx.lineTo(x + w - 2, yy); cx.stroke();
        }
        for (let r2 = 0; r2 < rows; r2++) {
          const off = r2 % 2 ? bw * 0.5 : 0;
          const yy0 = y + h * (r2 / rows), yy1 = y + h * ((r2 + 1) / rows);
          for (let bx = x + off + bw; bx < x + w - 2; bx += bw) {
            cx.beginPath(); cx.moveTo(bx, yy0 + 1); cx.lineTo(bx, yy1 - 1); cx.stroke();
          }
        }
        cx.fillStyle = 'rgba(255,240,200,.16)';
        cx.fillRect(x + 2, y + 2, w - 4, Math.max(2, h * 0.16));
        cx.restore();
        // Rebites.
        const rr = Math.max(1.6, 1.8 * S);
        [[x + 4, y + 4], [x + w - 4, y + 4], [x + 4, y + h - 4], [x + w - 4, y + h - 4]].forEach(([bx, by]) => {
          cx.fillStyle = '#e7d9b5'; cx.beginPath(); cx.arc(bx, by, rr, 0, Math.PI * 2); cx.fill();
        });
        // Faixa do time.
        cx.fillStyle = T.rgba(tint, 0.75);
        cx.fillRect(x + w * 0.18, y + h - Math.max(2, 2.4 * S), w * 0.64, Math.max(1.5, 2 * S));
        bar(o.x, y + h + 3 * S, w, hpP, hpCol(hpP));
      } else if (o.type === 'mirror') {
        const w = Math.max(24, o.r * 1.5), h = Math.max(32, o.r * 2.0);
        const cy = o.y - h * 0.22;
        // Aura.
        cx.globalAlpha = fade * 0.4;
        const mr = Math.max(w, h) * 0.95;
        cx.drawImage(glow('#67e8f9'), o.x - mr, cy - mr, mr * 2, mr * 2);
        cx.globalAlpha = fade;
        // Sombra.
        cx.fillStyle = 'rgba(0,0,0,.32)';
        cx.beginPath(); cx.ellipse(o.x, o.y + h * 0.34, w * 0.55, h * 0.16, 0, 0, Math.PI * 2); cx.fill();
        // Pedestal.
        cx.fillStyle = '#57534e';
        roundRect(cx, o.x - w * 0.28, o.y + h * 0.26, w * 0.56, Math.max(4, 5 * S), Math.max(2, 2 * S)); cx.fill();
        cx.fillStyle = '#d6b57a';
        cx.fillRect(o.x - w * 0.2, o.y + h * 0.24, w * 0.4, Math.max(1.5, 2 * S));
        // Moldura oval dourada.
        const frame = cx.createLinearGradient(o.x - w / 2, cy - h / 2, o.x + w / 2, cy + h / 2);
        frame.addColorStop(0, '#fef3c7');
        frame.addColorStop(0.35, '#d6b57a');
        frame.addColorStop(0.65, '#8a6a34');
        frame.addColorStop(1, '#fde68a');
        cx.fillStyle = frame;
        cx.beginPath(); cx.ellipse(o.x, cy, w / 2, h / 2, 0, 0, Math.PI * 2); cx.fill();
        cx.strokeStyle = '#5b4520'; cx.lineWidth = Math.max(1.5, 1.8 * S); cx.stroke();
        // Vidro.
        const gw = w * 0.72, gh = h * 0.78;
        const glass = cx.createLinearGradient(o.x - gw / 2, cy - gh / 2, o.x + gw / 2, cy + gh / 2);
        glass.addColorStop(0, '#e0f2fe');
        glass.addColorStop(0.45, '#38bdf8');
        glass.addColorStop(0.75, '#0e7490');
        glass.addColorStop(1, '#164e63');
        cx.fillStyle = glass;
        cx.beginPath(); cx.ellipse(o.x, cy, gw / 2, gh / 2, 0, 0, Math.PI * 2); cx.fill();
        // Reflexo animado.
        cx.save();
        cx.beginPath(); cx.ellipse(o.x, cy, gw / 2, gh / 2, 0, 0, Math.PI * 2); cx.clip();
        const shine = ((t * 0.55) % 1.6) - 0.3;
        const sx = o.x - gw * 0.7 + shine * gw;
        const sheen = cx.createLinearGradient(sx - gw * 0.2, cy - gh / 2, sx + gw * 0.2, cy + gh / 2);
        sheen.addColorStop(0, 'rgba(255,255,255,0)');
        sheen.addColorStop(0.5, 'rgba(255,255,255,.42)');
        sheen.addColorStop(1, 'rgba(255,255,255,0)');
        cx.fillStyle = sheen;
        cx.fillRect(o.x - gw, cy - gh / 2, gw * 2, gh);
        cx.restore();
        // Brilho fixo.
        cx.strokeStyle = 'rgba(255,255,255,.85)';
        cx.lineWidth = Math.max(1.2, 1.4 * S);
        cx.beginPath();
        cx.moveTo(o.x - gw * 0.2, cy - gh * 0.28);
        cx.lineTo(o.x + gw * 0.06, cy + gh * 0.1);
        cx.stroke();
        // Estrelinha.
        const stx = o.x + gw * 0.24, sty = cy - gh * 0.28, sr = Math.max(2, 2.2 * S);
        cx.fillStyle = 'rgba(255,255,255,.95)';
        cx.beginPath();
        cx.moveTo(stx, sty - sr); cx.lineTo(stx + sr * 0.35, sty - sr * 0.35);
        cx.lineTo(stx + sr, sty); cx.lineTo(stx + sr * 0.35, sty + sr * 0.35);
        cx.lineTo(stx, sty + sr); cx.lineTo(stx - sr * 0.35, sty + sr * 0.35);
        cx.lineTo(stx - sr, sty); cx.lineTo(stx - sr * 0.35, sty - sr * 0.35);
        cx.closePath(); cx.fill();
        bar(o.x, o.y + h * 0.42, w, hpP, '#67e8f9');
      } else if (o.type === 'totem') {
        const r = o.r;
        const h = Math.max(28, Math.min(54, r * 1.2));
        const pw = Math.max(12, Math.min(22, r * 0.36));
        const topY = o.y - h;
        // Aura do time no chão.
        const aura = cx.createRadialGradient(o.x, o.y, r * 0.2, o.x, o.y, r);
        aura.addColorStop(0, T.rgba(tint, 0.18));
        aura.addColorStop(1, T.rgba(tint, 0.02));
        cx.fillStyle = aura;
        cx.beginPath(); cx.arc(o.x, o.y, r, 0, Math.PI * 2); cx.fill();
        cx.strokeStyle = T.rgba(tint, 0.55);
        cx.lineWidth = Math.max(1.4, 1.5 * S);
        cx.setLineDash([7 * S, 6 * S]); cx.lineDashOffset = -t * 18;
        cx.beginPath(); cx.arc(o.x, o.y, r, 0, Math.PI * 2); cx.stroke();
        cx.setLineDash([]); cx.lineDashOffset = 0;
        // Runas flutuantes.
        for (let i = 0; i < 4; i++) {
          const a = t * 0.7 + i * Math.PI / 2;
          cx.fillStyle = T.rgba(tint, 0.75);
          cx.beginPath();
          cx.arc(o.x + Math.cos(a) * r * 0.78, o.y + Math.sin(a) * r * 0.34, Math.max(1.2, 1.4 * S), 0, Math.PI * 2);
          cx.fill();
        }
        // Sombra.
        cx.fillStyle = 'rgba(0,0,0,.3)';
        cx.beginPath(); cx.ellipse(o.x, o.y + 2 * S, pw * 0.9, pw * 0.32, 0, 0, Math.PI * 2); cx.fill();
        // Base.
        cx.fillStyle = '#3f3a44';
        roundRect(cx, o.x - pw * 0.75, o.y - pw * 0.4, pw * 1.5, pw * 0.55, Math.max(2, 2.5 * S)); cx.fill();
        // Pilar.
        const pg = cx.createLinearGradient(o.x - pw / 2, topY, o.x + pw / 2, o.y);
        pg.addColorStop(0, '#6d6480');
        pg.addColorStop(0.45, '#4b4358');
        pg.addColorStop(1, '#2b2533');
        cx.fillStyle = pg;
        roundRect(cx, o.x - pw / 2, topY + pw * 0.25, pw, h - pw * 0.25, Math.max(2, 3 * S)); cx.fill();
        cx.strokeStyle = '#1c1824'; cx.lineWidth = Math.max(1.5, 1.6 * S); cx.stroke();
        // Entalhes.
        cx.strokeStyle = T.rgba(tint, 0.55); cx.lineWidth = Math.max(1, 1.1 * S);
        for (let i = 0; i < 3; i++) {
          const yy = topY + h * (0.32 + i * 0.16);
          cx.beginPath();
          cx.moveTo(o.x - pw * 0.28, yy); cx.lineTo(o.x + pw * 0.28, yy);
          cx.moveTo(o.x, yy - 2 * S); cx.lineTo(o.x, yy + 2 * S);
          cx.stroke();
        }
        // Olho brilhante.
        const ex = o.x, ey = topY + h * 0.2;
        cx.globalAlpha = fade * 0.85;
        cx.drawImage(glow(tint), ex - pw * 0.9, ey - pw * 0.9, pw * 1.8, pw * 1.8);
        cx.globalAlpha = fade;
        cx.fillStyle = '#0f172a';
        cx.beginPath(); cx.arc(ex, ey, Math.max(3, pw * 0.28), 0, Math.PI * 2); cx.fill();
        cx.fillStyle = tint;
        cx.beginPath(); cx.arc(ex, ey, Math.max(1.6, pw * 0.15), 0, Math.PI * 2); cx.fill();
        bar(o.x, o.y + 5 * S, Math.max(pw * 2, 26), hpP, hpCol(hpP));
      }
      cx.restore();
    });
  }

  // ---------------------------------------------------------------------------
  // Unidades
  // ---------------------------------------------------------------------------

  function drawUnits(cx, G, sel) {
    // Nomes repetidos só mudam quando entram/saem unidades: recalcula pouco.
    if (!G._dups || G._dupLen !== G.us.length) {
      const dups = new Set();
      if (G.us.length > 1) {
        const seen = new Map();
        G.us.forEach(u => seen.set(u.c.n, (seen.get(u.c.n) || 0) + 1));
        seen.forEach((n, name) => { if (n > 1) dups.add(name); });
      }
      G._dups = dups;
      G._dupLen = G.us.length;
    }
    const dups = G._dups;

    const sorted = G.us.slice().sort((a, b) => a.y - b.y);
    sorted.forEach(u => {
      if (!u.alive) return;
      const y = u.y + Math.sin(G.T * 7 + u.x * 0.1) * 1.8;
      const isSel = u === sel && u.team === 0;
      const own = u.team === 0;
      const enemy = !own;

      // Sombra no chão.
      cx.fillStyle = 'rgba(0,0,0,.38)';
      cx.beginPath();
      cx.ellipse(u.x, u.y + 13, 17, 5.5, 0, 0, Math.PI * 2);
      cx.fill();

      // Anel do time.
      cx.lineWidth = enemy ? 3.5 : 3;
      cx.strokeStyle = enemy ? '#ef4444' : (T.TC[u.team] || '#38bdf8');
      cx.beginPath();
      cx.ellipse(u.x, u.y + 13, 21, 8, 0, 0, Math.PI * 2);
      cx.stroke();
      if (enemy && dups.has(u.c.n)) {
        cx.lineWidth = 1.5;
        cx.strokeStyle = 'rgba(255,255,255,.55)';
        cx.beginPath();
        cx.ellipse(u.x, u.y + 13, 25, 10, 0, 0, Math.PI * 2);
        cx.stroke();
      }

      if (isSel) {
        cx.strokeStyle = '#fff';
        cx.setLineDash([4, 3]);
        cx.beginPath();
        cx.ellipse(u.x, u.y + 13, 26, 11, 0, 0, Math.PI * 2);
        cx.stroke();
        cx.setLineDash([]);
      }

      // Aura de time/estado (sprite de brilho em cache, sem gradiente novo).
      if (u.buffT > G.T || u.rageT > G.T) {
        const col = u.buffT > G.T ? '#7dd3fc' : '#fb7185';
        const glowR = 52;
        cx.globalAlpha = 0.55;
        cx.drawImage(glow(col), u.x - glowR, y - SPR_H * 0.45 - glowR, glowR * 2, glowR * 2);
        cx.globalAlpha = 1;
      }

      const spr = (u.castT || 0) > G.T ? (u.castImg || '') : '';
      const cv = standee(u, spr);
      // Animação visual: respiração, windup (encolhe ao carregar), corrida, lunge/recuo.
      const breathe = 1 + Math.sin(G.T * 2.4 + (u.id || 0) * 0.7) * 0.012;
      const windP = u.wind ? (1 - Math.max(0, u.wind.t) / Math.max(0.001, u.wind.max)) : 0;
      const windS = u.wind ? (1 - windP * 0.10) : 1;
      const moving = Math.hypot(u.vx || 0, u.vy || 0) > 8;
      const runPhase = moving ? Math.sin(G.T * 14 + (u.id || 0) * 1.3) : 0;
      const runBob = moving ? Math.abs(runPhase) * 2.2 : 0;
      const runSquash = moving ? 1 + Math.abs(runPhase) * 0.03 : 1;
      const runStretch = moving ? 1 - Math.abs(runPhase) * 0.02 : 1;
      let ax = 0, ay = 0, aScX = 1, aScY = 1;
      const at = (u.animT || 0);
      const ad = Math.max(0.001, u.animDur || 0.18);
      if (at > G.T) {
        const ap = 1 - (at - G.T) / ad; // 0..1
        const ae = ap < 0.5 ? ap * 2 : (1 - ap) * 2; // sobe e desce
        const dir = u.animDir || (u.face || 1);
        if (u.animKind === 'lunge') { ax = dir * ae * 10; aScY = 1 + ae * 0.04; aScX = 1 - ae * 0.02; }
        else if (u.animKind === 'recoil') {
          // leve aproximação e depois recuo
          const fwd = ap < 0.3 ? (ap / 0.3) : (1 - (ap - 0.3) / 0.7);
          const back = ap < 0.3 ? 0 : ((ap - 0.3) / 0.7);
          ax = dir * fwd * 3 - dir * back * 7;
          aScY = 1 - back * 0.03 + fwd * 0.01;
          aScX = 1 + back * 0.02 - fwd * 0.01;
        }
        else if (u.animKind === 'cast') { aScY = 1 + ae * 0.05; aScX = 1 - ae * 0.02; }
      }
      const scX = breathe * windS * runStretch * aScX;
      const scY = (1 / Math.max(0.7, breathe)) * windS * runSquash * aScY;
      const drawY = y - runBob + ay;
      const drawX = u.x + ax;
      const baseY = drawY + 12;
      const face = u.face || (u.team === 0 ? 1 : -1);
      const runTilt = moving ? Math.sin(G.T * 14 + (u.id || 0) * 1.3) * 0.035 : 0;
      cx.save();
      cx.translate(drawX, baseY);
      cx.rotate(runTilt);
      cx.scale(scX * (face < 0 ? -1 : 1), scY);
      cx.translate(-drawX, -baseY);
      if (cv) {
        cx.drawImage(cv, drawX - SPR_W / 2, drawY + 12 - SPR_H, SPR_W, SPR_H);
      } else {
        // Substituto temporário enquanto a imagem carrega.
        const col = T.TY[u.c.t] || '#9ca3af';
        cx.fillStyle = enemy ? '#7f1d1d' : col;
        roundRect(cx, drawX - 23, drawY + 12 - SPR_H * 0.78, 46, SPR_H * 0.78, 9);
        cx.fill();
        cx.lineWidth = 2;
        cx.strokeStyle = 'rgba(0,0,0,.55)';
        cx.stroke();
        cx.fillStyle = '#fff';
        cx.font = 'bold ' + (24).toFixed(0) + 'px Georgia, serif';
        cx.textAlign = 'center';
        cx.textBaseline = 'middle';
        cx.fillText((u.c.n || '?')[0], drawX, drawY + 12 - SPR_H * 0.39);
      }
      cx.restore();

      if (G.T < u.fl) {
        cx.globalAlpha = 0.55;
        cx.fillStyle = '#fff';
        cx.beginPath();
        cx.arc(u.x, y - SPR_H * 0.5, 22, 0, Math.PI * 2);
        cx.fill();
        cx.globalAlpha = 1;
      }

      // Texto e indicadores são medidos em pixels de tela (S = 1 / escala
      // do mundo) para continuarem legíveis em qualquer tamanho de janela.
      const S = 1 / (T.sc || 1);
      const topEdge = -T.ch / (2 * T.sc) + 4;

      // Vida. A barra fica acima do standee e presa à borda visível para não
      // sair da tela quando o campeão está colado no topo da arena.
      const bh = Math.max(5, 4 * S);
      const hpY = Math.max(topEdge, y + 12 - SPR_H - 4 - bh);
      const hpf = Math.max(0, u.hp / u.hpM);
      cx.fillStyle = 'rgba(0,0,0,.66)';
      roundRect(cx, u.x - 31, hpY, 62, bh, bh / 2);
      cx.fill();
      cx.fillStyle = hpf > 0.35 ? (own ? '#6ee7a0' : '#fb7185') : '#fbbf24';
      if (hpf > 0) {
        roundRect(cx, u.x - 29.5, hpY + 1, 59 * hpf, bh - 2, (bh - 2) / 2);
        cx.fill();
      }

      // Recarga do ataque básico.
      cx.fillStyle = 'rgba(0,0,0,.55)';
      cx.fillRect(u.x - 21, y + 24, 42, 3);
      cx.fillStyle = 'rgba(255,255,255,.85)';
      cx.fillRect(u.x - 21, y + 24, 42 * Math.min(1, Math.max(0, 1 - u.at)), 3);

      if (u.shield > 0) {
        cx.strokeStyle = 'rgba(56,189,248,.9)';
        cx.lineWidth = Math.max(2, 1.6 * S);
        cx.beginPath();
        cx.arc(u.x, y - SPR_H * 0.42, 44, 0, Math.PI * 2);
        cx.stroke();
      }

      // Windup da habilidade.
      if (u.wind) {
        const p = 1 - Math.max(0, u.wind.t) / u.wind.max;
        cx.strokeStyle = '#fcd34d';
        cx.lineWidth = Math.max(3, 2.6 * S);
        cx.beginPath();
        cx.arc(u.x, y - SPR_H * 0.42, 39, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p);
        cx.stroke();
      }

      const statuses = T.statusList(u, G);
      if (statuses.length) {
        const sf = 11 * S;
        cx.font = sf.toFixed(1) + 'px Georgia, serif';
        cx.textAlign = 'center';
        cx.textBaseline = 'middle';
        const row = statuses.slice(0, 5);
        const start = u.x - (row.length - 1) * sf * 0.55;
        row.forEach((k, i) => {
          cx.fillText((T.STAT[k] || [''])[0], start + i * sf * 1.1, hpY - sf * 0.6);
        });
      }

      if (u.o) {
        const lf = 10 * S;
        const label = (T.ORD[u.o.k] || '').split(' ')[0];
        cx.font = 'bold ' + lf.toFixed(1) + 'px Georgia, serif';
        const w = cx.measureText(label).width + lf * 0.9;
        const hh = lf * 1.35;
        cx.fillStyle = 'rgba(0,0,0,.66)';
        roundRect(cx, u.x - w / 2, y + 30, w, hh, hh / 2);
        cx.fill();
        cx.fillStyle = '#fde68a';
        cx.textAlign = 'center';
        cx.textBaseline = 'middle';
        cx.fillText(label, u.x, y + 30 + hh / 2);
      }
    });
  }

  // ---------------------------------------------------------------------------
  // Efeitos, avisos e projéteis
  // ---------------------------------------------------------------------------

  function drawFxBelow(cx, fx) {
    fx.forEach(f => {
      const a = Math.max(0, Math.min(1, f.l / f.max));
      if (f.k === 'ring') {
        const r = 65 * (1.2 - a);
        cx.globalAlpha = Math.min(0.22, a * 0.5);
        cx.fillStyle = f.col;
        cx.beginPath(); cx.arc(f.x, f.y, r, 0, Math.PI * 2); cx.fill();
        cx.globalAlpha = Math.min(1, a * 1.5);
        cx.strokeStyle = f.col;
        cx.lineWidth = 3;
        cx.beginPath(); cx.arc(f.x, f.y, r, 0, Math.PI * 2); cx.stroke();
      } else if (f.k === 'line') {
        cx.globalAlpha = Math.min(1, a * 1.5);
        cx.strokeStyle = f.col;
        cx.lineWidth = 2;
        cx.beginPath();
        cx.moveTo(f.x, f.y);
        cx.lineTo(f.x2, f.y2);
        cx.stroke();
      } else if (f.k === 'r2') {
        cx.globalAlpha = Math.min(1, a * 1.5);
        cx.strokeStyle = f.col;
        cx.lineWidth = 3;
        cx.beginPath();
        cx.arc(f.x, f.y, f.x2 * (1.2 - a), 0, Math.PI * 2);
        cx.stroke();
      }
    });
    cx.globalAlpha = 1;
  }

  function drawCallouts(cx, G) {
    const calls = (G.fx || []).filter(f => f.k === 'call' && f.ref && f.ref.alive);
    if (!calls.length) return;
    // Avisos são dimensionados em pixels de tela: 12px de texto legível,
    // empilhados 18px acima um do outro.
    const S = 1 / (T.sc || 1);
    const fs = 12 * S;
    const hh = fs * 1.55;
    const gap = 18 * S;
    const topEdge = -T.ch / (2 * T.sc) + hh / 2 + 2;
    const bh = Math.max(5, 4 * S);
    const base = 12 - SPR_H - 4 - bh - 4 - hh / 2;
    calls.forEach(f => {
      const u = f.ref;
      const a = Math.max(0, Math.min(1, f.l / f.max));
      const rise = (1 - a) * (7 * S);
      const y = Math.max(topEdge, u.y + base - (f.off || 0) * gap - rise);
      cx.font = 'bold ' + fs.toFixed(1) + 'px Georgia, serif';
      cx.textAlign = 'center';
      cx.textBaseline = 'middle';
      // Largura medida uma vez por escala (measureText por quadro é caro).
      if (f._w == null || f._sc !== T.sc) {
        f._sc = T.sc;
        f._w = cx.measureText(f.txt).width;
      }
      const w = f._w + fs * 0.9;
      cx.globalAlpha = Math.min(1, a * 1.7);
      cx.fillStyle = 'rgba(8,12,10,.84)';
      roundRect(cx, u.x - w / 2, y - hh / 2, w, hh, hh / 2);
      cx.fill();
      cx.lineWidth = Math.max(1, 1.3 * S);
      cx.strokeStyle = f.col;
      cx.stroke();
      cx.fillStyle = f.col;
      cx.fillText(f.txt, u.x, y);
      cx.globalAlpha = 1;
    });
  }

  function drawFxTop(cx, G) {
    const ps = T.clamp(Number(T.projScale) || 1, 0.5, 3);
    G.pr.forEach(p => {
      const pps = ps * T.clamp(Number(p.psize == null ? 1 : p.psize) || 1, 0.3, 4);
      if (p.sp) {
        const im = T.img({ sprite: p.sp });
        if (im) {
          const s = 18 * pps;
          cx.drawImage(im, p.x - s / 2, p.y - s / 2, s, s);
          return;
        }
        // Sprite custom ainda carregando: não mostrar bola padrão por cima.
        if (T.OKIMG.test(p.sp)) return;
      }
      const s = 16 * pps;
      cx.drawImage(dot(p.col), p.x - s / 2, p.y - s / 2, s, s);
    });

    G.fx.forEach(f => {
      if (f.k === 'call') return;
      const a = Math.max(0, Math.min(1, f.l / f.max));
      if (f.k === 'img') {
        const im = T.img({ sprite: f.txt });
        if (im) {
          cx.globalAlpha = Math.min(1, a * 2);
          cx.drawImage(im, f.x - 32, f.y - 32, 64, 64);
        }
      } else if (f.k === 't') {
        const S = 1 / (T.sc || 1);
        cx.globalAlpha = Math.min(1, a * 2);
        cx.font = 'bold ' + (13 * S).toFixed(1) + 'px Georgia, serif';
        cx.textAlign = 'center';
        cx.textBaseline = 'middle';
        cx.lineWidth = Math.max(2, 3 * S);
        cx.strokeStyle = 'rgba(0,0,0,.7)';
        const ty = f.y - (0.7 - f.l) * 14 * S;
        cx.strokeText(f.txt, f.x, ty);
        cx.fillStyle = f.col;
        cx.fillText(f.txt, f.x, ty);
      } else if (f.k === 'spark' && f.parts) {
        const p = 1 - a;
        f.parts.forEach(pt => {
          const px = f.x + pt.vx * p * 38;
          const py = f.y + pt.vy * p * 38 + p * p * 10;
          cx.globalAlpha = a * 0.9;
          cx.fillStyle = pt.c || f.col;
          cx.beginPath();
          cx.arc(px, py, pt.s * (0.6 + a * 0.6), 0, Math.PI * 2);
          cx.fill();
        });
      }
    });
    cx.globalAlpha = 1;
  }

  function drawBanner(cx, G) {
    const b = G.banner;
    if (!b) return;
    const a = Math.min(1, Math.min(b.t, b.max - b.t + 0.2) * 1.8);
    if (a <= 0) return;
    const col = b.kind === 'warn' ? '#fbbf24' : b.kind === 'win' ? '#86efac' : '#e5e7eb';
    const S = 1 / (T.sc || 1);
    const fs = 14 * S;
    const hh = fs * 1.9;
    cx.save();
    cx.globalAlpha = Math.max(0, Math.min(1, a));
    cx.font = 'bold ' + fs.toFixed(1) + 'px Georgia, serif';
    cx.textAlign = 'center';
    cx.textBaseline = 'middle';
    const w = Math.min(cx.measureText(b.txt).width + fs * 1.6, T.cw / (T.sc || 1) - 12);
    const y = -G.R0 + hh * 0.8;
    cx.fillStyle = 'rgba(8,12,10,.72)';
    roundRect(cx, -w / 2, y - hh / 2, w, hh, hh / 2);
    cx.fill();
    cx.lineWidth = Math.max(1.5, 1.4 * S);
    cx.strokeStyle = T.rgba(col, 0.7);
    cx.stroke();
    cx.fillStyle = col;
    cx.fillText(b.txt, 0, y + 1);
    cx.restore();
  }

  // Setores de posicionamento no início da luta.
  function drawPrepZones(cx, G) {
    if (!G || G.phase !== 'prep') return;
    const nT = Math.max(1, G.nT | 0);
    const local = G.pvp ? (G.pvpTeam || 0) : 0;
    const R = G.R;
    for (let team = 0; team < nT; team++) {
      const z = T.teamZone(team, nT);
      const a0 = z.base - z.half * 0.94;
      const a1 = z.base + z.half * 0.94;
      const mine = team === local;
      const col = T.TC[team] || '#38bdf8';
      cx.save();
      cx.beginPath();
      cx.moveTo(0, 0);
      cx.arc(0, 0, R * 0.92, a0, a1);
      cx.closePath();
      cx.fillStyle = T.rgba(col, mine ? 0.15 : 0.06);
      cx.fill();
      cx.strokeStyle = T.rgba(col, mine ? 0.9 : 0.35);
      cx.lineWidth = mine ? 2.5 : 1.5;
      if (mine) {
        cx.setLineDash([9, 6]);
        cx.lineDashOffset = -G.T * 18;
      }
      cx.stroke();
      cx.setLineDash([]);
      if (mine) {
        const tx = Math.cos(z.base) * R * 0.68;
        const ty = Math.sin(z.base) * R * 0.68;
        const fs = 12 / (T.sc || 1);
        cx.font = 'bold ' + fs.toFixed(1) + 'px Georgia, serif';
        cx.textAlign = 'center';
        cx.textBaseline = 'middle';
        const w = cx.measureText('Posicione aqui').width + fs * 1.2;
        cx.fillStyle = 'rgba(8,12,10,.72)';
        roundRect(cx, tx - w / 2, ty - fs * 0.95, w, fs * 1.9, fs);
        cx.fill();
        cx.fillStyle = col;
        cx.fillText('Posicione aqui', tx, ty);
      }
      cx.restore();
    }
  }

  // Meteoros/cometas da Calamidade caindo do céu.
  function drawPending(cx, G) {
    const list = G && G.rogue && G.rogue.pending;
    if (!list || !list.length) return;
    const S = 1 / (T.sc || 1);
    list.forEach(e => {
      if (!e || (e.type !== 'meteor' && e.type !== 'comet')) return;
      const t0 = Math.max(0.01, e.t0 || 1);
      const pr = Math.max(0, Math.min(1, 1 - e.t / t0));
      const comet = e.type === 'comet';
      const col = comet ? '#fb923c' : '#f97316';
      const rr = e.r || 34;

      cx.save();
      cx.beginPath();
      cx.arc(0, 0, G.R, 0, Math.PI * 2);
      cx.clip();
      cx.globalAlpha = 0.55 + 0.45 * Math.sin(G.T * 10);
      cx.strokeStyle = T.rgba(col, 0.9);
      cx.lineWidth = Math.max(1.5, 2 * S);
      cx.setLineDash([6 * S, 5 * S]);
      cx.beginPath();
      cx.arc(e.x, e.y, rr, 0, Math.PI * 2);
      cx.stroke();
      cx.setLineDash([]);
      cx.globalAlpha = 0.2 + 0.16 * Math.sin(G.T * 8);
      cx.fillStyle = col;
      cx.beginPath();
      cx.arc(e.x, e.y, rr, 0, Math.PI * 2);
      cx.fill();
      cx.restore();

      const hgt = comet ? 420 : 620;
      const bx = e.x - (1 - pr) * hgt * 0.28;
      const by = e.y - (1 - pr) * hgt;
      const br = Math.max(8, rr * (comet ? 0.34 : 0.46));
      const tail = Math.max(22, rr * 2.7) * (0.35 + pr);
      cx.save();
      cx.globalAlpha = 0.88;
      const tg = cx.createLinearGradient(bx, by, bx + tail * 0.28, by - tail);
      tg.addColorStop(0, T.rgba(col, 0.95));
      tg.addColorStop(1, 'rgba(0,0,0,0)');
      cx.strokeStyle = tg;
      cx.lineWidth = br * 1.3;
      cx.lineCap = 'round';
      cx.beginPath();
      cx.moveTo(bx, by);
      cx.lineTo(bx + tail * 0.28, by - tail);
      cx.stroke();
      cx.drawImage(glow(col), bx - br * 2.2, by - br * 2.2, br * 4.4, br * 4.4);
      cx.fillStyle = comet ? '#fed7aa' : '#fdba74';
      cx.beginPath();
      cx.arc(bx, by, br, 0, Math.PI * 2);
      cx.fill();
      cx.fillStyle = 'rgba(120,53,15,.9)';
      cx.beginPath();
      cx.arc(bx - br * 0.2, by - br * 0.15, br * 0.5, 0, Math.PI * 2);
      cx.fill();
      cx.restore();
    });
  }

  // Marcadores direcionais temporários dos pontos clicados.
  function drawMoveMarks(cx, G) {
    const marks = G && G.marks;
    if (!marks || !marks.length) return;
    const S = 1 / (T.sc || 1);
    const now = performance.now();
    const t = (G && G.T) || 0;
    for (let i = marks.length - 1; i >= 0; i--) {
      if ((marks[i].untilT || 0) > 0 && t > marks[i].untilT) marks.splice(i, 1);
    }
    marks.forEach(m => {
      if (!m || !Number.isFinite(m.x) || !Number.isFinite(m.y)) return;
      if ((m.untilT || 0) > 0 && t > m.untilT) return;
      const col = m.team === 1 ? '#fca5a5' : '#86efac';
      const age = Math.max(0, (now - (m.born || now)) / 1000);
      const pulse = 0.5 + 0.5 * Math.sin(age * 4);
      const r = (12 + pulse * 2) * S;
      cx.save();
      cx.globalAlpha = 0.75;
      cx.drawImage(glow(col), m.x - r * 2.2, m.y - r * 2.2, r * 4.4, r * 4.4);
      cx.globalAlpha = 0.95;
      cx.strokeStyle = T.rgba(col, 0.9);
      cx.lineWidth = 1.6 * S;
      cx.setLineDash([4 * S, 3 * S]);
      cx.lineDashOffset = -age * 12 * S;
      cx.beginPath();
      cx.arc(m.x, m.y, r, 0, Math.PI * 2);
      cx.stroke();
      cx.setLineDash([]);
      cx.beginPath();
      cx.moveTo(m.x - r * 0.46, m.y); cx.lineTo(m.x - r * 0.2, m.y);
      cx.moveTo(m.x + r * 0.2, m.y); cx.lineTo(m.x + r * 0.46, m.y);
      cx.moveTo(m.x, m.y - r * 0.46); cx.lineTo(m.x, m.y - r * 0.2);
      cx.moveTo(m.x, m.y + r * 0.2); cx.lineTo(m.x, m.y + r * 0.46);
      cx.stroke();
      cx.fillStyle = col;
      cx.font = 'bold ' + (9 * S).toFixed(1) + 'px Georgia, serif';
      cx.textAlign = 'center';
      cx.textBaseline = 'middle';
      cx.fillText('✦', m.x, m.y);
      cx.restore();
    });
  }

  T.draw = () => {
    const G = T.G;
    if (!G || !T.cx) return;
    const cx = T.cx;
    cx.clearRect(0, 0, T.cw, T.ch);
    cx.save();
    cx.translate(T.cw / 2, T.ch / 2);
    cx.scale(T.sc, T.sc);

    drawArena(cx, G);
    drawPrepZones(cx, G);

    // Chão, perigos e efeitos ficam presos na arena atual: nada atravessa o muro.
    cx.save();
    cx.beginPath();
    cx.arc(0, 0, G.R, 0, Math.PI * 2);
    cx.clip();
    drawHazards(cx, G);
    drawMoveMarks(cx, G);
    drawFxBelow(cx, G.fx);
    drawObjs(cx, G);
    cx.restore();

    const sel = T.mine()[T.selI];
    drawUnits(cx, G, sel);

    cx.save();
    cx.beginPath();
    cx.arc(0, 0, G.R, 0, Math.PI * 2);
    cx.clip();
    drawBoxes(cx, G);
    drawFxTop(cx, G);
    cx.restore();

    drawPending(cx, G);
    drawCallouts(cx, G);
    drawBanner(cx, G);

    cx.restore();
    cx.globalAlpha = 1;

    let info = '';
    if (G.phase === 'prep') {
      info = '';   // o painel de posicionamento já mostra a contagem
    } else if (G.over) {
      info = G.over;
    } else if (G.mode === 'sobrevivencia') {
      info = '🧟 Onda ' + G.wave;
    } else if (G.T < G.shrinkStart) {
      info = '';   // o tempo já aparece na barra do topo
    } else if (G.R <= T.BAL.minRadius + 0.5) {
      info = '☠️ Colapso!';
    } else {
      info = '⚠️ Arena fechando';
    }
    if (info !== T._infoTxt) {
      T._infoTxt = info;
      const el = T.$('#info');
      if (el) el.textContent = info;
    }
  };

  T.observeCanvas();
})(window.TBB = window.TBB || {});