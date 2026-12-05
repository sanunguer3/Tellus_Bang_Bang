// Sala de batalha: modo, dificuldade, arena, time e início.
(function (T) {
  'use strict';

  function card(c) {
    const idx = T.pickNames.indexOf(c.n);
    const on = idx >= 0;
    const full = !on && T.pickNames.length >= 3;
    const tag = T.tagOv[c.n] || c.tag;
    const skillIcons = (c.sks || []).map(s => (T.TIER[s.tier] || T.TIER.normal).icon).join('') || '—';
    const cloud = c.id ? '<span class="chip cloud" title="Na nuvem">☁️</span>' : '';
    const badge = on
      ? `<span class="pick-badge" title="No time — posição ${idx + 1}">✓ ${idx + 1}º</span>`
      : '';
    return `<div class="card${on ? ' on' : ''}${full ? ' locked' : ''}" tabindex="0" role="button" aria-pressed="${on}" data-c="${T.esc(c.n)}">` +
      `${badge}${T.av(c)}` +
      `<b style="color:${T.TY[c.t]}">${T.esc(c.n)}</b><small>${T.TN[c.t]} · ${T.FN[c.f]}</small>` +
      `<small>${T.RN[c.r]} · nível ${T.lvlOf(c)}/${T.LVLMAX}</small>` +
      `<small>${T.PN[c.p] || T.esc(c.p)} · ${skillIcons}</small>` +
      `${cloud}<span class="chip tag" data-tag="${T.esc(c.n)}" role="button" tabindex="0" aria-label="Trocar etiqueta de ${T.esc(c.n)}">${T.TE[tag]} ${T.TAGN[tag] || tag}</span>` +
      `</div>`;
  }

  // Barra fixa com os campeões escolhidos: deixa óbvio quem está no time.
  function renderTeamBar() {
    const tb = T.$('#teambar');
    if (!tb) return;
    const picks = T.pickNames.map(n => T.byName(n)).filter(Boolean);
    let html = '';
    for (let i = 0; i < 3; i++) {
      const c = picks[i];
      if (!c) {
        html += `<div class="tslot empty"><span class="tnum">${i + 1}</span><span class="tph">＋</span><span class="tname">Vazio</span></div>`;
        continue;
      }
      const face = c.sprite && T.OKIMG && T.OKIMG.test(c.sprite)
        ? `<img src="${c.sprite}" alt="">`
        : T.esc((c.n || '?')[0]);
      html += `<button class="tslot filled" data-unpick="${T.esc(c.n)}" title="Remover ${T.esc(c.n)} do time">` +
        `<span class="tnum">${i + 1}</span>` +
        `<span class="tav" style="background:${T.TY[c.t] || '#9ca3af'}">${face}</span>` +
        `<span class="tname">${T.esc(c.n)}</span>` +
        `<span class="tx" aria-hidden="true">✕</span>` +
        `</button>`;
    }
    tb.innerHTML = html;
  }

  const MODE_DESC = {
    classico: 'Uma batalha por vez. O último time com alguém vivo vence.',
    infinito: 'Roguelike de sobrevivência: inimigos deixam energia, você sobe de nível e escolhe melhorias. A arena não fecha.',
    sobrevivencia: 'Zumbis, demônios e criaturas fracas chegam sem parar. Campeões fortes aparecem de vez em quando, com mais frequência conforme o tempo passa. A arena não fecha.'
  };
  // História tem entrada e progresso próprios; nunca aparece nesta sala.
  const BATTLE_MODES = Object.keys(T.MODES).filter(k => k !== 'historia');

  T.renderMenu = () => {
    if (!T.$('#ro')) return;
    if (T.mode === 'historia' && T.setMode) T.setMode('classico');

    T.$('#nt').innerHTML = [2, 3, 4].map(n =>
      `<button class="${n === T.nT ? 'on-b' : ''}" data-n="${n}" aria-pressed="${n === T.nT}">${n}</button>`
    ).join('');

    const cams = T.$('#cams');
    if (cams) {
      cams.innerHTML = [
        ['fixa', '🎯 Fixa'],
        ['seguir', '👣 Seguir líder']
      ].map(([id, label]) =>
        `<button class="${id === T.camMode ? 'on-b' : ''}" data-cam="${id}" aria-pressed="${id === T.camMode}">${label}</button>`
      ).join('');
    }

    const mfx = T.$('#mfx');
    if (mfx) {
      mfx.textContent = T.noFx ? '✨ Só sprites' : '✨ Efeitos';
      mfx.classList.toggle('on-b', !!T.noFx);
      mfx.setAttribute('aria-pressed', T.noFx ? 'true' : 'false');
    }

    T.$('#modes').innerHTML = BATTLE_MODES.map(k =>
      `<button class="${k === T.mode ? 'on-b' : ''}" data-mode="${k}" aria-pressed="${k === T.mode}" title="${T.esc(MODE_DESC[k] || '')}">${T.MODES[k]}</button>`
    ).join('');

    T.$('#ais').innerHTML = Object.keys(T.AI_LEVELS).map(k => {
      const ai = T.AI_LEVELS[k];
      return `<button class="${k === T.aiLevel ? 'on-b' : ''}" data-ai="${k}" aria-pressed="${k === T.aiLevel}" title="${T.esc(ai.n)}: vida ${Math.round(ai.hp * 100)}%, ataque ${Math.round(ai.atk * 100)}%, reação ${ai.reaction.toFixed(2)}×">${ai.icon} ${ai.n}</button>`;
    }).join('');

    T.$('#arenas').innerHTML =
      `<button class="${T.arenaPick === 'random' ? 'on-b' : ''}" data-arena="random" aria-pressed="${T.arenaPick === 'random'}">🎲 Aleatória</button>` +
      T.ARENAS.map(a =>
        `<button class="${T.arenaPick === a.id ? 'on-b' : ''}" data-arena="${a.id}" aria-pressed="${T.arenaPick === a.id}" title="${T.esc(a.n)}${a.hazard !== 'none' ? ' · perigo: ' + a.hz : ''}">${a.icon} ${a.n}</button>`
      ).join('');

    T.$('#modedesc').textContent = MODE_DESC[T.mode] || '';
    // Criaturas ficam separadas: elas podem aparecer na arena, mas não entram
    // no elenco jogável do jogador. Campeões seed/filler só aparecem para o dono.
    const roster = T.RO.filter(c => !T.isCreature(c) && !T.isBoss(c) && T.canUseChamp(c));
    if (!T.isGameOwner()) {
      const allowed = new Set(roster.map(c => c.n));
      T.pickNames = T.pickNames.filter(n => allowed.has(n));
    }
    T.$('#cnt').textContent = T.pickNames.length + '/3 escolhidos · ' + roster.length + ' campeões no elenco';
    renderTeamBar();

    const empty = !roster.length;
    const hint = T.$('#empty');
    if (hint) hint.hidden = !empty;
    const play = T.$('#play');
    if (play) {
      play.disabled = empty;
      play.textContent = empty ? 'Elenco vazio' : 'Lutar';
      play.title = empty ? 'Importe o banco ou crie um campeão' : '';
    }

    T.$('#ro').innerHTML = roster.map(card).join('') || '<div class="note warn">Nenhum campeão no elenco. Criaturas ficam no editor e não podem ser escolhidas para lutar.</div>';
    T.$('#pn').innerHTML = Object.values(T.PD).join('<br>');
  };

  const bind = (sel, fn) => {
    const el = T.$(sel);
    if (el) el.addEventListener('click', fn);
  };

  bind('#bankimport', () => {
    const n = T.importBank();
    T.toast(n ? n + ' campeão(ões) importados do banco.' : 'Todos os campeões do banco já estão no elenco.', n ? 'ok' : 'info');
    T.renderMenu();
  });

  bind('#createchamp', () => { if (T.openEditor) T.openEditor(-1); });

  const nt = T.$('#nt');
  if (nt) {
    nt.addEventListener('click', e => {
      const btn = e.target.closest('button[data-n]');
      if (!btn) return;
      T.setTeamCount(+btn.dataset.n);
      T.renderMenu();
    });
  }

  const cams = T.$('#cams');
  if (cams) {
    cams.addEventListener('click', e => {
      const btn = e.target.closest('button[data-cam]');
      if (!btn) return;
      T.setCamMode(btn.dataset.cam);
      T.renderMenu();
    });
  }

  bind('#mfx', () => {
    T.toggleNoFx();
    T.renderMenu();
    if (T.updateCamButtons) T.updateCamButtons();
  });

  const modes = T.$('#modes');
  if (modes) {
    modes.addEventListener('click', e => {
      const btn = e.target.closest('button[data-mode]');
      if (!btn) return;
      T.setMode(btn.dataset.mode);
      T.renderMenu();
    });
  }

  const ais = T.$('#ais');
  if (ais) {
    ais.addEventListener('click', e => {
      const btn = e.target.closest('button[data-ai]');
      if (!btn) return;
      T.setAI(btn.dataset.ai);
      T.renderMenu();
    });
  }

  const arenas = T.$('#arenas');
  if (arenas) {
    arenas.addEventListener('click', e => {
      const btn = e.target.closest('button[data-arena]');
      if (!btn) return;
      T.setArena(btn.dataset.arena);
      T.renderMenu();
    });
  }

  const ro = T.$('#ro');
  if (ro) {
    ro.addEventListener('click', e => {
      const tagChip = e.target.closest('[data-tag]');
      if (tagChip) {
        const name = tagChip.dataset.tag;
        const current = T.tagOv[name] || (T.byName(name) || {}).tag || 'dps';
        T.tagOv[name] = T.TAGS[(T.TAGS.indexOf(current) + 1) % T.TAGS.length];
        T.renderMenu();
        return;
      }
      const pick = e.target.closest('.card');
      if (!pick || !pick.dataset.c) return;
      T.addPick(pick.dataset.c);
      T.renderMenu();
    });

    ro.addEventListener('keydown', e => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const chip = e.target.closest('[data-tag]');
      if (chip) {
        e.preventDefault();
        chip.click();
        return;
      }
      const pick = e.target.closest('.card');
      if (!pick) return;
      e.preventDefault();
      pick.click();
    });
  }

  const tb = T.$('#teambar');
  if (tb) {
    tb.addEventListener('click', e => {
      const slot = e.target.closest('[data-unpick]');
      if (!slot) return;
      T.addPick(slot.dataset.unpick);
      T.renderMenu();
    });
  }

  const play = T.$('#play');
  if (play) {
    play.addEventListener('click', () => {
      const playable = T.RO.filter(c => !T.isCreature(c) && !T.isBoss(c) && T.canUseChamp(c));
      if (!playable.length) {
        T.toast('Seu elenco está vazio. Importe o banco ou crie um campeão.', 'warn', 5000);
        return;
      }
      if (!T.isGameOwner()) {
        const allowed = new Set(playable.map(c => c.n));
        T.pickNames = T.pickNames.filter(n => allowed.has(n));
      }
      if (!T.pickNames.length) {
        T.pickNames = playable.slice(0, 3).map(c => c.n);
        T.savePick();
      }
      T.startBattle();
    });
  }

  const backHome = T.$('#m2h');
  if (backHome) backHome.addEventListener('click', () => T.goHome());
})(window.TBB = window.TBB || {});