// Entrada: teclado, toque no canvas, botões de comando e navegação.
(function (T) {
  'use strict';

  document.addEventListener('keydown', e => {
    if (T.isTyping()) return;
    if (!T.G || T.screen !== 'g') return;
    // Escolhas do roguelike: teclas 1/2/3 selecionam a melhoria.
    if (T.G.rogue && T.G.rogue.pick && !T.paused) {
      const n = e.key === '1' ? 0 : e.key === '2' ? 1 : e.key === '3' ? 2 : -1;
      if (n >= 0) {
        const id = T.G.rogue.pick[n];
        if (id) { e.preventDefault(); T.chooseRogueUpgrade(id); }
        return;
      }
    }
    if (T.modalOpen() || T.paused) return;
    const key = String(e.key || '').toLowerCase();
    const keys = T.keys || T.DEFAULT_KEYS;
    if (key === keys.prevLeader || key === keys.nextLeader) {
      e.preventDefault();
      T.cycleLeader(key === keys.prevLeader ? -1 : 1);
      return;
    }
    const slot = ['slot1', 'slot2', 'slot3', 'slot4'].findIndex(a => keys[a] === key);
    if (slot >= 0) {
      e.preventDefault();
      T.selectUnit(slot);
      return;
    }
    const command = ['def', 'ret', 'free', 'atk', 'fin', 'foc'].find(a => keys[a] === key);
    if (command) {
      e.preventDefault();
      T.cmd(command, command === 'foc' ? T.nearestEnemy() : null);
    }
  });

  const bind = (sel, fn) => {
    const el = T.$(sel);
    if (el) el.addEventListener('click', fn);
  };

  bind('#bd', () => T.cmd('def'));
  bind('#br', () => T.cmd('ret'));
  bind('#bf', () => T.cmd('free'));
  bind('#bu', () => T.cmd('atk'));
  bind('#bi', () => T.cmd('fin'));
  bind('#bo', () => T.cmd('foc', T.nearestEnemy()));
  bind('#bfin', () => {
    if (T.G && T.G.pvp) { if (T.pvp) T.pvp.backToRoom(); else T.go('pvp'); return; }
    if (T.G && T.G.history) T.openHistory();
    else T.backToMenu();
  });
  bind('#brm', () => {
    if (T.G && T.G.history) {
      const opts = { histMode: T.G.histMode || 'aventura' };
      if (T.G.histMode === 'chefe' || (T.G.bossFight && T.G.histMode !== 'aventura')) {
        opts.histMode = 'chefe';
        opts.bossFight = true;
        opts.bossName = T.G.bossName || (T.hist && T.hist.bossSel) || '';
      }
      T.histStartBattle(opts);
    } else T.startBattle();
  });
  bind('#bteam', () => T.changeTeam());
  bind('#bnext', () => {
    if (!T.G) return;
    if (T.G.history) {
      const opts = { round: T.G.nextRound, run: T.G.nextRun, histMode: T.G.histMode || 'aventura' };
      if (T.G.histMode === 'chefe' || (T.G.bossFight && T.G.histMode !== 'aventura')) {
        opts.histMode = 'chefe';
        opts.bossFight = true;
        opts.bossName = T.G.bossName || (T.hist && T.hist.bossSel) || '';
      } else if (T.G.histMode === 'aventura') {
        opts.bossName = T.G.bossName || (T.hist && T.hist.bossSel) || '';
      }
      T.histStartBattle(opts);
      return;
    }
    if (!T.G.nextRound) return;
    T.startBattle({ round: T.G.nextRound, run: T.G.nextRun });
  });
  bind('#bhist', () => T.openHistory());
  bind('#bstats', () => { if (T.openBattleReport) T.openBattleReport(); });
  bind('#bq', () => {
    if (T.G && !T.G.over && !confirm('Sair da batalha atual?')) return;
    const pvp = !!(T.G && T.G.pvp);
    if (pvp && T.pvp) T.pvp.abandon();
    if (pvp) { if (T.pvp) T.pvp.backToRoom(); else T.go('pvp'); return; }
    T.backToMenu();
  });

  T.GAME_SPEEDS = [1, 2, 3, 4, 5, 10];
  T.syncSpeedBtn = () => {
    const b = T.$('#gspd');
    if (!b) return;
    const s = T.gameSpeed || 1;
    b.textContent = '⏩ ' + s + 'x';
    b.title = 'Velocidade do jogo: ' + s + 'x (clique para alternar)';
    b.setAttribute('aria-label', 'Velocidade do jogo ' + s + 'x');
  };
  T.cycleGameSpeed = () => {
    const speeds = T.GAME_SPEEDS;
    const cur = T.gameSpeed || 1;
    const i = speeds.indexOf(cur);
    T.gameSpeed = speeds[(i + 1) % speeds.length];
    T.syncSpeedBtn();
    if (T.toast) T.toast('Velocidade: ' + T.gameSpeed + 'x', 'info', 900);
  };
  bind('#gspd', () => T.cycleGameSpeed());

  // Tira de inimigos: roda do mouse rola na horizontal (a barra nativa fica
  // oculta para não roubar altura da arena).
  const hudE = T.$('#hudE');
  if (hudE) {
    hudE.addEventListener('wheel', e => {
      if (hudE.scrollWidth <= hudE.clientWidth + 1) return;
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      hudE.scrollLeft += e.deltaY;
      e.preventDefault();
    }, { passive: false });
  }

  const cv = T.$('#cv');
  if (cv) {
    let drag = null;

    // Roda do mouse aproxima/afasta a arena durante a batalha.
    cv.addEventListener('wheel', e => {
      if (!T.G) return;
      e.preventDefault();
      const CZ = T.CAM_ZOOM || { step: 0.12 };
      T.setZoom(e.deltaY < 0 ? CZ.step : -CZ.step, true);
      if (T.updateHud) T.updateHud();
    }, { passive: false });

    const toArena = e => T.clientToArena
      ? T.clientToArena(e)
      : { x: 0, y: 0 };

    cv.addEventListener('pointerdown', e => {
      if (!T.G || T.paused) return;
      const p = toArena(e);
      const u = T.unitAt(e);
      if (!u) {
        const R = T.G.R || T.G.R0 || T.BAL.arenaMax;
        // Fora do círculo da arena: arrasta a câmera. Dentro: só o líder
        // selecionado passa a "querer" ir naquela direção.
        if (Math.hypot(p.x, p.y) > R + 10) {
          drag = { mode: 'pan', id: e.pointerId, lx: e.clientX, ly: e.clientY };
          if (cv.setPointerCapture) {
            try { cv.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
          }
          e.preventDefault();
          return;
        }
        if (T.G.phase !== 'prep' && T.pointWish) T.pointWish(p.x, p.y);
        return;
      }
      if (u.team === 0) {
        T.selectUnit(T.mine().indexOf(u));
        if (T.G.phase === 'prep') {
          // Mantém o ponto tocado sob o dedo/cursor (o standee não pula).
          drag = { u, id: e.pointerId, dx: u.x - p.x, dy: u.y - p.y };
          if (cv.setPointerCapture) {
            try { cv.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
          }
        }
      } else if (u.isBoss && T.G.phase === 'prep') {
        // O chefe também pode ser posicionado antes da luta.
        drag = { u, id: e.pointerId, dx: u.x - p.x, dy: u.y - p.y, boss: true };
        if (cv.setPointerCapture) {
          try { cv.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
        }
        e.preventDefault();
      } else if (T.G.phase === 'fight') {
        T.cmd('foc', u);
      }
    });

    cv.addEventListener('pointermove', e => {
      if (!drag || !T.G) return;
      if (drag.mode === 'pan') {
        if (drag.id != null && e.pointerId !== drag.id) return;
        const dx = e.clientX - drag.lx;
        const dy = e.clientY - drag.ly;
        drag.lx = e.clientX;
        drag.ly = e.clientY;
        // O cenário acompanha o cursor: arrastar para a direita move a câmera
        // para a esquerda. Com CSS zoom, converte o delta da tela para o
        // tamanho lógico do canvas antes de aplicar.
        const k = T.canvasScale ? T.canvasScale() : 1;
        T.panCamera(-dx * k, -dy * k);
        e.preventDefault();
        return;
      }
      if (T.G.phase !== 'prep') return;
      const p = toArena(e);
      p.x += drag.dx || 0;
      p.y += drag.dy || 0;
      // O campeão só pode ficar no setor do seu time e dentro da arena;
      // o chefe é livre no posicionamento da batalha de chefe.
      const q = T.clampToZone(p.x, p.y, drag.u.team, T.G, drag.u);
      drag.u.x = q.x;
      drag.u.y = q.y;
      if (drag.boss && drag.u.bossHome) {
        drag.u.bossHome.x = q.x;
        drag.u.bossHome.y = q.y;
      }
      e.preventDefault();
    });

    const endDrag = () => { drag = null; };
    cv.addEventListener('pointerup', endDrag);
    cv.addEventListener('pointercancel', endDrag);
    cv.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') endDrag(); });
  }

  const zoomStep = dir => {
    const CZ = T.CAM_ZOOM || { step: 0.12 };
    T.setZoom(CZ.step * dir, true);
    if (T.updateHud) T.updateHud();
  };
  bind('#bzp', () => zoomStep(1));
  bind('#bzm', () => zoomStep(-1));
  bind('#bzc', () => {
    T.resetCamera();
    if (T.updateHud) T.updateHud();
  });
  bind('#bfx', () => {
    T.toggleNoFx();
    T.updateCamButtons();
    T.toast(T.noFx ? 'Efeitos visuais desligados: só sprites.' : 'Efeitos visuais ligados.', 'info');
  });

  function isFs() {
    return !!(document.fullscreenElement || document.webkitFullscreenElement || document.msFullscreenElement);
  }
  async function toggleFs() {
    try {
      if (isFs()) {
        const exit = document.exitFullscreen || document.webkitExitFullscreen || document.msExitFullscreen;
        if (exit) await exit.call(document);
      } else {
        const el = document.documentElement;
        const req = el.requestFullscreen || el.webkitRequestFullscreen || el.msRequestFullscreen;
        if (req) await req.call(el);
      }
    } catch (e) { /* ignore */ }
    T.updateCamButtons();
  }
  bind('#bfs', toggleFs);
  document.addEventListener('fullscreenchange', () => T.updateCamButtons());
  document.addEventListener('webkitfullscreenchange', () => T.updateCamButtons());

  // Mantém os botões de câmera/efeitos/fullscreen sempre de acordo com o estado salvo.
  T.updateCamButtons = () => {
    const fx = T.$('#bfx');
    if (fx) {
      fx.textContent = T.noFx ? '✨ Sem efeitos' : '✨ Efeitos';
      fx.setAttribute('aria-pressed', T.noFx ? 'true' : 'false');
      fx.classList.toggle('on-b', T.noFx);
    }
    const fs = T.$('#bfs');
    if (fs) {
      const on = !!(document.fullscreenElement || document.webkitFullscreenElement || document.msFullscreenElement);
      fs.textContent = on ? '⛶ Sair' : '⛶ Tela cheia';
      fs.setAttribute('aria-pressed', on ? 'true' : 'false');
      fs.classList.toggle('on-b', on);
    }
    const z = T.$('#zlbl');
    if (z) z.textContent = Math.round((T.zoom || 1) * 100) + '%';
  };
  T.updateCamButtons();

  bind('#thm', () => T.cycleTheme());
  bind('#hb', () => T.go('menu'));
  bind('#hstory', () => T.openHistory());
  bind('#hc', () => T.go('ed'));
  bind('#efback', () => T.go('ed'));
  bind('#efmenu', () => T.goHome());
  bind('#hh', () => T.openHelp());
  bind('#mh', () => T.openHelp());
  bind('#h2h', () => T.goHome());
  document.addEventListener('click', e => {
    if (e.target.closest && e.target.closest('#hdone')) T.goHome();
  });
})(window.TBB = window.TBB || {});
