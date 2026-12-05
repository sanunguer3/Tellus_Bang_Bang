// Motor de batalha: preparo, modos, IA por dificuldade, dano, habilidades,
// empurrão, caixas de bônus, perigos de arena e loop.
(function (T) {
  'use strict';

  T.R0 = 300;
  T.raf = 0;

  // Cada campeão tem um timbre próprio para os efeitos sonoros. Fora da
  // história ele é sorteado uma vez por campeão; na história é sempre o mesmo.
  const unitSfx = (name, u, raw) => {
    if (!T.audio || !T.audio.sfx) return;
    // impactos, quedas e caixas não recebem o filtro de voz: ele é reservado
    // às habilidades, para não alterar o volume desses efeitos.
    if (raw || !T.audio.voiceOf) { T.audio.sfx(name); return; }
    const fixed = !!(T.G && (T.G.history || T.G.mode === 'historia'));
    T.audio.sfx(name, { voice: T.audio.voiceOf(u && u.c, fixed) });
  };

  // Tempo em que um inimigo atingido fica com a barra no topo da arena.
  const HITBAR_TIME = 1.2;

  // ---------------------------------------------------------------------------
  // Estatísticas da luta (relatório de contribuições)
  // ---------------------------------------------------------------------------

  const STAT_FIELDS = [
    'dmg', 'taken', 'heal', 'casts', 'dodges', 'crits', 'dist', 'kills', 'assists', 'deaths'
  ];
  T.statOf = u => {
    if (!u) return null;
    if (!u.st) {
      u.st = {};
      STAT_FIELDS.forEach(k => { u.st[k] = 0; });
    }
    return u.st;
  };
  const statAdd = (u, key, amount) => {
    if (!u || !Number.isFinite(amount)) return;
    T.statOf(u)[key] += amount;
  };
  // Ledger por vítima: quem causou quanto. Na morte, o maior contribuidor
  // fora o matador recebe a assistência.
  const credit = (victim, attacker, amount) => {
    const G = T.G;
    if (!G || !attacker || attacker === victim) return;
    if (!G.ledger) G.ledger = {};
    const key = victim.id == null ? -1 : victim.id;
    const from = attacker.id == null ? -2 : attacker.id;
    const row = G.ledger[key] || (G.ledger[key] = {});
    row[from] = (row[from] || 0) + amount;
  };
  const settleDeath = (victim, killer) => {
    const G = T.G;
    if (!G) return null;
    statAdd(victim, 'deaths', 1);
    if (killer && killer !== victim) statAdd(killer, 'kills', 1);
    const row = G.ledger && G.ledger[victim.id];
    let assist = null;
    let best = 0;
    if (row) {
      Object.keys(row).forEach(id => {
        if (killer && +id === killer.id) return;
        if (row[id] > best) { best = row[id]; assist = G.us.find(u => u.id === +id) || null; }
      });
      delete G.ledger[victim.id];
    }
    if (assist) statAdd(assist, 'assists', 1);
    return assist;
  };

  // Força configurada pelo jogador. Unidades antigas não têm o campo: usa o
  // padrão do efeito para não quebrar campeões salvos antes do editor novo.
  const pow = (u, field, fallback) => {
    const v = u && u[field];
    return v == null || !Number.isFinite(+v) ? fallback : +v;
  };
  const healMult = u => {
    const G = T.G;
    return (G && u && (u.woundT || 0) > G.T) ? Math.max(0, 1 - pow(u, 'woundPow', 0.40)) : 1;
  };

  // Efeitos negativos nunca podem virar cura: força configurada ao contrário
  // é lida em valor absoluto, e o dano contínuo vai sempre para T.damage.
  const hostilePow = (s, key, field) => {
    const c = T.efCfg(s, key);
    const v = c[field];
    return Math.abs(Number.isFinite(+v) ? +v : 0);
  };

  // ---------------------------------------------------------------------------
  // Registro e efeitos visuais
  // ---------------------------------------------------------------------------

  // Registro da batalha: habilidades usadas, ordens, quedas e avisos.
  T.logEvent = (txt, kind, team) => {
    const G = T.G;
    if (!G || !txt) return;
    if (!G.logs) G.logs = [];
    G.logs.push({
      t: G.T,
      txt: String(txt),
      kind: kind || 'info',
      team: team == null ? -1 : team
    });
    if (G.logs.length > 80) G.logs.shift();
    if (T.renderLog) T.renderLog();
  };

  T.fx = (x, y, txt, col, k, x2, y2) => {
    if (!T.G || T.noFx) return;
    if (!T.G.fx) T.G.fx = [];
    const kind = k || 't';
    const life = kind === 'ring' ? 0.4 : kind === 'r2' ? 0.55 : kind === 'spark' ? 0.45 : 0.62;
    // Limita os números flutuantes simultâneos para não poluir a arena.
    if (kind === 't' && T.G.fx.filter(f => f.k === 't').length >= 12) {
      const i = T.G.fx.findIndex(f => f.k === 't');
      if (i >= 0) T.G.fx.splice(i, 1);
    }
    const item = { x, y, txt, col, k: kind, x2, y2, l: life, max: life };
    if (kind === 'spark') {
      const n = Math.max(4, Math.min(12, (x2 | 0) || 7));
      item.parts = Array.from({ length: n }, () => {
        const a = Math.random() * Math.PI * 2;
        const sp = 0.4 + Math.random() * 1.2;
        return { vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 0.3, s: 1.2 + Math.random() * 2.2, c: Math.random() < 0.3 ? '#fff7cc' : col };
      });
    }
    T.G.fx.push(item);
  };

  // Aviso curto acima do personagem (buff, debuff, ataque, cura...).
  const CALL_COL = {
    buff: '#7dd3fc', debuff: '#c084fc', atk: '#fda4af', heal: '#86efac',
    crit: '#fde047', box: '#fbbf24', push: '#a5f3fc', cast: '#fcd34d',
    info: '#e5e7eb', enemy: '#fca5a5'
  };

  T.callout = (u, txt, kind) => {
    const G = T.G;
    if (!G || T.noFx || !u || !txt) return;
    if (!G.fx) G.fx = [];
    const text = String(txt);
    const col = CALL_COL[kind] || CALL_COL.info;
    // No máximo 2 avisos por unidade: o novo entra embaixo e o anterior sobe.
    // Se o texto é o mesmo, apenas renova o tempo (sem pilha de repetidos).
    let kept = null;
    for (let i = G.fx.length - 1; i >= 0; i--) {
      const f = G.fx[i];
      if (f.k !== 'call' || f.ref !== u) continue;
      if (f.txt === text) {
        f.l = f.max;
        f.col = col;
        return;
      }
      if (kept) { G.fx.splice(i, 1); continue; }
      kept = f;
      f.off = 1;
    }
    G.fx.push({
      k: 'call',
      ref: u,
      txt: text,
      col,
      l: 0.95,
      max: 0.95,
      off: 0
    });
  };

  T.banner = (txt, kind) => {
    if (!T.G || T.noFx) return;
    T.G.banner = { txt: String(txt), kind: kind || 'info', t: 2.6, max: 2.6 };
  };

  // ---------------------------------------------------------------------------
  // Dano, golpes e projéteis
  // ---------------------------------------------------------------------------

  function onDeath(b, killer) {
    const G = T.G;
    if (!G) return;
    const assist = settleDeath(b, killer);
    if (assist) T.callout(assist, '🤝 assistência', 'info');
    T.fx(b.x, b.y - 22, '☠️', '#fca5a5');
    T.fx(b.x, b.y - 10, '', '#fca5a5', 'spark', 10);
    if (T.shake) T.shake(4, 0.18);
    if (b.team !== 0) {
      if (G.mode === 'sobrevivencia') {
        G.kills = (G.kills || 0) + 1;
        const quick = Math.max(0.45, T.survivalInterval(G.T) * 0.45);
        G.spawnQ.push(G.T + quick * (0.8 + Math.random() * 0.5));
      } else if ((G.mode === 'infinito' || G.histMode === 'infinito') && G.rogue) {
        G.kills = (G.kills || 0) + 1;
        const cfg = T.INFINITE || {};
        const R = G.rogue;
        const boss = !!b._infBoss;
        const energy = boss ? (cfg.bossEnergy || 90) : (cfg.energyMin || 8) + T.rnd((cfg.energyMax || 14) - (cfg.energyMin || 8) + 1);
        grantInfiniteEnergy(energy, boss);
        if (boss) {
          R.bossKills = (R.bossKills || 0) + 1;
          R.bossAlive = false;
          if (b._infChamp && b._infName) {
            const base = (T.RO || []).find(c => c.n === b._infName && !T.isCreature(c) && !T.isBoss(c));
            if (base && !R.bossPool.some(c => c.n === base.n)) R.bossPool.push(T.clone(base));
          }
          T.toast('👑 Mini chefe derrotado! +' + energy + ' energia', 'ok', 2200);
        }
        if (killer && killer.team === 0 && killer.shieldKill) killer.shield = (killer.shield || 0) + killer.shieldKill;
        const quick = Math.max(0.6, infiniteInterval(G.T) * 0.5);
        G.spawnQ.push(G.T + quick * (0.8 + Math.random() * 0.5));
      }
    }
  }

  // Aplica dano direto (golpes, status e colapso), respeitando escudo e morte.
  T.damage = (b, amount, cause, meta) => {
    const G = T.G;
    if (!G || !b || !b.alive || amount <= 0) return 0;
    const attacker = meta && meta.attacker;
    if (meta && meta.crit && attacker) {
      statAdd(attacker, 'crits', 1);
    }
    let left = amount;
    if (b.shield > 0) {
      const absorbed = Math.min(b.shield, left);
      b.shield -= absorbed;
      left -= absorbed;
      if (absorbed > 0.5) T.fx(b.x, b.y - 20, '🛡 ' + Math.round(absorbed), '#38bdf8');
    }
    b.hp -= left;
    statAdd(b, 'taken', left);
    if (attacker) {
      statAdd(attacker, 'dmg', left);
      credit(b, attacker, left);
    }
    if (b.sleepT > G.T && left > 0) {
      b.sleepT = 0;
      T.fx(b.x, b.y - 22, '💤!', '#818cf8');
    }
    if (b.thorns && attacker && attacker.alive && attacker !== b && !(meta && meta.noThorns)) {
      T.damage(attacker, left * b.thorns, 'foi ferido por espinhos', { attacker: b, noThorns: true });
    }
    if (b.reflectT > G.T && attacker && attacker.alive && attacker !== b && !(meta && meta.noReflect)) {
      const ref = left * Math.max(0, pow(b, 'reflectPow', 0.20));
      if (ref > 0) T.damage(attacker, ref, 'foi ferido por reflexo', { attacker: b, noReflect: true, noThorns: true });
    }
    b.fl = G.T + 0.12;
    // Marca usada pelo HUD para mostrar a vida no topo quando há vários inimigos.
    b.hurtUntil = G.T + HITBAR_TIME;
    b.hurtSeq = (T.dmgSeq = (T.dmgSeq || 0) + 1);
    if (b.hp <= 0) {
      b.hp = 0;
      b.alive = false;
      b.o = null;
      b.wind = null;
      b.hitSeq = null;
      b.wish = null;
      b.aimFace = 0;
      b.shield = 0;
      T.logEvent('💀 ' + b.c.n + ' ' + (cause || 'foi nocauteado'), 'ko', b.team);
      unitSfx('ko', b, true);
      onDeath(b, attacker);
    }
    return left;
  };

  T.hit = (a, b, mult, s) => {
    const G = T.G;
    if (!G || !a || !b || !b.alive) return null;
    // Confusão: o golpe volta contra quem o desferiu.
    if ((a.confusT || 0) > G.T && a !== b) {
      T.fx(a.x, a.y - 18, '😵 se acertou', '#f0abfc');
      b = a;
    } else if ((a.madT || 0) > G.T && b.team === a.team) {
      const mates = G.us.filter(x => x.alive && x.team === a.team && x !== a);
      if (mates.length) b = mates.reduce((x, y) => T.dist(a, x) < T.dist(a, y) ? x : y);
    }
    const pa = T.PI[a.c.p] || {};
    const pb = T.PI[b.c.p] || {};

    const dodgeChance = b.dod + (b.dodgeT > G.T ? pow(b, 'dodgePow', T.EFX.dodge.amount) : 0);
    if (Math.random() * 100 < dodgeChance) {
      T.fx(b.x, b.y - 18, 'esquiva', '#93c5fd');
      T.callout(b, '💨 esquivou', 'buff');
      unitSfx('dodge', b, true);
      statAdd(b, 'dodges', 1);
      return { dmg: 0, dodged: true };
    }
    if ((a.blindT || 0) > G.T && Math.random() < pow(a, 'blindPow', 0.25)) {
      T.fx(b.x, b.y - 18, '🙈 errou', '#94a3b8');
      T.callout(a, '🙈 errou', 'debuff');
      return { dmg: 0, missed: true };
    }

    // Dano indefinido (vazio/NaN/infinito) é zero — nunca vira ataque normal.
    const raw = Number.isFinite(+mult) ? +mult : 0;
    let m = raw * Math.pow(1.25, T.rel(a.c, b.c)) * Math.pow(0.75, T.rel(b.c, a.c));
    if (a.buffT > G.T) m *= 1 + pow(a, 'buffPow', 0.30);
    if (pa.dmg) m *= pa.dmg;
    if (pa.dmgLow) m *= 1 + (pa.dmgLow - 1) * (1 - a.hp / a.hpM);
    if (pa.bonusVsHurt && b.hp / Math.max(1, b.hpM) < 0.5) m *= pa.bonusVsHurt;
    if ((a.execBonus || 0) && b.hp / Math.max(1, b.hpM) < 0.5) m *= 1 + a.execBonus;
    if (a.huntBonus) m *= 1 + a.huntBonus * Math.max(0, 1 - a.hp / Math.max(1, a.hpM));
    if (pa.vengeful && a.lastHit === b) m *= 1.2;
    if ((a.weakT || 0) > G.T) m *= Math.max(0, 1 - pow(a, 'weakPow', 0.20));
    const rage = pow(a, 'ragePow', 0.20);
    if (a.rageT > G.T) m *= 1 + rage;
    if (pb.dr) m *= pb.dr;
    if (b.drT > G.T) m *= Math.max(0, 1 - pow(b, 'drPow', 0.28));
    if (b.rageT > G.T) m *= Math.max(0, 1 - rage / 2);
    if (b.curseT > G.T) m *= 1 + pow(b, 'cursePow', 0.25);
    if ((b.vulnT || 0) > G.T) m *= 1 + pow(b, 'vulnPow', 0.15);
    if ((b.armorBreakT || 0) > G.T) m *= 1 + pow(b, 'armorBreakPow', 0.20);

    // Protetora: aliados próximos dividem a proteção.
    const guard = G.us.find(x => x.alive && x !== b && x.team === b.team &&
      (T.PI[x.c.p] || {}).allyDr && T.dist(x, b) < 90);
    if (guard) m *= (T.PI[guard.c.p] || {}).allyDr || 0.9;

    const critBonus = a.o ? (a.o.k === 'atk' ? 15 : a.o.k === 'fin' ? 30 : 0) : 0;
    let critChance = a.crit + critBonus + (a.critT > G.T ? pow(a, 'critPow', T.EFX.crit.amount) : 0);
    if ((a.execCrit || 0) && b.hp / Math.max(1, b.hpM) < 0.4) critChance += a.execCrit;
    const crit = Math.random() * 100 < critChance;
    let critFx = null;
    if (crit && s && s.ef && s.ef.critFx && effectRoll(s, 'critFx', b)) {
      critFx = T.efCfg(s, 'critFx');
    }
    if (crit) {
      if (critFx && critFx.mode !== 'dano') m = 0;
      else m *= critFx ? Math.max(1, critFx.d / 100) : 1.5;
    }
    if (m <= 0 && !critFx) {
      T.fx(b.x, b.y - 18, '0', '#9ca3af');
      return { dmg: 0 };
    }
    if (b.o && b.o.k === 'def') m *= 0.7;
    m = Math.min(m, T.BAL.damageCap);

    const base = T.dmgBase(a, s && s.base);
    const dmg = base * m;
    T.fx(b.x, b.y - 18, Math.round(dmg) + (crit ? '!' : ''), crit ? '#fde047' : '#fff');
    T.fx(b.x, b.y - 8, '', crit ? '#fde047' : (a.c.c || '#fff'), 'spark', crit ? 10 : 5);
    if (crit && T.shake) T.shake(2.5, 0.12);
    unitSfx(crit ? 'crit' : 'hit', a, true);
    if (dmg > 0) T.damage(b, dmg, 'foi nocauteado', { attacker: a, crit });
    b.lastHit = a;

    if (crit) {
      T.callout(a, '💥 crítico ' + Math.round(dmg), 'crit');
      // Todo crítico deixa uma caixinha de bônus perto de quem criticou.
      T.spawnBox(a.x + (Math.random() * 44 - 22), a.y + (Math.random() * 44 - 22));
      if (critFx && critFx.mode !== 'dano') {
        const mode = critFx.mode;
        const fake = { ef: {}, efv: {}, mult: s.mult, cat: s.cat };
        if (mode === 'chamas') fake.ef.burn = 1;
        else if (mode === 'veneno') fake.ef.poison = 1;
        else if (mode === 'paralise') fake.ef.paralyze = 1;
        if (Object.keys(fake.ef).length) {
          fake.efv = Object.assign({}, s.efv || {});
          if (mode === 'chamas') fake.efv.burn = { d: 4, p: Math.max(20, critFx.d / 4), c: 100 };
          else if (mode === 'veneno') fake.efv.poison = { d: 5, p: Math.max(14, critFx.d / 5), c: 100 };
          applyStatus(a, b, fake);
          T.fx(b.x, b.y - 28, '💥 ' + T.EFMODE.critFx[mode], '#fde047');
        }
      }
    }

    // Sanguinária e o efeito Roubar vida recuperam parte do dano causado.
    const steal = (pa.lifesteal || 0) + (a.stealT > G.T ? pow(a, 'stealPow', T.EFX.drain.pct) : 0) + (a.vamp || 0);
    if (steal && dmg > 0 && a.alive) {
      const before = a.hp;
      a.hp = Math.min(a.hpM, a.hp + dmg * steal * healMult(a));
      statAdd(a, 'heal', a.hp - before);
      if (a.hp > before) T.callout(a, '🩸 +' + Math.round(a.hp - before), 'heal');
    }

    // Masoquista: apanhar deixa a unidade furiosa.
    if (pb.rage && b.alive) {
      b.rageT = G.T + 4;
      T.callout(b, '😤 fúria', 'buff');
    }
    return { dmg, crit };
  };

  T.shoot = (a, target, mult, speed, sprite, skill, rng, seq) => {
    const G = T.G;
    if (!G || !a || !target) return;
    const d = Math.max(1, T.dist(a, target));
    const v = Math.max(60, (speed || 230) * (1 + (a.projSpeed || 0)));
    const sk = skill || {};
    const cfg = key => T.efCfg(sk, key);
    const pierce = sk.ef && sk.ef.pierce ? cfg('pierce') : null;
    const bounce = sk.ef && sk.ef.bounce ? cfg('bounce') : null;
    const homing = sk.ef && sk.ef.homing ? cfg('homing') : null;
    const chain = sk.ef && sk.ef.chain ? cfg('chain') : null;
    G.pr.push({
      x: a.x,
      y: a.y,
      vx: (target.x - a.x) / d,
      vy: (target.y - a.y) / d,
      v,
      m: Number.isFinite(+mult) ? +mult : 0,
      a,
      s: skill || null,
      seq: seq || null,
      sp: sprite || (T.pixelProj ? ((T.pixelProj(skill, a.c) || {}).src || '') : ''),
      l: (rng || 300) / v,
      col: T.TY[a.c.t],
      psize: T.clamp(Number(sk.psize == null ? 1 : sk.psize) || 1, 0.3, 4),
      tgt: target,
      pierceLeft: (pierce ? (pierce.p > 0 ? Math.round(pierce.p) : Infinity) : 0) + Math.round(a.projPierce || 0),
      bouncesLeft: (bounce ? Math.max(1, Math.round(bounce.p)) : 0) + Math.round(a.projBounce || 0),
      homing: (homing ? homing.p / 100 : 0) + (a.projHoming || 0),
      homingRange: Math.max(homing ? Math.max(60, homing.d) : 0, a.projHoming ? 180 + (a.projHomingRange || 0) : 0),
      chainLeft: (chain ? Math.max(1, Math.round(chain.p)) : 0) + Math.round(a.projChain || 0),
      chainRadius: Math.max(chain ? Math.max(60, chain.d) : 0, a.projChain ? 150 + (a.projChainRadius || 0) : 0),
      seen: []
    });
  };

  // Empurrão de verdade: adiciona velocidade e trava o movimento por um instante.
  function pushAway(from, to, mult) {
    const G = T.G;
    if (!G || !to || !to.alive) return;
    let dx = to.x - from.x;
    let dy = to.y - from.y;
    let d = Math.hypot(dx, dy);
    if (d < 1) {
      const a = Math.random() * Math.PI * 2;
      dx = Math.cos(a);
      dy = Math.sin(a);
      d = 1;
    }
    const force = T.BAL.pushBase * Math.max(0.5, mult || 1);
    to.kx += dx / d * force;
    to.ky += dy / d * force;
    to.pushT = Math.max(to.pushT || 0, G.T + 0.34);
    T.callout(to, '🌬️ empurrão', 'push');
  }

  // Puxão: puxa o alvo em direção ao usuário (inverso do empurrão).
  function pullTo(from, to, mult) {
    const G = T.G;
    if (!G || !to || !to.alive) return;
    let dx = from.x - to.x;
    let dy = from.y - to.y;
    let d = Math.hypot(dx, dy);
    if (d < 18) return; // já está perto o suficiente
    const force = T.BAL.pushBase * Math.max(0.5, mult || 1) * 0.85;
    to.kx += dx / d * force;
    to.ky += dy / d * force;
    to.pushT = Math.max(to.pushT || 0, G.T + 0.28);
    T.callout(to, '🧲 puxão', 'push');
    if (T.metaAdd) T.metaAdd('pulls', 1);
  }

  // ---------------------------------------------------------------------------
  // Status e habilidades
  // ---------------------------------------------------------------------------

  function controlDur(u, dur) {
    const pi = T.PI[u.c.p] || {};
    return dur * (1 - (pi.controlResist || 0));
  }

  // Aplica status ofensivos. Duração e força vêm da configuração do efeito;
  // campeões antigos sem `efv` continuam escalando pelo multiplicador.
  // Cada efeito tem sua própria chance, independente de ter havido dano.
  // Legacy (sem `efv.c`) continua com 100%.
  function effectRoll(s, key, target) {
    const cfg = T.efCfg(s, key);
    const c = cfg.c == null ? 100 : cfg.c;
    if (c <= 0) return false;
    if (c >= 100) return true;
    const ok = Math.random() * 100 < c;
    if (!ok && target && target.alive && T.fx) {
      T.fx(target.x, target.y - 14, '✖', '#cbd5e1');
    }
    return ok;
  }

  function applyStatus(u, e, s) {
    const G = T.G;
    if (!G || !e.alive) return;
    const ef = s.ef || {};
    const keys = [];
    const dot = (timeField, dmgField, key) => {
      if (!effectRoll(s, key, e)) return;
      const cfg = T.efCfg(s, key);
      const d = hostilePow(s, key, 'd');
      const p = hostilePow(s, key, 'p');
      e[timeField] = Math.max(e[timeField], G.T + d);
      e[dmgField] = Math.max(e[dmgField], T.dmgBase(u, cfg.base) * p / 100);
      // Guarda quem aplicou o dano contínuo para creditar no relatório.
      e.dotOwner = u;
      keys.push(key);
    };
    if (ef.burn) dot('burnT', 'burnD', 'burn');
    if (ef.poison) dot('poisonT', 'poisonD', 'poison');
    if (ef.bleed) dot('bleedT', 'bleedD', 'bleed');
    if (ef.curse && effectRoll(s, 'curse', e)) {
      const d = hostilePow(s, 'curse', 'd');
      e.curseT = Math.max(e.curseT, G.T + d);
      e.cursePow = Math.max(e.cursePow || 0, hostilePow(s, 'curse', 'p') / 100);
      keys.push('curse');
    }
    if (ef.paralyze && effectRoll(s, 'paralyze', e)) {
      e.paraT = Math.max(e.paraT, G.T + controlDur(e, hostilePow(s, 'paralyze', 'd')));
      keys.push('para');
    }
    if (ef.slow && effectRoll(s, 'slow', e)) {
      e.slowT = Math.max(e.slowT, G.T + controlDur(e, hostilePow(s, 'slow', 'd')));
      e.slowPow = Math.max(e.slowPow || 0, hostilePow(s, 'slow', 'p') / 100);
      keys.push('slow');
    }
    if (ef.confuse && effectRoll(s, 'confuse', e)) {
      e.confusT = Math.max(e.confusT || 0, G.T + controlDur(e, hostilePow(s, 'confuse', 'd')));
      keys.push('confuse');
    }
    if (ef.mad && effectRoll(s, 'mad', e)) {
      e.madT = Math.max(e.madT || 0, G.T + controlDur(e, hostilePow(s, 'mad', 'd')));
      keys.push('mad');
    }
    if (ef.stun && effectRoll(s, 'stun', e)) {
      e.stunT = Math.max(e.stunT || 0, G.T + controlDur(e, hostilePow(s, 'stun', 'd')));
      keys.push('stun');
    }
    if (ef.silence && effectRoll(s, 'silence', e)) {
      e.silenceT = Math.max(e.silenceT || 0, G.T + controlDur(e, hostilePow(s, 'silence', 'd')));
      keys.push('silence');
    }
    if (ef.blind && effectRoll(s, 'blind', e)) {
      e.blindT = Math.max(e.blindT || 0, G.T + controlDur(e, hostilePow(s, 'blind', 'd')));
      e.blindPow = Math.max(e.blindPow || 0, hostilePow(s, 'blind', 'p') / 100);
      keys.push('blind');
    }
    if (ef.root && effectRoll(s, 'root', e)) {
      e.rootT = Math.max(e.rootT || 0, G.T + controlDur(e, hostilePow(s, 'root', 'd')));
      keys.push('root');
    }
    if (ef.fear && effectRoll(s, 'fear', e)) {
      e.fearT = Math.max(e.fearT || 0, G.T + controlDur(e, hostilePow(s, 'fear', 'd')));
      e.fearSrc = u;
      keys.push('fear');
    }
    if (ef.weak && effectRoll(s, 'weak', e)) {
      e.weakT = Math.max(e.weakT || 0, G.T + controlDur(e, hostilePow(s, 'weak', 'd')));
      e.weakPow = Math.max(e.weakPow || 0, hostilePow(s, 'weak', 'p') / 100);
      keys.push('weak');
    }
    if (ef.vuln && effectRoll(s, 'vuln', e)) {
      e.vulnT = Math.max(e.vulnT || 0, G.T + controlDur(e, hostilePow(s, 'vuln', 'd')));
      e.vulnPow = Math.max(e.vulnPow || 0, hostilePow(s, 'vuln', 'p') / 100);
      keys.push('vuln');
    }
    if (ef.wound && effectRoll(s, 'wound', e)) {
      e.woundT = Math.max(e.woundT || 0, G.T + controlDur(e, hostilePow(s, 'wound', 'd')));
      e.woundPow = Math.max(e.woundPow || 0, hostilePow(s, 'wound', 'p') / 100);
      keys.push('wound');
    }
    if (ef.sleep && effectRoll(s, 'sleep', e)) {
      e.sleepT = Math.max(e.sleepT || 0, G.T + controlDur(e, hostilePow(s, 'sleep', 'd')));
      keys.push('sleep');
    }
    if (ef.armorBreak && effectRoll(s, 'armorBreak', e)) {
      e.armorBreakT = Math.max(e.armorBreakT || 0, G.T + controlDur(e, hostilePow(s, 'armorBreak', 'd')));
      e.armorBreakPow = Math.max(e.armorBreakPow || 0, hostilePow(s, 'armorBreak', 'p') / 100);
      keys.push('armorBreak');
    }
    if (ef.atkSlow && effectRoll(s, 'atkSlow', e)) {
      e.atkSlowT = Math.max(e.atkSlowT || 0, G.T + controlDur(e, hostilePow(s, 'atkSlow', 'd')));
      e.atkSlowPow = Math.max(e.atkSlowPow || 0, hostilePow(s, 'atkSlow', 'p') / 100);
      keys.push('atkSlow');
    }
    if (!keys.length) return;
    T.callout(e, keys.map(k => T.STAT[k][0]).join(''), 'debuff');
    T.logEvent(
      keys.map(k => T.STAT[k][0]).join('') + ' ' + e.c.n + ': ' +
      keys.map(k => T.STAT[k][1].toLowerCase()).join(', '),
      'debuff',
      e.team
    );
  }

  // Buffs positivos no alvo escolhido. Cada efeito usa sua própria duração e
  // força; `power` é o antigo buff implícito do tipo Buff, agora explícito.
  function applyBoost(u, s, chosen) {
    const G = T.G;
    if (!G) return;
    const ef = s.ef || {};
    const targets = (chosen == null ? [u] : chosen).filter(a => a && a.alive);
    if (!targets.length) return;
    const keys = [];
    const arm = (key, field, powField, c, fraction) => {
      const dur = Math.abs(Number.isFinite(+c.d) ? +c.d : 0);
      const strength = Math.abs(Number.isFinite(+c.p) ? +c.p : 0);
      targets.forEach(a => {
        a[field] = Math.max(a[field] || 0, G.T + dur);
        if (powField) a[powField] = fraction ? strength / 100 : strength;
      });
      keys.push(key);
    };

    if (ef.power && effectRoll(s, 'power', chosen && chosen[0])) arm('power', 'buffT', 'buffPow', T.efCfg(s, 'power'), true);
    else if (s.cat === 'buff' && !s.efv) {
      // Só campeões salvos antes do seletor de efeitos tinham buff implícito.
      arm('power', 'buffT', 'buffPow', T.efCfg({ ef: { power: 1 }, mult: s.mult }, 'power'), true);
    }
    if (ef.crit && effectRoll(s, 'crit', chosen && chosen[0])) arm('crit', 'critT', 'critPow', T.efCfg(s, 'crit'), false);
    if (ef.haste && effectRoll(s, 'haste', chosen && chosen[0])) arm('haste', 'hasteT', 'hastePow', T.efCfg(s, 'haste'), true);
    if (ef.move && effectRoll(s, 'move', chosen && chosen[0])) arm('move', 'moveT', 'movePow', T.efCfg(s, 'move'), true);
    if (ef.dodge && effectRoll(s, 'dodge', chosen && chosen[0])) arm('dodge', 'dodgeT', 'dodgePow', T.efCfg(s, 'dodge'), false);
    if (ef.drain && effectRoll(s, 'drain', chosen && chosen[0])) arm('drain', 'stealT', 'stealPow', T.efCfg(s, 'drain'), true);
    if (ef.rage && effectRoll(s, 'rage', chosen && chosen[0])) arm('rage', 'rageT', 'ragePow', T.efCfg(s, 'rage'), true);
    if (ef.guard && effectRoll(s, 'guard', chosen && chosen[0])) arm('guard', 'drT', 'drPow', T.efCfg(s, 'guard'), true);
    if (ef.regen && effectRoll(s, 'regen', chosen && chosen[0])) {
      const c = T.efCfg(s, 'regen');
      targets.forEach(a => {
        a.regenT = Math.max(a.regenT || 0, G.T + Math.abs(c.d));
        a.regenD = Math.max(a.regenD || 0, a.hpM * Math.abs(c.p) / 100);
      });
      keys.push('regen');
    }
    if (ef.reflect && effectRoll(s, 'reflect', chosen && chosen[0])) arm('reflect', 'reflectT', 'reflectPow', T.efCfg(s, 'reflect'), true);
    if (ef.extraHits && effectRoll(s, 'extraHits', chosen && chosen[0])) {
      const c = T.efCfg(s, 'extraHits');
      const p = Math.max(1, Math.round(Math.abs(Number.isFinite(+c.p) ? +c.p : 1)));
      if (c.mode === 'time') {
        const dur = Math.abs(Number.isFinite(+c.d) ? +c.d : 0);
        targets.forEach(a => {
          a.extraHitsT = Math.max(a.extraHitsT || 0, G.T + dur);
          a.extraHitsP = Math.max(a.extraHitsP || 0, p);
        });
      } else {
        targets.forEach(a => { a.extraHitsNext = (a.extraHitsNext || 0) + p; });
      }
      keys.push('extraHits');
    }
    if (ef.cleanse && effectRoll(s, 'cleanse', chosen && chosen[0])) {
      targets.forEach(a => {
        ['burnT', 'poisonT', 'bleedT', 'curseT', 'paraT', 'slowT',
          'confusT', 'madT', 'stunT', 'silenceT', 'blindT', 'rootT', 'fearT',
          'weakT', 'vulnT', 'woundT', 'sleepT', 'armorBreakT', 'atkSlowT',
          'burnD', 'poisonD', 'bleedD', 'blindPow', 'weakPow', 'vulnPow',
          'woundPow', 'armorBreakPow', 'atkSlowPow'].forEach(k => { a[k] = 0; });
      });
      keys.push('cleanse');
    }
    if (!keys.length) return;
    targets.forEach(a => T.callout(a, keys.map(k => T.STAT[k][0]).join(''), 'buff'));
    T.logEvent(
      keys.map(k => T.STAT[k][0]).join('') + ' ' + u.c.n + ': ' +
      keys.map(k => T.STAT[k][1].toLowerCase()).join(', '),
      'buff',
      u.team
    );
  }

  // Choque que salta entre inimigos. O modo pode escolher quantidade ou raio.
  function shockChain(u, s, anchor, foes) {
    const G = T.G;
    if (!G || !anchor || !foes || !foes.length) return;
    const cfg = T.efCfg(s, 'shockChain');
    const sorted = foes.slice().sort((a, b) =>
      T.dist(anchor, a) - T.dist(anchor, b));
    const list = cfg.mode === 'distancia'
      ? sorted.filter(e => T.dist(anchor, e) <= cfg.p)
      : sorted.slice(0, Math.max(1, Math.round(cfg.p)));
    let from = anchor;
    list.forEach(e => {
      if (!e.alive) return;
      T.hit(u, e, s.mult, s);
      applyStatus(u, e, s);
      T.fx(from.x, from.y, '', '#a78bfa', 'line', e.x, e.y);
      T.fx(e.x, e.y - 12, '⚡', '#c4b5fd');
      from = e;
    });
  }

  // Runa: círculo mágico preso ao chão que dispara depois de um tempo.
  function spawnRune(u, s, anchor) {
    const G = T.G;
    if (!G || !anchor) return;
    const cfg = T.efCfg(s, 'rune');
    G.runes = G.runes || [];
    G.runes.push({
      x: anchor.x, y: anchor.y, r: Math.max(20, cfg.p),
      delay: Math.max(0.2, cfg.d), born: G.T,
      owner: u, team: u.team, s: T.clone(s)
    });
    T.fx(anchor.x, anchor.y, '🔮 runa', '#a78bfa');
  }

  // Efeitos de uma habilidade. Buff/debuff caem direto no alvo escolhido e não
  // usam projétil nem alcance. Dano e status ofensivos só funcionam no acerto.
  T.apply = (u, s, primary) => {
    const G = T.G;
    if (!G) return;
    const ef = s.ef || {};
    const alvo = Object.hasOwn(T.SALVO, s.alvo) ? s.alvo : T.inferAlvo(s);
    const direct = s.cat === 'buff' || s.cat === 'debuff';
    const mad = (u.madT || 0) > G.T;
    const allies = G.us.filter(x => x.alive && x.team === u.team);
    // Loucura inverte o lado hostil: aliados viram alvos das habilidades ofensivas.
    const enemies = mad
      ? G.us.filter(x => x.alive && x.team === u.team && x !== u)
      : G.us.filter(x => x.alive && x.team !== u.team);
    const isFoe = x => !!(x && x.alive && (mad
      ? (x.team === u.team && x !== u) : x.team !== u.team));
    const nearest = list => list.length
      ? list.reduce((a, b) => (T.dist(u, a) < T.dist(u, b) ? a : b)) : null;
    const lowAlly = allies.length
      ? allies.reduce((a, b) => (a.hp / a.hpM < b.hp / b.hpM ? a : b)) : u;
    // Efeitos negativos/de cenário e dano sempre caem em inimigos. Efeitos
    // positivos (cura, escudo, buffs) sempre caem em aliados — nunca no inimigo,
    // mesmo se o jogador marcar um alvo estranho no editor.
    const fieldKeys = Object.keys(T.FIELD_EF).filter(k => ef[k]);
    const objKeys = Object.keys(T.OBJ_EF || {}).filter(k => ef[k]);
    const negKeys = Object.keys(T.EFN).filter(k =>
      ef[k] && (T.EFMETA[k] || {}).g === 'negativo');
    const hostile = s.cat === 'dano' || s.cat === 'debuff' ||
      negKeys.length > 0 || fieldKeys.length > 0 || objKeys.indexOf('trap') >= 0 || !!ef.push || !!ef.pull;
    let targets = [];

    if (hostile) {
      if (s.mode === 'proj') {
        const picked = isFoe(primary) ? primary : null;
        targets = picked ? [picked] : [];
      } else if (s.mode === 'contato') {
        targets = enemies.filter(e => T.dist(u, e) < (s.rad || 70) * (u.areaMult || 1));
      } else {
        const picked = isFoe(primary) ? primary : nearest(enemies);
        targets = picked ? [picked] : [];
      }
      if (ef.area && targets.length) {
        const center = targets[0];
        targets = enemies.filter(e => T.dist(e, center) < (s.rad || 70) * (u.areaMult || 1));
      }
      targets.forEach(e => {
        if (s.cat === 'dano') T.hit(u, e, s.mult, s);
        applyStatus(u, e, s);
        if (ef.push && effectRoll(s, 'push', e)) pushAway(u, e, Math.abs(T.efCfg(s, 'push').p));
        if (ef.pull && effectRoll(s, 'pull', e)) pullTo(u, e, Math.abs(T.efCfg(s, 'pull').p));
        if (ef.projPush && effectRoll(s, 'projPush', e)) pushAway(u, e, Math.abs(T.efCfg(s, 'projPush').p));
      });
    }

    // Ponto de origem das zonas e das criaturas: o alvo atingido, ou o próprio
    // conjurador quando a habilidade não tem alvo ofensivo.
    const anchor = targets[0] || (alvo === 'enemy' ? (nearest(enemies) || u) : u);
    if (ef.shockChain && effectRoll(s, 'shockChain', anchor)) shockChain(u, s, anchor, enemies);
    if (ef.rune && effectRoll(s, 'rune', anchor)) spawnRune(u, s, anchor);
    // Vários efeitos viram várias zonas vizinhas, para não ficarem empilhadas
    // umas sobre as outras e todas aplicarem no mesmo instante.
    fieldKeys.filter(k => effectRoll(s, k, anchor)).forEach((k, i, list) => {
      const n = list.length;
      const a = n > 1 ? (i * Math.PI * 2 / n) : 0;
      const d = n > 1 ? Math.min(28, 16 + 6 * i) : 0;
      T.spawnField(u, s, k, anchor.x + Math.cos(a) * d, anchor.y + Math.sin(a) * d);
    });
    if (fieldKeys.length) unitSfx('field', u, true);
    if (ef.summon && effectRoll(s, 'summon', anchor)) T.summonCreatures(u, s, anchor.x, anchor.y);
    objKeys.filter(k => effectRoll(s, k, anchor)).forEach((k, i, list) => {
      const n = list.length;
      const a = n > 1 ? (i * Math.PI * 2 / n) : 0;
      const d = n > 1 ? 26 : 0;
      T.spawnObject(u, s, k, anchor.x + Math.cos(a) * d, anchor.y + Math.sin(a) * d);
    });

    const icon = fieldKeys.length ? (T.FIELD_EF[fieldKeys[0]] === 'burn' ? '🔥' : '🌍')
      : objKeys.length ? (objKeys[0] === 'wall' ? '🧱' : objKeys[0] === 'trap' ? '💣' : '🗿')
      : ef.summon ? '🐣'
      : ef.heal ? '💚'
      : s.cat === 'buff' ? '✨'
      : s.cat === 'debuff' ? '💜'
      : ef.pull ? '🧲'
      : ef.push ? '🌬️'
      : (T.SCAT[s.cat] || '✨').split(' ')[0];
    const tierMark = s.tier === 'ultimate' ? '★ ' : '';
    const who = targets.length > 1 ? targets.length + ' inimigos'
      : (targets[0] ? targets[0].c.n : '');
    T.logEvent(
      icon + ' ' + u.c.n + ' usou ' + tierMark + s.n + (who ? ' em ' + who : ''),
      'skill',
      u.team
    );

    const support = direct && alvo === 'self' ? [u]
      : (ef.area ? allies.filter(a => T.dist(a, anchor) < (s.rad || 70) * (u.areaMult || 1)) : [lowAlly]);

    if (ef.heal && support.length && effectRoll(s, 'heal', support[0])) {
      const c = T.efCfg(s, 'heal');
      support.forEach(a => {
        let amount = a.hpM * Math.abs(c.p) / 100;
        const pa = T.PI[a.c.p] || {};
        if (pa.healBonus) amount *= pa.healBonus;
        if (a.curseT > G.T) amount *= 0.5;
        amount *= healMult(a);
        const before = a.hp;
        a.hp = Math.min(a.hpM, a.hp + amount);
        const gained = Math.round(a.hp - before);
        T.fx(a.x, a.y - 16, '+cura', '#86efac');
        if (gained > 0) {
          statAdd(u, 'heal', gained);
          T.callout(a, '💚 +' + gained, 'heal');
          T.logEvent('💚 ' + u.c.n + ' curou ' + a.c.n + ' (+' + gained + ')', 'heal', u.team);
          unitSfx('heal', u);
        }
      });
    }

    if (ef.shield && support.length && effectRoll(s, 'shield', support[0])) {
      const c = T.efCfg(s, 'shield');
      support.forEach(a => {
        const amount = a.hpM * Math.abs(c.p) / 100;
        a.shield = Math.max(a.shield || 0, amount);
        a.shieldT = G.T + Math.abs(c.d);
        T.callout(a, '🛡 ' + Math.round(amount), 'buff');
        T.logEvent('🛡 ' + a.c.n + ' ganhou escudo (' + Math.round(amount) + ')', 'buff', a.team);
        unitSfx('shield', u);
      });
    }

    // Efeitos positivos marcados no editor (inclusive em habilidades "Outro").
    applyBoost(u, s, support);

    const ox = targets[0] ? targets[0].x : u.x;
    const oy = targets[0] ? targets[0].y : u.y;
    if (s.mode === 'contato' || ef.area) T.fx(ox, oy, '', T.CC[s.cat], 'r2', (s.rad || 70) * (u.areaMult || 1));
    else T.fx(ox, oy, '', T.CC[s.cat], 'ring');
    // A sprite `sprite` é exclusiva do projétil (T.shoot). Não desenhar imagem
    // genérica no alvo: isso fazia a mesma arte aparecer em lugares diferentes.
  };

  function skillScore(u, s, target, G) {
    const ef = s.ef || {};
    const team = G.us.filter(x => x.alive && x.team === u.team);
    const low = team.length
      ? team.reduce((a, b) => (a.hp / a.hpM < b.hp / b.hpM ? a : b))
      : u;
    if (ef.heal && low && low.hp < low.hpM * 0.65) {
      return 120 + (1 - low.hp / low.hpM) * 60;
    }
    const boosts = BOOST_EF.filter(k => ef[k]);
    // Buffos em golpes ofensivos são bônus, não mudam a prioridade da IA.
    const boostPrimary = s.cat === 'buff' || (s.cat === 'outro' && boosts.length);
    if (boostPrimary) {
      const allActive = boosts.length
        ? boosts.every(k => k === 'cleanse' ? false : u[BOOST_FIELD[k]] > G.T)
        : u.buffT > G.T;
      if (allActive) return -1;
      const enemyNear = G.us.some(e => e.alive && e.team !== u.team && T.dist(u, e) < 240);
      return enemyNear ? 55 : (u.hp < u.hpM * 0.6 ? 45 : -1);
    }
    // Debuff funciona no inimigo atual sem exigir alcance ou projétil.
    if (s.cat === 'debuff') {
      if (!target) return -1;
      const status = ['burn', 'poison', 'bleed', 'curse', 'paralyze', 'slow', 'confuse', 'mad', 'stun', 'silence', 'blind', 'root', 'fear', 'weak', 'vuln', 'wound', 'sleep', 'armorBreak', 'atkSlow']
        .filter(k => ef[k]);
      const timerOf = {
        burn: 'burnT', poison: 'poisonT', bleed: 'bleedT', curse: 'curseT',
        paralyze: 'paraT', slow: 'slowT', confuse: 'confusT', mad: 'madT',
        stun: 'stunT', silence: 'silenceT', blind: 'blindT', root: 'rootT', fear: 'fearT',
        weak: 'weakT', vuln: 'vulnT', wound: 'woundT', sleep: 'sleepT',
        armorBreak: 'armorBreakT', atkSlow: 'atkSlowT'
      };
      const missing = status.filter(k => (target[timerOf[k]] || 0) <= G.T).length;
      return 44 + s.mult * 6 + missing * 6;
    }
    const fieldKeys = Object.keys(T.FIELD_EF).filter(k => ef[k]);
    const negKeys = Object.keys(T.EFN).filter(k =>
      ef[k] && (T.EFMETA[k] || {}).g === 'negativo');
    if (ef.summon) {
      const pets = G.us.filter(x => x.alive && x.team === u.team && x.kind === 'criatura').length;
      return pets < T.BAL.summonMax ? 42 : -1;
    }
    const objKeys = Object.keys(T.OBJ_EF || {}).filter(k => ef[k]);
    const am = u.areaMult || 1;
    if (fieldKeys.length && s.cat !== 'dano') {
      return target && T.dist(u, target) < (s.rng || 150) * am + (s.rad || 70) * am ? 48 : -1;
    }
    if (objKeys.length && s.cat !== 'dano') {
      const hasTrap = objKeys.indexOf('trap') >= 0;
      if (hasTrap) return target && T.dist(u, target) < (s.rng || 150) * am + (s.rad || 70) * am ? 44 : -1;
      return 36; // wall/totem: pode usar preventivamente
    }
    const offensive = s.cat === 'dano' || !!ef.push || !!ef.pull || negKeys.length > 0 || fieldKeys.length > 0 || objKeys.indexOf('trap') >= 0;
    if (!offensive || !target) return -1;
    if (s.cat === 'dano' && !(s.mult > 0) && !negKeys.length && !fieldKeys.length) return -1;

    if (s.mode === 'contato') {
      const inRange = G.us.filter(e => e.alive && e.team !== u.team && T.dist(u, e) < (s.rad || 70) * (u.areaMult || 1));
      if (!inRange.length) return -1;
      let score = 20 + s.mult * 10 + inRange.length * 14;
      if (s.tier === 'ultimate') score += 12 + inRange.length * 6;
      if (ef.paralyze || ef.curse) score += 8;
      return score;
    }

    if (T.dist(u, target) > (s.rng || 150) * (u.areaMult || 1)) return -1;
    let score = 18 + s.mult * 10 + T.rel(u.c, target.c) * 6;
    if (s.tier === 'ultimate') score += target.hp / target.hpM > 0.5 ? 16 : 5;
    if (s.tier === 'media') score += 4;
    if (ef.burn && target.burnT > G.T) score -= 6;
    if (ef.poison && target.poisonT > G.T) score -= 6;
    if (ef.bleed && target.bleedT > G.T) score -= 5;
    if (ef.curse && target.curseT > G.T) score -= 5;
    if (ef.paralyze && target.paraT > G.T) score -= 12;
    if (ef.stun && (target.stunT || 0) > G.T) score -= 12;
    if (ef.silence && (target.silenceT || 0) > G.T) score -= 8;
    if (ef.root && (target.rootT || 0) > G.T) score -= 8;
    if (ef.fear && (target.fearT || 0) > G.T) score -= 8;
    if (ef.sleep && (target.sleepT || 0) > G.T) score -= 10;
    if (ef.blind && (target.blindT || 0) > G.T) score -= 6;
    if (ef.weak && (target.weakT || 0) > G.T) score -= 5;
    if (ef.vuln && (target.vulnT || 0) > G.T) score -= 5;
    if (ef.wound && (target.woundT || 0) > G.T) score -= 5;
    if (ef.armorBreak && (target.armorBreakT || 0) > G.T) score -= 5;
    if (ef.atkSlow && (target.atkSlowT || 0) > G.T) score -= 5;
    if (target.hp / target.hpM < 0.25 && s.mult > 2.6) score -= 10;
    return score;
  }

  function extraHitBonus(u) {
    const G = T.G;
    if (!G || !u) return 0;
    let n = 0;
    if ((u.extraHitsT || 0) > G.T) n += Math.max(0, Math.round(u.extraHitsP || 0));
    n += Math.max(0, Math.round(u.extraHitsNext || 0));
    return n;
  }

  function consumeExtraHitsNext(u) {
    if (u && u.extraHitsNext) u.extraHitsNext = 0;
  }

  // Sequência de golpes: só ataques têm `hits`. A recarga da habilidade fica
  // zerada até o último acerto (ou até não haver mais alvos para acertar).
  function isMultiHit(s, u) {
    const base = Math.max(1, Math.round((s && s.hits) || 1));
    const bonus = (s && s.cat === 'dano') ? extraHitBonus(u) : 0;
    return !!(s && s.cat === 'dano' && (base + bonus) > 1);
  }

  function seqGap(s) {
    return Math.max(T.SKILL_RANGE.gapMin, +(s && s.gap) || T.SKILL_RANGE.gapMin);
  }

  function sequenceTarget(u, seq) {
    if (seq.tgt && seq.tgt.alive && seq.tgt.team !== u.team) return seq.tgt;
    seq.tgt = nearestEnemyOf(u);
    return seq.tgt;
  }

  function finishSeq(u, seq) {
    if (!u || u.hitSeq !== seq) return;
    u.hitSeq = null;
    seq.s.t = seq.s.cd * (u.cdr || 1);
  }

  // Conta um acerto (ou uma tentativa que expirou). Não recarrega antes do fim.
  function seqHit(u, seq, target) {
    const G = T.G;
    if (!G || !u || u.hitSeq !== seq) return;
    seq.waiting = false;
    seq.done += 1;
    if (seq.done >= seq.total) {
      finishSeq(u, seq);
      return;
    }
    if (target && target.alive && target.team !== u.team) seq.tgt = target;
    seq.next = G.T + seqGap(seq.s);
  }

  function seqStep(u) {
    const G = T.G;
    const seq = u && u.hitSeq;
    if (!G || !seq || !u.alive || seq.waiting || G.T < seq.next) return;
    if ((u.silenceT || 0) > G.T || (u.stunT || 0) > G.T || (u.sleepT || 0) > G.T || (u.paraT || 0) > G.T || (u.fearT || 0) > G.T) { finishSeq(u, seq); return; }
    const target = sequenceTarget(u, seq);
    if (!target) {
      finishSeq(u, seq);
      return;
    }
    const s = seq.s;
    u.animDir = target ? (target.x < u.x ? -1 : 1) : (u.face || 1);
    if (s.mode === 'proj') {
      u.animKind = 'recoil'; u.animDur = 0.18; u.animT = G.T + u.animDur;
      seq.waiting = true;
      T.shoot(u, target, s.mult, s.pspd, s.sprite, s, (s.rng || 150) * (u.areaMult || 1), seq);
    } else {
      u.animKind = 'lunge'; u.animDur = 0.16; u.animT = G.T + u.animDur;
      T.apply(u, s, target);
      seqHit(u, seq, target);
    }
  }

  // Som da habilidade conforme seus efeitos: fogo, gelo, raio, vento,
  // maldição etc. Ultimates mantêm o stinger próprio.
  const SKILL_SFX = [
    ['ultimate', s => s.tier === 'ultimate'],
    ['fire', s => s.ef.fire || s.ef.burn],
    ['ice', s => s.ef.ice || s.ef.slow],
    ['shock', s => s.ef.shock || s.ef.paralyze || s.ef.haste],
    ['gust', s => s.ef.gust || s.ef.push || s.ef.pull || s.ef.vortex || s.ef.move],
    ['spike', s => s.ef.spike],
    ['hex', s => s.ef.hex || s.ef.curse],
    ['venom', s => s.ef.venom || s.ef.poison || s.ef.bleed],
    ['mire', s => s.ef.mire],
    ['siphon', s => s.ef.siphon || s.ef.drain],
    ['summon', s => s.ef.summon || s.ef.totem || s.ef.wall || s.ef.trap],
    ['heal', s => s.ef.heal || s.ef.regen || s.ef.cleanse],
    ['shield', s => s.ef.shield || s.ef.guard],
    ['buff', s => s.cat === 'buff' || s.ef.power || s.ef.crit || s.ef.rage],
    ['cast', () => true]
  ];
  function skillSfx(s) {
    const src = s || {};
    const test = { tier: src.tier, cat: src.cat, ef: src.ef || {} };
    const found = SKILL_SFX.find(entry => entry[1](test));
    return found ? found[0] : 'cast';
  }
  T.skillSfx = skillSfx;

  // Pequena pausa (windup) antes da habilidade acontecer.
  function startWind(u, s, target) {
    const G = T.G;
    if (!G || (u.silenceT || 0) > G.T) return;
    const base = T.BAL.skillWindup;
    const t = base * (s.tier === 'ultimate' ? 1.35 : s.tier === 'media' ? 1.12 : 1);
    u.wind = {
      s,
      tgt: target && target.alive ? target : null,
      t,
      max: t
    };
    // Trava a intenção de olhar na direção do alvo enquanto a sprite do golpe
    // aparece, sem disputar com o facing derivado do movimento.
    u.aimFace = target && Math.abs(target.x - u.x) > 6
      ? (target.x < u.x ? -1 : 1) : 0;
    // Ataques sequenciais só entram em recarga quando o último golpe termina.
    if (!isMultiHit(s, u)) s.t = s.cd * (u.cdr || 1);
    // Sprite do golpe: troca o boneco durante a preparação e um pouco depois
    // do disparo, para o "fenômeno" durar o tempo de ver a habilidade.
    u.castSkill = s;
    if (s.castSprite) u.castImg = s.castSprite;
    else u.castImg = '';
    u.castT = G.T + t + 0.3;
    // "Pop" de escala: a sprite cresce um pouco enquanto a habilidade é
    // preparada e volta ao normal logo depois do disparo.
    u.popDur = t + 0.55;
    u.popT = G.T + u.popDur;
    // Impacto especial/ultimate: apenas feedback visual, sem zoom.
    if ((s.tier === 'ultimate' || s.tier === 'especial') && u.team === 0) {
      if (T.shake) T.shake(s.tier === 'ultimate' ? 2.2 : 1.2, 0.18);
    }
    if (s.tier === 'ultimate') T.fx(u.x, u.y - 20, '', '#fbbf24', 'spark', 8);
    // Depois de preparar o golpe, dá um passo na direção do alvo se ele estiver
    // longe: o movimento acontece com o ataque, não antes dele.
    const direct = s.cat === 'buff' || s.cat === 'debuff';
    if (!direct && target && T.dist(u, target) > (s.rng || 150) * (u.areaMult || 1) * 0.75) {
      u.approachT = G.T + 1.1;
    }
    T.callout(u, (T.TIER[s.tier] || T.TIER.normal).icon + ' ' + s.n, 'cast');
    T.logEvent('✨ ' + u.c.n + ' prepara ' + s.n, 'skill', u.team);
    unitSfx(skillSfx(s), u);
  }

  function nearestEnemyOf(u) {
    const G = T.G;
    if (!G) return null;
    const list = G.us.filter(e => e.alive && e.team !== u.team);
    if (!list.length) return null;
    return list.reduce((a, b) => (T.dist(u, a) < T.dist(u, b) ? a : b));
  }

  function fireWind(u) {
    const G = T.G;
    const w = u.wind;
    if (!G || !w) return;
    u.wind = null;
    if ((u.silenceT || 0) > G.T || (u.stunT || 0) > G.T || (u.sleepT || 0) > G.T || (u.paraT || 0) > G.T || (u.fearT || 0) > G.T) return;
    const s = w.s;
    statAdd(u, 'casts', 1);
    let target = w.tgt && w.tgt.alive ? w.tgt : nearestEnemyOf(u);
    const direct = s.cat === 'buff' || s.cat === 'debuff';
    const baseHits = Math.max(1, Math.round(s.hits || 1));
    const bonus = (s.cat === 'dano') ? extraHitBonus(u) : 0;
    if (s.cat === 'dano' && u.extraHitsNext) consumeExtraHitsNext(u);
    const totalHits = baseHits + bonus;
    u.animDir = target ? (target.x < u.x ? -1 : 1) : (u.face || 1);
    if (!direct && s.mode === 'proj') {
      u.animKind = 'recoil'; u.animDur = 0.22; u.animT = G.T + u.animDur;
    } else if (s.cat === 'dano') {
      u.animKind = 'lunge'; u.animDur = 0.2; u.animT = G.T + u.animDur;
    } else {
      u.animKind = 'cast'; u.animDur = 0.2; u.animT = G.T + u.animDur;
    }
    let seq = null;
    if (s.cat === 'dano' && totalHits > 1) {
      seq = {
        s,
        tgt: target,
        done: 0,
        total: totalHits,
        next: G.T + seqGap(s),
        waiting: false
      };
      u.hitSeq = seq;
    }
    if (!direct && s.mode === 'proj' && target) {
      if (seq) seq.waiting = true;
      T.shoot(u, target, s.mult, s.pspd, s.sprite, s, (s.rng || 150) * (u.areaMult || 1), seq);
    } else {
      T.apply(u, s, target);
    }
    if (seq && !seq.waiting) seqHit(u, seq, target);
  }

  function useSkill(u, enemies, allies, target) {
    const G = T.G;
    if (!G || u.wind || u.hitSeq || (u.silenceT || 0) > G.T || (u.stunT || 0) > G.T || (u.sleepT || 0) > G.T || (u.paraT || 0) > G.T || (u.fearT || 0) > G.T) return;
    const ai = !humanControlled(u) ? (T.AI_LEVELS[G.aiLevel] || T.AI_LEVELS.normal) : null;
    const skillPool = u.isBoss ? u.ss.slice(0, Math.max(1, u.bossSkillsUnlocked || 2)) : u.ss;
    const ready = skillPool.filter(s => s.t <= 0);
    if (!ready.length) return;
    let best = null;
    let bestScore = 0;
    ready.forEach(s => {
      const score = skillScore(u, s, target, G);
      if (score > bestScore) { best = s; bestScore = score; }
    });
    if (!best) return;
    // IA menos afiada pode escolher uma habilidade apenas razoável.
    if (ai && Math.random() > ai.smart) {
      const options = ready.filter(s => s !== best && skillScore(u, s, target, G) > 0);
      if (options.length) best = T.choose(options);
    }
    startWind(u, best, target);
  }

  function humanControlled(u) {
    const G = T.G;
    if (!G || !G.pvp) return u.team === 0;
    if (G.pvpCoop) return !!(T.pvp && T.pvp.isHumanSeat(u.id));
    return !!(T.pvp && T.pvp.isHumanSeat(u.team));
  }

  // ---------------------------------------------------------------------------
  // IA: alvos, ordens e movimento
  // ---------------------------------------------------------------------------

  function expireOrder(u) {
    if (!u.o || u.o.t > T.G.T) return;
    u.o = null;
  }

  function expireWish(u) {
    if (u.wish && u.wish.t <= T.G.T) u.wish = null;
  }

  function lowestAlly(allies) {
    return allies.reduce((a, b) => (a.hp / a.hpM < b.hp / b.hpM ? a : b), allies[0]);
  }

  // Escolhe o melhor alvo: vantagem de tipo/função, vida baixa, distância,
  // ameaça e personalidade. A dificuldade adiciona ruído à decisão.
  function pickTarget(u, enemies, allies) {
    const G = T.G;
    const pi = T.PI[u.c.p] || {};
    const ai = !humanControlled(u) ? (T.AI_LEVELS[G.aiLevel] || T.AI_LEVELS.normal) : null;
    const protectedAlly = pi.aggro === 'protect' && allies.length ? lowestAlly(allies) : null;
    const noise = ai ? ai.noise : 6;
    let best = enemies[0];
    let bestScore = -1e9;
    enemies.forEach(e => {
      const hpF = e.hp / e.hpM;
      let score = T.rel(u.c, e.c) * 26 - T.rel(e.c, u.c) * 20;
      score += (1 - hpF) * (pi.aggro === 'weak' ? 60 : 34);
      score += e.tag === 'suporte' ? 10 : 0;
      score += e.tag === 'dps' ? 4 : 0;
      score -= T.dist(u, e) * 0.10;
      if (e.o && e.o.tgt === u) score += 8;
      if (protectedAlly) score += Math.max(0, 90 - T.dist(e, protectedAlly)) * 0.10;
      if (u.ranged && e.ranged) score += 4;
      if (pi.smart && e.hp <= u.atk * 2) score += 14;
      if (pi.vengeful && u.lastHit === e) score += 30;
      if (ai && ai.smart > 0.7 && e.hp <= u.atk * 1.6) score += 10;
      score += (Math.random() - 0.5) * noise;
      if (score > bestScore) { bestScore = score; best = e; }
    });
    return best;
  }

  // A IA dos times adversários usa ordens táticas conforme a dificuldade.
  function aiCommand(u, enemies, allies, target) {
    const G = T.G;
    if (!G || humanControlled(u)) return;
    const ai = T.AI_LEVELS[G.aiLevel] || T.AI_LEVELS.normal;
    const pi = T.PI[u.c.p] || {};
    if (u.o || (u.paraT > G.T) || (u.stunT > G.T) || (u.sleepT > G.T) || (u.fearT > G.T) || G.T < (u.cmdT || 0) || G.T < (u.thinkT || 0)) return;
    u.thinkT = G.T + ai.reaction * (0.75 + Math.random() * 0.5);
    if (Math.random() > ai.orderChance) return;

    const hpF = u.hp / u.hpM;
    const near = enemies.filter(e => T.dist(u, e) < 70);
    const tgtAlive = !!(target && target.alive);
    let pick = null;

    if (hpF < (pi.flee || 0) && !(pi.rage && u.rageT > G.T)) {
      pick = { k: 'ret' };
    } else if (pi.keepAway && hpF < 0.35) {
      pick = { k: 'def' };
    } else if (tgtAlive && target.hp / target.hpM < 0.28 && T.dist(u, target) < (u.ranged ? 230 : 130)) {
      pick = { k: 'fin', tgt: target };
    } else if (u.tag === 'tank' && near.length >= 2 && hpF < 0.7) {
      pick = { k: 'def' };
    } else if (hpF < 0.4 && !pi.rage && u.tag !== 'dps') {
      pick = { k: 'def' };
    } else if (tgtAlive && T.rel(u.c, target.c) > 0 && T.dist(u, target) < (u.ranged ? 220 : 110)) {
      pick = { k: 'foc', tgt: target };
    }

    if (!pick) return;
    const duration = { def: 5, ret: 3.5, fin: 3, foc: 8 }[pick.k] || 4;
    u.o = { k: pick.k, tgt: pick.tgt || null, t: G.T + duration };
    u.cmdT = G.T + 6;
    T.callout(u, T.ORD[pick.k] || pick.k, 'cast');
    T.logEvent('🤖 ' + u.c.n + ': ' + (T.ORD[pick.k] || pick.k).split(' ').slice(1).join(' '), 'order', u.team);
  }

  function awayFrom(u, foe, strength) {
    const d = T.dist(u, foe);
    return { x: (u.x - foe.x) / d * strength, y: (u.y - foe.y) / d * strength };
  }

  // Caixa de bônus mais próxima que vale a pena buscar.
  function boxTarget(u) {
    const G = T.G;
    if (!G || !G.boxes || !G.boxes.length || u.isBoss || u._infBoss) return null;
    const pi = T.PI[u.c.p] || {};
    const reach = pi.greed ? 280 : 78;
    let best = null;
    let bestD = reach;
    G.boxes.forEach(b => {
      const d = T.dist(u, b);
      if (d < bestD) { bestD = d; best = b; }
    });
    return best;
  }

  // Movimento de combate estilo Digimon: o campeão vagueia em direções curtas
  // e aleatórias, em vez de perseguir o alvo em linha reta. De tempos em tempos
  // ele resolve se aproximar — bem mais frequentemente com ataque pronto —
  // e o faz de leve torto, como se estivesse se reposicionando para atacar.
  function wanderStep(u, G, target) {
    const d = target ? T.dist(u, target) : Infinity;
    const wish = u.wish && u.wish.t > G.T ? u.wish : null;
    if (!(u.wanderT > G.T)) {
      u.wanderT = G.T + 0.45 + Math.random() * 0.65;
      let wx;
      let wy;
      // O ponto tocado pelo jogador só existe no líder selecionado. Ele não
      // vira perseguição: apenas inclina o passeio aleatório naquela direção.
      if (wish && Math.random() < 0.7) {
        const wa = Math.atan2(wish.y - u.y, wish.x - u.x) + (Math.random() - 0.5) * 1.1;
        wx = Math.cos(wa);
        wy = Math.sin(wa);
      } else {
        const a = Math.random() * Math.PI * 2;
        wx = Math.cos(a);
        wy = Math.sin(a);
      }
      // Se o passeio apontar para fora, puxa um pouco em direção ao centro.
      const r = Math.hypot(u.x, u.y) || 1;
      if (r > G.R * 0.7) {
        wx = wx * 0.4 - u.x / r * 0.9;
        wy = wy * 0.4 - u.y / r * 0.9;
      }
      const l = Math.hypot(wx, wy) || 1;
      u.wx = wx / l;
      u.wy = wy / l;
      u.aimOff = (Math.random() - 0.5) * 0.8;

      let chance = 0.14;
      if (u.at <= 0) chance += 0.36;
      if (u.ss && (u.isBoss ? u.ss.slice(0, Math.max(1, u.bossSkillsUnlocked || 2)) : u.ss).some(s => s.t <= 0)) chance += 0.14;
      if (d < 180) chance += 0.22;
      u.approachT = target && Math.random() < chance
        ? G.T + 0.5 + Math.random() * 0.65
        : 0;
    }

    let out;
    if (u.approachT > G.T && target) {
      const dd = d || 1;
      const ax = (target.x - u.x) / dd;
      const ay = (target.y - u.y) / dd;
      const c = Math.cos(u.aimOff || 0);
      const s = Math.sin(u.aimOff || 0);
      out = {
        x: (ax * c - ay * s) * 0.85 + u.wx * 0.15,
        y: (ax * s + ay * c) * 0.85 + u.wy * 0.15
      };
    } else {
      out = { x: u.wx, y: u.wy };
    }
    return out;
  }

  // O clique no cenário é uma intenção suave: inclina a direção do passeio,
  // mas não obriga a unidade a chegar ao ponto. A força cai com a distância
  // e com o tempo restante, e some quando o ponto é alcançado.
  function wishSteer(u, G, dx, dy, mode, dt) {
    const wish = u.wish && u.wish.t > G.T ? u.wish : null;
    if (!wish) return { x: dx, y: dy };
    const wx = wish.x - u.x;
    const wy = wish.y - u.y;
    const dist = Math.hypot(wx, wy);
    const arrive = wish.arrive || 28;
    if (dist <= arrive) {
      u.wish = null;
      return { x: dx, y: dy };
    }
    if (mode === 'ret' || mode === 'def') return { x: dx, y: dy };
    const strength = Math.max(0, Math.min(1, wish.strength == null ? 0.34 : wish.strength));
    const near = Math.min(1, (dist - arrive) / ((G.R || T.R0) * 0.35));
    const left = Math.max(0, Math.min(1, (wish.t - G.T) / 1.2));
    const w = strength * near * left;
    if (w <= 0.001) return { x: dx, y: dy };
    let ox = dx * (1 - w) + wx / dist * w;
    let oy = dy * (1 - w) + wy / dist * w;
    const l = Math.hypot(ox, oy) || 1;
    ox /= l;
    oy /= l;
    return { x: ox, y: oy };
  }

  // Multiplicador de movimento. 💥 Impulso aumenta só o dano: velocidade é
  // exclusividade de ⚡ Vel. ataque (haste) e 👟 Movimento (move).
  T.speedFactor = (u, G, slow) => {
    const pi = T.PI[(u && u.c && u.c.p) || ''] || {};
    const now = (G && G.T) || 0;
    return (pi.move || 1) *
      (slow ? 1 - pow(u, 'slowPow', 0.35) : 1) *
      (u && u.hasteT > now ? 1 + pow(u, 'hastePow', 0.35) : 1) *
      (u && u.moveT > now ? 1 + pow(u, 'movePow', 0.40) : 1);
  };

  // Só a fase de fechamento causa dano de parede. Campeões tentam voltar para
  // a área segura; chefes e criaturas seguem a luta normalmente.
  T.wallAvoids = u => !(
    !u || u.isBoss || u._infBoss || u.bossSolo || u._miniBoss ||
    u.kind === 'criatura' || u.isCreature ||
    (u.c && (T.isBoss(u.c) || T.isCreature(u.c)))
  );

  T.avoidWallSteer = (u, G, dx, dy) => {
    if (!T.wallAvoids(u) || !G || G.arenaPhase !== 'shrink') return { x: dx, y: dy };
    const R = G.R || G.R0 || T.BAL.arenaMax;
    const r = Math.hypot(u.x, u.y);
    const safe = Math.max(16, R - 34);
    if (r <= safe || r < 1e-6) return { x: dx, y: dy };
    const depth = Math.min(1, (r - safe) / 34);
    const ix = -u.x / r;
    const iy = -u.y / r;
    const tx = -iy;
    const ty = ix;
    const sgn = u._wallSide || 1;
    // Mantém um pouco do rumo lateral para o campeão contornar a borda em vez
    // de ficar parado nela.
    const ax = ix * 0.78 + tx * sgn * 0.22;
    const ay = iy * 0.78 + ty * sgn * 0.22;
    const w = 0.58 + 0.42 * depth;
    const bx = dx * (1 - w) + ax * w;
    const by = dy * (1 - w) + ay * w;
    const l = Math.hypot(bx, by) || 1;
    u._wallSide = sgn;
    return { x: bx / l, y: by / l };
  };

  function ai(u, dt, enemies0, allies0) {
    const G = T.G;
    if (!G) return;
    expireOrder(u);
    expireWish(u);
    // Loucura: o alvo passa a ser o próprio aliado e o grupo inimigo vira "aliados".
    const mad = (u.madT || 0) > G.T;
    const enemies = mad ? allies0 : enemies0;
    const allies = mad ? enemies0 : allies0;
    if (!enemies.length) return;

    const pi = T.PI[u.c.p] || {};
    let mode = u.o ? u.o.k : '';
    if (!mode && pi.flee && u.hp < u.hpM * pi.flee) mode = 'ret';

    // Durante o windup ou um empurrão a unidade fica parada.
    if (u.wind || (u.pushT || 0) > G.T) return;

    const slow = u.slowT > G.T;
    const stunned = (u.paraT > G.T) || (u.stunT > G.T) || (u.sleepT > G.T);
    if (stunned) return;
    const feared = (u.fearT || 0) > G.T;
    const rooted = (u.rootT || 0) > G.T;

    const target0 = pickTarget(u, enemies, allies);
    aiCommand(u, enemies, allies, target0);
    mode = u.o ? u.o.k : '';

    const near = enemies.reduce((a, b) => (T.dist(u, a) < T.dist(u, b) ? a : b));
    const rng = u.ranged ? 95 : 26;
    let dx = 0;
    let dy = 0;
    let boost = 1;
    let target = target0;
    let canAttack = !feared;
    const box = (!mode || pi.greed) ? boxTarget(u) : null;

    if (feared) {
      const src = (u.fearSrc && u.fearSrc.alive) ? u.fearSrc : near;
      const away = awayFrom(u, src, 1);
      dx = away.x; dy = away.y; boost = 1.2;
    }

    if (mode === 'def') {
      const defHeal = u.hpM * 0.05 * dt * healMult(u);
      u.hp = Math.min(u.hpM, u.hp + defHeal);
      if (Math.floor(G.T) !== Math.floor(G.T - dt)) {
        T.fx(u.x, u.y - 16, '+' + Math.round(u.hpM * 0.05 * healMult(u)), '#86efac');
      }
    } else if (mode === 'ret') {
      let best = null;
      let bestDist = -1;
      const radius = Math.max(20, G.R - (T.wallAvoids(u) ? 46 : 15));
      for (let i = 0; i < 24; i++) {
        const a = i * 0.2618;
        const px = Math.cos(a) * radius;
        const py = Math.sin(a) * radius;
        const d = Math.min(...enemies.map(e => Math.hypot(e.x - px, e.y - py)));
        if (d > bestDist) { bestDist = d; best = { x: px, y: py }; }
      }
      if (best) {
        const d = Math.hypot(best.x - u.x, best.y - u.y) || 1;
        if (d > 6) { dx = (best.x - u.x) / d; dy = (best.y - u.y) / d; }
      }
      boost = 1.25;
      canAttack = false;
    } else if (box) {
      const d = T.dist(u, box) || 1;
      dx = (box.x - u.x) / d;
      dy = (box.y - u.y) / d;
      boost = pi.greed ? 1.3 : 1.1;
    } else {
      if (mode === 'fin') {
        target = u.o && u.o.tgt && u.o.tgt.alive
          ? u.o.tgt
          : enemies.reduce((a, b) => (a.hp < b.hp ? a : b));
        boost = 1.35;
      } else if (mode === 'atk') {
        target = u.o && u.o.tgt && u.o.tgt.alive ? u.o.tgt : near;
        boost = 1.12;
      } else if (mode === 'foc' && u.o && u.o.tgt && u.o.tgt.alive) {
        target = u.o.tgt;
      }

      const low = allies
        .filter(a => a.alive && a.hp < a.hpM * 0.6)
        .sort((a, b) => a.hp / a.hpM - b.hp / b.hpM)[0];

      if (!mode && u.tag === 'suporte' && low) {
        const d = T.dist(u, low);
        if (d > 80) { dx = (low.x - u.x) / d; dy = (low.y - u.y) / d; }
        else if (T.dist(u, near) < 80) {
          const away = awayFrom(u, near, 1);
          dx = away.x; dy = away.y; boost = 1.1;
        }
      } else if (pi.keepAway && u.ranged) {
        const d = T.dist(u, near);
        if (d < 125) {
          const away = awayFrom(u, near, 1);
          dx = away.x; dy = away.y; boost = 1.1;
        } else if (d > 195 && target) {
          const dt2 = T.dist(u, target) || 1;
          dx = (target.x - u.x) / dt2;
          dy = (target.y - u.y) / dt2;
        }
      } else if (pi.aggro === 'protect' && low && T.dist(u, low) > 90) {
        const d = T.dist(u, low);
        dx = (low.x - u.x) / d;
        dy = (low.y - u.y) / d;
      } else {
        // Sem ordem: vagueia e aproxima só em surtos curtos (atalho para
        // atacar), nunca em perseguição direta.
        const w = wanderStep(u, G, target);
        dx = w.x;
        dy = w.y;
      }
    }

    const steer = wishSteer(u, G, dx, dy, mode, dt);
    dx = steer.x;
    dy = steer.y;
    // Objetos atraem "carinhas" conforme atratividade (1-100). Mapa = baixa, campeões = configurável.
    if (!mode && G.objs && G.objs.length) {
      let ox = 0, oy = 0, ow = 0;
      for (const o of G.objs) {
        if (!o || o.hp <= 0) continue;
        const a = Math.max(0, Math.min(100, +(o.attract || 0)));
        if (a <= 0) continue;
        const ddx = o.x - u.x, ddy = o.y - u.y;
        const d = Math.hypot(ddx, ddy) || 1;
        const range = 180 + a * 1.6;
        if (d > range || d < 18) continue;
        const w = (a / 100) * (1 - d / range);
        ox += ddx / d * w;
        oy += ddy / d * w;
        ow += w;
      }
      if (ow > 0.001) {
        const pull = Math.min(0.55, ow * 0.35);
        const l0 = Math.hypot(dx, dy) || 1;
        dx = dx / l0 * (1 - pull) + ox / (Math.hypot(ox, oy) || 1) * pull;
        dy = dy / l0 * (1 - pull) + oy / (Math.hypot(ox, oy) || 1) * pull;
        const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
      }
    }
    if (u.hazardFleeT > G.T && G.haz && G.haz.length) {
      let hx = 0, hy = 0;
      G.haz.forEach(h => {
        const ddx = u.x - h.x, ddy = u.y - h.y;
        const d = Math.hypot(ddx, ddy) || 1;
        if (d < h.r + 40) {
          const w = (h.r + 40 - d) / (h.r + 40);
          hx += ddx / d * w;
          hy += ddy / d * w;
        }
      });
      const hl = Math.hypot(hx, hy);
      if (hl > 0.001) {
        dx = hx / hl;
        dy = hy / hl;
        boost = Math.max(boost, 1.15);
      } else {
        u.hazardFleeT = 0;
      }
    }
    // Campeões tentam sair da faixa que causa dano quando a arena fecha.
    // Chefes (solo/mini) e criaturas ignoram a parede de propósito.
    const wallSteer = T.avoidWallSteer(u, G, dx, dy);
    dx = wallSteer.x;
    dy = wallSteer.y;
    if (feared) {
      const src = (u.fearSrc && u.fearSrc.alive) ? u.fearSrc : near;
      const away = awayFrom(u, src, 1);
      dx = away.x; dy = away.y; boost = Math.max(boost, 1.2); canAttack = false;
    }
    if (rooted) { dx = 0; dy = 0; }
    if (u.isBoss && !u.bossMoved) { dx = 0; dy = 0; }
    const speed = (T.BAL.moveBase + T.BAL.moveSpd * u.spd) * boost *
      T.speedFactor(u, G, slow);
    const len = Math.hypot(dx, dy) || 1;
    if (dx || dy) {
      u.x += dx / len * speed * dt;
      u.y += dy / len * speed * dt;
    }

    const attackTarget = mode === 'def' ? near : target;
    if (attackTarget && Math.abs(attackTarget.x - u.x) > 6) {
      // Atiradores parados encaram o alvo ao atirar; quem está se movendo
      // continua olhando para onde vai (ver atualização na física).
      u.aimFace = attackTarget.x < u.x ? -1 : 1;
    } else if (attackTarget) {
      u.aimFace = 0;
    }
    if (canAttack && u.at <= 0 && attackTarget && T.dist(u, attackTarget) <= rng + 2 + Math.max(0, (u.unitR || 22) - 22) + Math.max(0, ((attackTarget && attackTarget.unitR) || 22) - 22)) {
      u.at = 1;
      u.animDir = attackTarget.x < u.x ? -1 : 1;
      // Ataque básico usa a sprite do golpe normal, se o campeão tiver uma.
      const normal = u.ss[0];
      if (normal && normal.castSprite) {
        u.castImg = normal.castSprite;
        u.castT = G.T + 0.24;
        u.aimFace = attackTarget.x < u.x ? -1 : 1;
      }
      if (u.ranged) {
        u.animKind = 'recoil'; u.animDur = 0.18; u.animT = G.T + u.animDur;
        T.shoot(u, attackTarget, 1, 260, '', null);
      } else {
        u.animKind = 'lunge'; u.animDur = 0.16; u.animT = G.T + u.animDur;
        T.hit(u, attackTarget, 1);
      }
    }

    useSkill(u, enemies, allies, target);
  }

  // ---------------------------------------------------------------------------
  // Status contínuos
  // ---------------------------------------------------------------------------

  const DOTS = [
    ['burnT', 'burnD', '#fb923c', 'chamas'],
    ['poisonT', 'poisonD', '#a3e635', 'veneno'],
    ['bleedT', 'bleedD', '#f87171', 'sangramento']
  ];

  const BOOST_EF = ['power', 'crit', 'haste', 'move', 'dodge', 'drain', 'rage', 'guard', 'regen', 'cleanse', 'reflect'];
  const BOOST_FIELD = {
    power: 'buffT', crit: 'critT', haste: 'hasteT', move: 'moveT', dodge: 'dodgeT',
    drain: 'stealT', rage: 'rageT', guard: 'drT', regen: 'regenT', reflect: 'reflectT'
  };

  function tickStatus(u, dt) {
    const G = T.G;
    if (!G || !u.alive) return;
    u.dotAcc = (u.dotAcc || 0) + dt;
    const tick = u.dotAcc >= T.BAL.dotTick;
    if (tick) u.dotAcc -= T.BAL.dotTick;

    DOTS.forEach(([timeKey, dpsKey, col, label]) => {
      if (u[timeKey] > G.T) {
        if (tick && u.alive) {
          let dmg = (u[dpsKey] || 0) * T.BAL.dotTick;
          if (u.curseT > G.T) dmg *= 1 + pow(u, 'cursePow', 0.25);
          T.fx(u.x, u.y - 18, Math.round(dmg), col);
          T.damage(u, dmg, 'não resistiu ao ' + label, { attacker: u.dotOwner });
        }
      } else if (u[timeKey]) {
        u[timeKey] = 0;
        u[dpsKey] = 0;
      }
    });

    if (u.regenT > G.T && tick && u.alive && u.hp < u.hpM) {
      const before = u.hp;
      u.hp = Math.min(u.hpM, u.hp + (u.regenD || 0) * T.BAL.dotTick * healMult(u));
      if (u.hp > before) {
        statAdd(u, 'heal', u.hp - before);
        T.fx(u.x, u.y - 18, '+' + Math.round(u.hp - before), '#86efac');
      }
    } else if (u.regenT <= G.T && u.regenT) {
      u.regenT = 0;
      u.regenD = 0;
    }
    if (u.regen && tick && u.alive && u.hp < u.hpM) {
      const before = u.hp;
      u.hp = Math.min(u.hpM, u.hp + u.hpM * u.regen * T.BAL.dotTick / 3 * healMult(u));
      if (u.hp > before) {
        statAdd(u, 'heal', u.hp - before);
        T.fx(u.x, u.y - 18, '+' + Math.round(u.hp - before), '#86efac');
      }
    }

    if (u.shieldT <= G.T) u.shield = 0;
    if (u.rageT <= G.T) u.rageT = 0;
    if (u.confusT && u.confusT <= G.T) u.confusT = 0;
    if (u.madT && u.madT <= G.T) u.madT = 0;
    if (u.stunT && u.stunT <= G.T) u.stunT = 0;
    if (u.silenceT && u.silenceT <= G.T) u.silenceT = 0;
    if (u.blindT && u.blindT <= G.T) { u.blindT = 0; u.blindPow = 0; }
    if (u.rootT && u.rootT <= G.T) u.rootT = 0;
    if (u.fearT && u.fearT <= G.T) { u.fearT = 0; u.fearSrc = null; }
    if (u.weakT && u.weakT <= G.T) { u.weakT = 0; u.weakPow = 0; }
    if (u.vulnT && u.vulnT <= G.T) { u.vulnT = 0; u.vulnPow = 0; }
    if (u.woundT && u.woundT <= G.T) { u.woundT = 0; u.woundPow = 0; }
    if (u.sleepT && u.sleepT <= G.T) u.sleepT = 0;
    if (u.armorBreakT && u.armorBreakT <= G.T) { u.armorBreakT = 0; u.armorBreakPow = 0; }
    if (u.atkSlowT && u.atkSlowT <= G.T) { u.atkSlowT = 0; u.atkSlowPow = 0; }
    if (u.reflectT && u.reflectT <= G.T) { u.reflectT = 0; u.reflectPow = 0; }
  }

  // ---------------------------------------------------------------------------
  // Caixas de bônus
  // ---------------------------------------------------------------------------

  function clampInside(x, y, G, pad) {
    const r = Math.hypot(x, y);
    const max = Math.max(12, (G.R || G.R0) - (pad || 20));
    if (r > max) {
      x = x / r * max;
      y = y / r * max;
    }
    return { x, y };
  }

  T.spawnBox = (x, y, kind) => {
    const G = T.G;
    if (!G || G.mode === 'classico' && G.phase === 'prep') return;
    if (!G.boxes) G.boxes = [];
    if (G.boxes.length >= T.BAL.boxMax + 3) return;
    const keys = Object.keys(T.BOXES);
    const k = kind && T.BOXES[kind] ? kind : T.choose(keys);
    const p = clampInside(
      x == null ? (Math.random() * 2 - 1) * G.R * 0.65 : x,
      y == null ? (Math.random() * 2 - 1) * G.R * 0.65 : y,
      G, 18
    );
    G.boxes.push({ x: p.x, y: p.y, kind: k, t: T.BAL.boxLife, max: T.BAL.boxLife, born: G.T });
    T.fx(p.x, p.y, '🎁', '#fbbf24');
  };

  function collectBox(u, b) {
    const G = T.G;
    if (!G) return;
    const box = T.BOXES[b.kind] || T.BOXES.heal;
    unitSfx('box', u, true);
    const pi = T.PI[u.c.p] || {};
    const bonus = pi.boxBonus || 1;
    if (b.kind === 'heal') {
      const amt = u.hpM * 0.22 * bonus * healMult(u);
      const before = u.hp;
      u.hp = Math.min(u.hpM, u.hp + amt);
      T.callout(u, '💚 +' + Math.round(u.hp - before), 'heal');
    } else if (b.kind === 'shield') {
      const amt = u.hpM * 0.25 * bonus;
      u.shield = Math.max(u.shield || 0, amt);
      u.shieldT = G.T + 8;
      T.callout(u, '🛡 escudo', 'buff');
    } else if (b.kind === 'fury') {
      u.rageT = G.T + 8 * bonus;
      T.callout(u, '😤 fúria', 'buff');
    } else if (b.kind === 'bless') {
      u.buffT = G.T + 8 * bonus;
      T.callout(u, '✨ bênção', 'buff');
    } else if (b.kind === 'luck') {
      u.crit = Math.min(90, u.crit + 8 * bonus);
      T.callout(u, '🍀 sorte +crítico', 'buff');
    }
    T.logEvent(box.icon + ' ' + u.c.n + ' pegou ' + box.n + ' (' + box.desc + ')', 'buff', u.team);
  }

  // ---------------------------------------------------------------------------
  // Perigos das arenas
  // ---------------------------------------------------------------------------

  let hazUid = 0;

  // Todas as zonas sobrepostas devem existir ao mesmo tempo: uma habilidade
  // com vários efeitos de cenário cria uma zona para cada um deles.
  function hazardsAt(G, x, y) {
    if (!G.haz) return [];
    return G.haz.filter(h => Math.hypot(x - h.x, y - h.y) < h.r);
  }

  function hazardAt(G, x, y) {
    return hazardsAt(G, x, y)[0] || null;
  }

  // Zonas criadas por habilidades respeitam o alvo escolhido na ficha:
  // enemy = time oponente ao criador, ally = time do criador, self = só quem criou.
  // Perigos da arena e maldições da Calamidade não têm `skillZone` e continuam
  // afetando todo mundo, como efeitos do cenário.
  function hazTargetOk(h, u) {
    if (!h || !h.skillZone || !u) return true;
    const alvo = h.zoneAlvo || 'enemy';
    const team = h.castTeam != null ? h.castTeam : h.team;
    if (alvo === 'self') {
      if (h.ownerId != null) return u.id === h.ownerId;
      return team == null || team < 0 ? true : u.team === team;
    }
    if (alvo === 'ally') return team == null || team < 0 ? true : u.team === team;
    if (alvo === 'enemy') return team == null || team < 0 ? true : u.team !== team;
    return true;
  }

  function hazardHit(u, h) {
    const G = T.G;
    if (!G || !u.alive) return;
    const pi = T.PI[u.c.p] || {};
    const type = h.type;
    if (type === 'burn') {
      u.burnT = Math.max(u.burnT, G.T + 2.2);
      u.burnD = Math.max(u.burnD, u.atk * 0.12);
      T.callout(u, '🔥 queimando', 'debuff');
    } else if (type === 'slow') {
      u.slowT = Math.max(u.slowT, G.T + 2.4 * (1 - (pi.controlResist || 0)));
      T.callout(u, '❄️ lento', 'debuff');
    } else if (type === 'shock') {
      if (Math.random() < 0.35) {
        u.paraT = Math.max(u.paraT, G.T + 0.8 * (1 - (pi.controlResist || 0)));
        T.callout(u, '⚡ choque', 'debuff');
      } else {
        T.damage(u, u.hpM * 0.02, 'foi eletrocutado');
      }
    } else if (type === 'gust') {
      const d = Math.hypot(u.x, u.y) || 1;
      u.kx += u.x / d * T.BAL.pushBase * 0.55;
      u.ky += u.y / d * T.BAL.pushBase * 0.55;
      u.pushT = Math.max(u.pushT || 0, G.T + 0.18);
      T.callout(u, '🌪️ rajada', 'push');
    } else if (type === 'spike') {
      T.damage(u, u.hpM * 0.025, 'foi perfurado pelos espinhos');
      T.callout(u, '🌵 espinhos', 'atk');
    } else if (type === 'curse') {
      u.curseT = Math.max(u.curseT, G.T + 2.6);
      u.cursePow = Math.max(u.cursePow || 0, 0.25);
      T.callout(u, '🌑 maldito', 'debuff');
    } else if (type === 'poison') {
      u.poisonT = Math.max(u.poisonT, G.T + 3);
      u.poisonD = Math.max(u.poisonD, u.atk * 0.1);
      T.callout(u, '☠️ envenenado', 'debuff');
    } else if (type === 'mire') {
      u.slowT = Math.max(u.slowT, G.T + 2.2 * (1 - (pi.controlResist || 0)));
      u.slowPow = Math.max(u.slowPow || 0, 0.45);
      u.pushT = Math.max(u.pushT || 0, G.T + 0.1);
      T.callout(u, '🕳️ atolado', 'debuff');
    } else if (type === 'siphon') {
      const dmg = T.damage(u, u.hpM * 0.02, 'foi drenado');
      const byId = h.ownerId != null && G.us
        ? G.us.find(z => z.id === h.ownerId && z.alive) : null;
      const owner = byId || (h.team != null && G.us
        ? G.us.find(z => z.team === h.team && z.alive) : null);
      if (owner && dmg > 0) {
        owner.hp = Math.min(owner.hpM, owner.hp + dmg * 0.6);
        T.fx(owner.x, owner.y - 14, '🩸 dreno', '#fb7185');
      }
      T.callout(u, '🩸 drenado', 'debuff');
    } else if (type === 'vortex') {
      const dx = h.x - u.x;
      const dy = h.y - u.y;
      const d = Math.hypot(dx, dy) || 1;
      const step = Math.min(1, (arguments[2] || 0.016) * 60);
      const pull = (T.BAL.pushBase * 0.35) * step;
      // Puxa para o centro, mas enfraquece perto para não grudar.
      const falloff = Math.min(1, d / Math.max(20, h.r * 0.35));
      u.kx += dx / d * pull * falloff;
      u.ky += dy / d * pull * falloff;
      u.pushT = Math.max(u.pushT || 0, G.T + 0.12);
      if ((u.hazSeen['vtx' + h.uid] || 0) <= G.T) {
        u.hazSeen['vtx' + h.uid] = G.T + 1.2;
        T.callout(u, '🌀 sugado', 'push');
      }
    }
    // Tenta sair do efeito de chão por alguns segundos para não morrer de bobeira.
    u.hazardFleeT = Math.max(u.hazardFleeT || 0, G.T + 2.2);
  }

  // Zonas criadas por habilidades usam exatamente o mesmo motor dos perigos
  // das arenas: afetam todo mundo que entrar, inclusive quem criou.
  T.spawnField = (u, s, key, x, y) => {
    const G = T.G;
    const type = T.FIELD_EF[key];
    if (!G || !type) return null;
    const cfg = T.efCfg(s, key);
    const p = clampInside(x, y, G, 0);
    const h = {
      uid: ++hazUid,
      ownerId: u ? u.id : -1,
      x: p.x,
      y: p.y,
      r: Math.max(T.SKILL_RANGE.radMin, Math.abs(Number.isFinite(+cfg.p) ? +cfg.p : 55)) * (u && u.areaMult || 1),
      type,
      born: G.T,
      life: Math.max(0.5, Math.abs(Number.isFinite(+cfg.d) ? +cfg.d : 6)),
      made: true,
      team: u ? u.team : -1,
      // Zonas de habilidade só afetam quem estiver definido no alvo da ficha.
      skillZone: true,
      zoneAlvo: s && Object.hasOwn(T.SALVO, s.alvo) ? s.alvo : T.inferAlvo(s || {}),
      castTeam: u ? u.team : -1
    };
    G.haz = G.haz || [];
    G.haz.push(h);
    const made = G.haz.filter(z => z.made);
    if (made.length > T.BAL.fieldMax) {
      const old = made[0];
      G.haz.splice(G.haz.indexOf(old), 1);
    }
    const icon = (renderHazIcon(type) || '');
    T.fx(p.x, p.y - 12, icon + ' zona', '#fbbf24');
    T.logEvent(icon + ' ' + (u ? u.c.n : 'Alguém') + ' criou ' + type +
      ' no cenário (raio ' + Math.round(h.r) + ', ' + h.life.toFixed(1) + 's)', 'warn', u ? u.team : -1);
    if (T.metaAdd && type === 'vortex') T.metaAdd('vortex', 1);
    return h;
  };

  function renderHazIcon(type) {
    return { burn: '🔥', slow: '❄️', shock: '⚡', gust: '🌪️', spike: '🌵',
      curse: '🌑', poison: '☠️', mire: '🕳️', siphon: '🩸', vortex: '🌀' }[type] || '🌍';
  }

  // Barreira/espelho neutro que surge quando a arena reabre. Tenta não prender
  // nem cobrir unidades, outros objetos ou zonas de perigo.
  function spawnArenaObj(type) {
    const G = T.G;
    if (!G) return null;
    const rr = 34 + Math.random() * 16;
    let px = 0, py = 0, ok = false;
    for (let tries = 0; tries < 40 && !ok; tries++) {
      const a = Math.random() * Math.PI * 2;
      const d = G.R0 * (0.22 + Math.random() * 0.48);
      px = Math.cos(a) * d;
      py = Math.sin(a) * d;
      ok = G.us.every(u => !u.alive || Math.hypot(u.x - px, u.y - py) > 62) &&
        (G.objs || []).every(o => Math.hypot(o.x - px, o.y - py) > o.r + rr + 26) &&
        (G.haz || []).every(h => Math.hypot(h.x - px, h.y - py) > h.r + rr + 8);
    }
    if (!ok) return null;
    const hp = type === 'wall' ? 280 : 220;
    const attract = 5 + Math.floor(Math.random() * 11); // mapa: baixa (5-15)
    const o = {
      uid: ++hazUid, ownerId: -1, team: -1, type, x: px, y: py, r: rr,
      hp, hpM: hp, born: G.T, life: 1e9, made: false, tickCd: 0,
      armed: false, sCat: 'outro', alvo: 'self', ownerAtk: 10,
      attract
    };
    G.objs = G.objs || [];
    G.objs.push(o);
    if (T.fx) T.fx(px, py - 14, type === 'wall' ? '🧱 barreira' : '🪞 espelho', '#fbbf24');
    return o;
  }

  T.spawnObject = (u, s, key, x, y) => {
    const G = T.G;
    const type = (T.OBJ_EF || {})[key];
    if (!G || !type) return null;
    const cfg = T.efCfg(s, key);
    const p = clampInside(x, y, G, 0);
    const r = Math.max(20, Math.abs(Number.isFinite(+cfg.p) ? +cfg.p : 50)) * (u && u.areaMult || 1);
    const life = Math.max(1, Math.abs(Number.isFinite(+cfg.d) ? +cfg.d : 6));
    const hpM = type === 'wall' ? 220 + r * 3
      : type === 'mirror' ? 160 + r * 2
        : type === 'totem' ? 180 + r * 2 : 40;
    const attract = Math.max(1, Math.min(100, Math.round(T.num(cfg.attract, (T.EFMETA[key] && T.EFMETA[key].attract) || 50))));
    const o = {
      uid: ++hazUid, ownerId: u ? u.id : -1, team: u ? u.team : -1,
      type, x: p.x, y: p.y, r, hp: hpM, hpM, born: G.T, life, made: true,
      tickCd: 0, armed: type === 'trap',
      sCat: s ? s.cat : 'outro', alvo: s ? (s.alvo || T.inferAlvo(s)) : 'self',
      ownerAtk: u ? (u.atk || 10) : 10,
      attract
    };
    G.objs = G.objs || [];
    G.objs.push(o);
    const made = G.objs.filter(z => z.made);
    if (made.length > (T.BAL.objectMax || 10)) {
      const old = made[0];
      G.objs.splice(G.objs.indexOf(old), 1);
    }
    const icon = type === 'wall' ? '🧱' : type === 'trap' ? '💣'
      : type === 'mirror' ? '🪞' : '🗿';
    T.fx(p.x, p.y - 12, icon + ' criado', '#fbbf24');
    const label = type === 'wall' ? 'barreira' : type === 'trap' ? 'armadilha'
      : type === 'mirror' ? 'espelho' : 'totem';
    T.logEvent(icon + ' ' + (u ? u.c.n : 'Alguém') + ' criou ' + label, 'warn', u ? u.team : -1);
    if (T.metaAdd) T.metaAdd('objects', 1);
    return o;
  };

  // Só criaturas podem ser geradas. Nunca se copia um campeão do elenco, nem
  // dos inimigos: a lista é fechada nos monstros da sobrevivência.
  T.summonCreatures = (u, s, x, y) => {
    const G = T.G;
    if (!G || !u) return [];
    const cfg = T.efCfg(s, 'summon');
    const count = Math.max(1, Math.min(5, Math.round(Math.abs(Number.isFinite(+cfg.p) ? +cfg.p : 1))));
    const keys = Object.keys(T.SURV_MOBS);
    const out = [];
    for (let i = 0; i < count; i++) {
      const living = G.us.filter(x2 => x2.alive && x2.team === u.team && x2.kind === 'criatura').length;
      if (living >= T.BAL.summonMax) break;
      const key = keys[Math.floor(Math.random() * keys.length)];
      const c = survivorChamp(key);
      if (!c || !T.isCreature(c)) continue;
      const unit = T.mk(c, u.team, G.aiLevel);
      const a = Math.random() * Math.PI * 2;
      const d = 12 + Math.random() * 26;
      const p = clampInside(x + Math.cos(a) * d, y + Math.sin(a) * d, G, 18);
      unit.x = p.x;
      unit.y = p.y;
      unit.id = G.us.length;
      if (unit.team === 0 && G.rogue) applyAllRogueMods(unit);
      G.us.push(unit);
      out.push(unit);
      T.fx(p.x, p.y - 18, '🐣 ' + c.n, '#86efac');
    }
    if (out.length) {
      T.callout(u, '🐣 +' + out.length + ' criatura(s)', 'buff');
      T.logEvent('🐣 ' + u.c.n + ' gerou ' + out.length + ' criatura(s) — apenas criaturas.', 'buff', u.team);
      if (T.buildHud) T.buildHud();
    }
    return out;
  };

  // ---------------------------------------------------------------------------
  // Sobrevivência: novos inimigos
  // ---------------------------------------------------------------------------

  function edgeSpot(team) {
    const G = T.G;
    const foes = G.us.filter(u => u.alive && u.team !== team);
    let best = { x: 0, y: 0 };
    let bestD = -1;
    for (let i = 0; i < 16; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = G.R0 * (0.5 + Math.random() * 0.3);
      const p = { x: Math.cos(a) * r, y: Math.sin(a) * r };
      const d = foes.length ? Math.min(...foes.map(f => Math.hypot(f.x - p.x, f.y - p.y))) : 999;
      if (d > bestD) { bestD = d; best = p; }
    }
    return best;
  }

  // Intervalo dos reforços: começa em 3s e encurta até 0,7s conforme o tempo.
  T.survivalInterval = t =>
    Math.max(T.SURVIVAL.spawnMin,
      T.SURVIVAL.spawnStart * Math.exp(-Math.max(0, t) / T.SURVIVAL.spawnRamp));

  // Chance de um spawn comum virar campeão forte. Só começa depois do primeiro
  // campeão garantido e cresce com o tempo até o teto.
  T.survivalChampChance = t => t < T.SURVIVAL.champFirst ? 0
    : Math.min(T.SURVIVAL.champChanceMax,
      0.03 + (t - T.SURVIVAL.champFirst) / 220);

  function survivorChamp(kind) {
    const key = Object.hasOwn(T.SURV_MOBS, kind) ? kind : 'zumbi';
    const base = T.clone(T.SURV_MOBS[key]);
    base.lvl = 1;
    base.xp = 0;
    base.kind = 'criatura';
    base.up = Object.assign({}, base.up);
    base.sks = T.defaultSkills(base);
    return T.san(T.norm(base)) || base;
  }

  function championChamp(roster) {
    const list = roster && roster.length ? roster : T.RO;
    const c = T.clone(T.choose(list));
    c.kind = 'campeao'; // miniboss: campeão forte, nunca uma criatura
    c.up = T.rollUp(c);
    c.lvl = T.lvlOf(c);
    c.xp = 0;
    return T.san(T.norm(c)) || c;
  }

  function spawnSurvivor(forceChamp) {
    const G = T.G;
    if (!G || G.mode !== 'sobrevivencia') return null;
    const foes = G.us.filter(u => u.alive && u.team !== 0).length;
    if (foes >= T.SURVIVAL.maxFoes) return null;

    const guaranteed = G.T >= (G.nextChampAt || T.SURVIVAL.champFirst);
    const strong = !!forceChamp || guaranteed ||
      Math.random() < T.survivalChampChance(G.T);
    const roster = T.RO;

    let c;
    let scale;
    let label;
    if (strong) {
      c = championChamp(roster);
      scale = 1 + Math.min(1.1, G.T / 100);
      label = 'campeão';
      G.nextChampAt = G.T + T.SURVIVAL.champEvery;
    } else {
      const roll = Math.random();
      const kind = roll < 0.44 ? 'zumbi' : roll < 0.76 ? 'demonio' : 'criatura';
      c = survivorChamp(kind);
      // Criatura continua no máximo na metade da força de um campeão comum.
      scale = 1;
      label = kind === 'demonio' ? 'demônio' : kind === 'criatura' ? 'criatura' : 'zumbi';
    }
    if (!c) return null;

    const u = T.mk(c, 1, T.G && T.G.aiLevel);
    u.hpM *= scale;
    u.hp = u.hpM;
    u.atk *= scale;
    const p = edgeSpot(1);
    u.x = p.x;
    u.y = p.y;
    u.id = G.us.length;
    G.us.push(u);
    G.spawned = (G.spawned || 0) + 1;
    G.wave = 1 + Math.floor(G.T / 20);
    T.fx(u.x, u.y - 24, strong ? 'campeão!' : 'novo inimigo', strong ? '#fbbf24' : '#fca5a5');
    T.callout(u, strong ? '💀 campeão' : '☠️ novo inimigo', 'enemy');
    T.logEvent(strong ? '💀 Campeão inimigo: ' + c.n : '🧟 ' + label + ': ' + c.n,
      strong ? 'warn' : 'info', 1);
    if (T.buildHud) T.buildHud();
    return u;
  }

  function infiniteInterval(t) {
    const cfg = T.INFINITE || {};
    return Math.max(cfg.spawnMin || 1.1, (cfg.spawnStart || 4.2) * Math.exp(-Math.max(0, t) / (cfg.spawnRamp || 180)));
  }

  function infiniteScale(t) {
    const cfg = T.INFINITE || {};
    return 1 + Math.min(cfg.scaleMax || 2.2, Math.max(0, t) / 60 * (cfg.scalePerMin || 0.035) * 60);
  }

  function applyRogueUpgradeToUnit(u, id) {
    if (!u) return;
    if (id === 'atk') u.atk *= 1.06;
    else if (id === 'hp') { const before = u.hpM; u.hpM *= 1.08; u.hp = Math.min(u.hpM, u.hp + (u.hpM - before) + before * 0.08); }
    else if (id === 'spd') u.spd = (u.spd || 0) * 1.05;
    else if (id === 'crit') u.crit = (u.crit || 0) + 3;
    else if (id === 'dod') u.dod = (u.dod || 0) + 3;
    else if (id === 'cdr') u.cdr = Math.max(0.35, (u.cdr || 1) * 0.96);
    else if (id === 'vamp') u.vamp = (u.vamp || 0) + 0.02;
    else if (id === 'shield') u.shieldKill = (u.shieldKill || 0) + 10;
    else if (id === 'energy') { /* tracked in R.mods */ }
    else if (id === 'regen') u.regen = (u.regen || 0) + 0.005;
    else if (id === 'area') u.areaMult = (u.areaMult || 1) * 1.08;
    else if (id === 'thorns') u.thorns = (u.thorns || 0) + 0.05;
    else if (id === 'pierce') u.projPierce = (u.projPierce || 0) + 1;
    else if (id === 'bounce') u.projBounce = (u.projBounce || 0) + 1;
    else if (id === 'chain') { u.projChain = (u.projChain || 0) + 1; u.projChainRadius = (u.projChainRadius || 0) + 30; }
    else if (id === 'homing') { u.projHoming = (u.projHoming || 0) + 0.15; u.projHomingRange = (u.projHomingRange || 0) + 60; }
    else if (id === 'velocity') u.projSpeed = (u.projSpeed || 0) + 0.12;
    else if (id === 'execute') { u.execBonus = (u.execBonus || 0) + 0.08; u.execCrit = (u.execCrit || 0) + 2; }
    else if (id === 'fury') u.huntBonus = (u.huntBonus || 0) + 0.10;
    else if (id === 'siphon') { u.vamp = (u.vamp || 0) + 0.015; u.regen = (u.regen || 0) + 0.003; }
    else if (id === 'ward') { u.shieldKill = (u.shieldKill || 0) + 6; u.dod = (u.dod || 0) + 2; }
    else if (id === 'grimoire') { u.cdr = Math.max(0.35, (u.cdr || 1) * 0.94); u.areaMult = (u.areaMult || 1) * 1.06; }
    else if (id === 'vitality') {
      const before = u.hpM;
      u.hpM *= 1.10;
      u.hp = Math.min(u.hpM, u.hp + (u.hpM - before) + before * 0.06);
      u.dod = (u.dod || 0) + 2;
    }
    else if (id === 'focus') { u.crit = (u.crit || 0) + 4; u.atk *= 1.04; }
  }
  function applyAllRogueMods(u) {
    const G = T.G, R = G && G.rogue;
    if (!u || !R || !R.upgrades) return;
    Object.keys(R.upgrades).forEach(id => {
      for (let i = 0; i < (R.upgrades[id] || 0); i++) applyRogueUpgradeToUnit(u, id);
    });
  }

  function grantInfiniteEnergy(amount, fromBoss) {
    const G = T.G, R = G && G.rogue;
    if (!G || !R) return;
    const cfg = T.INFINITE || {};
    const mult = 1 + (R.mods.energy || 0);
    const gain = Math.max(0, Math.round(amount * mult));
    R.energy = (R.energy || 0) + gain;
    R.xp = (R.xp || 0) + gain;
    T.fx(G.us.find(u => u.alive && u.team === 0)?.x || 0, (G.us.find(u => u.alive && u.team === 0)?.y || 0) - 28, '+' + gain + '⚡', fromBoss ? '#fde047' : '#a78bfa');
    while (R.xp >= R.xpNeed) {
      R.xp -= R.xpNeed;
      R.level = (R.level || 1) + 1;
      R.picks = (R.picks || 0) + 1;
      R.xpNeed = (cfg.xpBase || 45) + (R.level - 1) * (cfg.xpGrowth || 28);
      T.logEvent('⬆️ Nível roguelike ' + R.level + '! Escolha uma melhoria.', 'win', 0);
      if (T.audio) T.audio.sfx('level');
    }
    if (R.picks > 0 && !R.pick) openRoguePick();
  }

  function openRoguePick() {
    const G = T.G, R = G && G.rogue;
    if (!G || !R || R.pick) return;
    const pool = (T.INFINITE_UPGRADES || []).filter(u => (R.upgrades[u.id] || 0) < (u.max || 1));
    if (!pool.length) { R.picks = 0; return; }
    const choices = [];
    const src = pool.slice();
    while (choices.length < 3 && src.length) {
      const i = T.rnd(src.length);
      choices.push(src.splice(i, 1)[0]);
    }
    R.pick = choices.map(u => u.id);
    G.phase = 'rogue';
    if (T.showRoguePick) T.showRoguePick();
  }

  T.showRoguePick = () => {
    const G = T.G, R = G && G.rogue;
    const wrap = T.$('#roguepick');
    const list = T.$('#roguechoices');
    const sub = T.$('#roguepicksub');
    if (!wrap || !list || !R || !R.pick) return;
    if (sub) sub.textContent = 'Nível ' + (R.level || 1) + ' · Energia ' + (R.energy || 0) + ' · Escolhas pendentes: ' + (R.picks || 1) + ' · Teclas: 1, 2, 3';
    list.innerHTML = R.pick.map((id, idx) => {
      const u = (T.INFINITE_UPGRADES || []).find(x => x.id === id);
      if (!u) return '';
      const lv = R.upgrades[id] || 0;
      const key = idx + 1;
      return '<button class="rogue-choice" data-rid="' + T.esc(u.id) + '">' +
        '<span class="rkey" aria-hidden="true">' + key + '</span>' +
        '<span class="ricon">' + u.icon + '</span>' +
        '<span class="rname">' + T.esc(u.n) + '</span>' +
        '<span class="rdesc">' + T.esc(u.desc) + '</span>' +
        '<span class="rlvl">' + (lv > 0 ? 'Nv. ' + lv + ' → ' + (lv + 1) : 'Novo') + '</span>' +
        '</button>';
    }).join('');
    wrap.classList.remove('off');
  };
  T.hideRoguePick = () => { const w = T.$('#roguepick'); if (w) w.classList.add('off'); };
  const rogueChoices = T.$('#roguechoices');
  if (rogueChoices) rogueChoices.addEventListener('click', e => {
    const btn = e.target.closest('[data-rid]');
    if (btn) T.chooseRogueUpgrade(btn.getAttribute('data-rid'));
  });

  T.chooseRogueUpgrade = id => {
    const G = T.G, R = G && G.rogue;
    if (!G || !R || !R.pick || R.pick.indexOf(id) < 0) return;
    const up = (T.INFINITE_UPGRADES || []).find(u => u.id === id);
    if (!up) return;
    R.upgrades[id] = (R.upgrades[id] || 0) + 1;
    if (up.apply) up.apply(R.mods);
    R.picks = Math.max(0, (R.picks || 1) - 1);
    R.pick = null;
    G.us.filter(u => u.alive && u.team === 0).forEach(u => applyRogueUpgradeToUnit(u, id));
    T.logEvent('✨ Melhoria: ' + up.icon + ' ' + up.n, 'buff', 0);
    T.toast(up.icon + ' ' + up.n, 'ok', 1800);
    if (T.hideRoguePick) T.hideRoguePick();
    if (R.picks > 0) openRoguePick();
    else { G.phase = 'fight'; G.last = performance.now(); }
    if (T.updateHud) T.updateHud();
  };

  function spawnInfinite(forceBoss) {
    const G = T.G, R = G && G.rogue;
    if (!G || G.mode !== 'infinito' || !R) return null;
    const cfg = T.INFINITE || {};
    const foes = G.us.filter(u => u.alive && u.team !== 0).length;
    if (foes >= (cfg.maxFoes || 12)) return null;

    const bossTime = !R.bossAlive && G.T >= (R.nextBossAt || cfg.bossEvery || 75);
    const boss = !!forceBoss || bossTime;
    let c, label, isChampionBoss = false;
    if (boss) {
      R.bossAlive = true;
      R.nextBossAt = G.T + (cfg.bossEvery || 75);
      const roster = (T.RO || []).filter(x => !T.isCreature(x) && !T.isBoss(x));
      const pool = R.bossPool && R.bossPool.length ? R.bossPool : roster;
      c = T.clone(T.choose(pool.length ? pool : roster));
      c.kind = 'campeao';
      c.up = T.rollUp(c);
      c.lvl = T.lvlOf(c);
      c.xp = 0;
      c = T.san(T.norm(c)) || c;
      label = 'mini chefe';
      isChampionBoss = true;
    } else {
      const roll = Math.random();
      const kind = roll < 0.5 ? 'zumbi' : roll < 0.8 ? 'criatura' : 'demonio';
      c = survivorChamp(kind);
      // ocasionalmente puxa campeão comum do pool derrotado
      if (R.bossPool && R.bossPool.length && Math.random() < Math.min(0.35, 0.05 + G.T / 600)) {
        const bc = T.clone(T.choose(R.bossPool));
        bc.kind = 'campeao'; bc.up = T.rollUp(bc); bc.lvl = T.lvlOf(bc); bc.xp = 0;
        c = T.san(T.norm(bc)) || c;
        label = 'campeão';
      } else {
        label = kind;
      }
    }
    if (!c) return null;
    const u = T.mk(c, 1, G.aiLevel);
    const sc = infiniteScale(G.T);
    const baseHp = boss ? (cfg.bossHp || 2.8) : (cfg.baseHp || 0.45);
    const baseAtk = boss ? (cfg.bossAtk || 1.6) : (cfg.baseAtk || 0.45);
    u.hpM *= baseHp * sc;
    u.hp = u.hpM;
    u.atk *= baseAtk * sc;
    u._infBoss = boss;
    u._infChamp = isChampionBoss || c.kind === 'campeao';
    u._infName = c.n;
    const p = edgeSpot(1);
    u.x = p.x; u.y = p.y; u.id = G.us.length;
    G.us.push(u);
    G.spawned = (G.spawned || 0) + 1;
    T.fx(u.x, u.y - 24, boss ? 'CHEFE!' : 'novo inimigo', boss ? '#fbbf24' : '#c4b5fd');
    T.callout(u, boss ? '👑 chefe' : '⚡ inimigo', boss ? 'warn' : 'info');
    T.logEvent((boss ? '👑 Mini chefe: ' : '⚡ Inimigo: ') + c.n, boss ? 'warn' : 'info', 1);
    if (T.buildHud) T.buildHud();
    return u;
  }

  function tickBoss(u, G, dt) {
    if (!u || !u.alive || !u.isBoss) return;
    const BC = T.BOSS || {};
    if (!u.bossMoved) {
      const lost = 1 - (u.hp / Math.max(1, u.hpM));
      if (G.T >= (u.bossMoveDelay || BC.moveDelay || 20) || lost >= (BC.moveHpPct || 0.20)) {
        u.bossMoved = true;
        T.callout(u, '👑 O chefe avançou!', 'warn');
        T.fx(u.x, u.y - 30, '👑', '#fbbf24');
        T.fx(u.x, u.y, '', '#fbbf24', 'ring');
        T.logEvent('👑 ' + u.c.n + ' começou a se mover!', 'warn', u.team);
      }
    }
    const lost = 1 - (u.hp / Math.max(1, u.hpM));
    const startSkills = BC.startSkills || 2;
    const maxSkills = Math.min((u.ss || []).length, BC.maxSkills || 8);
    const maxUnlocks = Math.max(0, maxSkills - startSkills);
    const stepPct = maxUnlocks > 0 ? 0.8 / maxUnlocks : (BC.powerStepPct || 0.20);
    const steps = Math.max(0, Math.min(maxUnlocks, Math.floor(lost / stepPct)));
    while ((u.bossPowerSteps || 0) < steps) {
      u.bossPowerSteps = (u.bossPowerSteps || 0) + 1;
      u.atk *= 1 + (BC.powerAtk || 0.06);
      u.spd = (u.spd || 1) * (1 + (BC.powerSpd || 0.04));
      T.fx(u.x, u.y, '', '#f87171', 'ring');
      if ((u.bossSkillsUnlocked || startSkills) < maxSkills) {
        u.bossSkillsUnlocked = (u.bossSkillsUnlocked || startSkills) + 1;
        const sk = u.ss[u.bossSkillsUnlocked - 1];
        T.callout(u, '✨ nova habilidade: ' + (sk ? sk.n : 'habilidade'), 'buff');
        T.logEvent('👑 ' + u.c.n + ' desbloqueou: ' + (sk ? sk.n : 'habilidade'), 'warn', u.team);
      } else {
        T.callout(u, '💢 chefe mais forte!', 'buff');
        T.logEvent('👑 ' + u.c.n + ' ficou mais forte!', 'warn', u.team);
      }
      T.fx(u.x, u.y - 28, '💢 chefe mais forte!', '#f87171');
    }
  }

  function spawnCalamityCurse() {
    const G = T.G;
    const R = G && G.rogue;
    if (!G || !R) return;
    if (!R.pending) R.pending = [];
    R.curseLevel = (R.curseLevel || 0) + 1;
    const lvl = R.curseLevel;
    const roll = Math.random();
    const r = G.R * 0.82;
    const pickPos = (pad) => clampInside((Math.random() * 2 - 1) * r, (Math.random() * 2 - 1) * r, G, pad || 24);

    if (roll < 0.28) {
      // Meteoro: aviso, depois impacto + fogo.
      const count = 1 + Math.min(3, Math.floor(lvl / 3));
      for (let i = 0; i < count; i++) {
        const p = pickPos(30);
        const fall = 1.25 + Math.random() * 0.45;
        R.pending.push({ type: 'meteor', x: p.x, y: p.y, t: fall, t0: fall, r: 34 + Math.random() * 12, dmg: 18 + lvl * 4 });
        T.fx(p.x, p.y - 20, '☄️ meteoro!', '#fb923c');
      }
      T.banner('☄️ Meteoros caindo!', 'warn');
    } else if (roll < 0.48) {
      // Cometa: mais rápido, empurra e deixa fogo.
      const p = pickPos(28);
      const fall = 0.8 + Math.random() * 0.3;
      R.pending.push({ type: 'comet', x: p.x, y: p.y, t: fall, t0: fall, r: 28 + Math.random() * 8, dmg: 14 + lvl * 3 });
      T.fx(p.x, p.y - 20, '☄️ cometa!', '#f97316');
      T.banner('☄️ Cometa vindo!', 'warn');
    } else if (roll < 0.72) {
      // Fogo no chão.
      const count = 1 + Math.min(2, Math.floor(lvl / 4));
      for (let i = 0; i < count; i++) {
        const p = pickPos(26);
        G.haz.push({ uid: ++hazUid, x: p.x, y: p.y, r: 30 + Math.random() * 16, type: 'burn', born: G.T, life: 8 + Math.random() * 4, made: true });
        T.fx(p.x, p.y - 10, '🔥 fogo!', '#f97316');
      }
      T.banner('🔥 O chão está pegando fogo!', 'warn');
    } else {
      // Veneno no chão.
      const count = 1 + Math.min(2, Math.floor(lvl / 4));
      for (let i = 0; i < count; i++) {
        const p = pickPos(26);
        G.haz.push({ uid: ++hazUid, x: p.x, y: p.y, r: 32 + Math.random() * 18, type: 'poison', born: G.T, life: 9 + Math.random() * 4, made: true });
        T.fx(p.x, p.y - 10, '☠️ veneno!', '#a3e635');
      }
      T.banner('☠️ Veneno se espalhou!', 'warn');
    }
  }

  function processCalamityCurses(dt) {
    const G = T.G;
    const R = G && G.rogue;
    if (!G || !R || G.over) return;
    if (!R.pending) R.pending = [];
    if (G.T >= (R.nextCurseAt || 90)) {
      spawnCalamityCurse();
      const lvl = R.curseLevel || 1;
      R.nextCurseAt = G.T + Math.max(4.5, 11 - lvl * 0.45);
    }
    // Calamidade: objetos surgem aleatoriamente com o tempo.
    if (G.T >= (R.nextObjAt || 35)) {
      const type = Math.random() < 0.5 ? 'wall' : 'mirror';
      spawnArenaObj(type);
      if (Math.random() < 0.25) spawnArenaObj(Math.random() < 0.5 ? 'wall' : 'mirror');
      R.nextObjAt = G.T + 18 + Math.random() * 18;
    }
    if (!R.pending || !R.pending.length) return;
    const alive = G.us.filter(u => u.alive);
    for (let i = R.pending.length - 1; i >= 0; i--) {
      const e = R.pending[i];
      e.t -= dt;
      if (e.t > 0) {
        // telegraph discreto
        if (e.t < 0.35 && !e.warned) { e.warned = true; T.fx(e.x, e.y - 16, '⚠️', '#fbbf24'); }
        continue;
      }
      R.pending.splice(i, 1);
      const radius = e.r || 32;
      alive.forEach(u => {
        if (!u.alive) return;
        const d = Math.hypot(u.x - e.x, u.y - e.y);
        if (d > radius) return;
        const mult = 1 - (d / radius) * 0.35;
        T.damage(u, (e.dmg || 20) * mult, e.type === 'comet' ? 'foi atingido por um cometa' : 'foi atingido por um meteoro');
        const dx = u.x - e.x, dy = u.y - e.y;
        const dd = Math.hypot(dx, dy) || 1;
        u.kx += dx / dd * T.BAL.pushBase * 0.6;
        u.ky += dy / dd * T.BAL.pushBase * 0.6;
        u.pushT = Math.max(u.pushT || 0, G.T + 0.18);
      });
      G.haz.push({ uid: ++hazUid, x: e.x, y: e.y, r: Math.max(24, radius - 4), type: 'burn', born: G.T, life: e.type === 'comet' ? 5 : 7, made: true });
      T.fx(e.x, e.y - 12, e.type === 'comet' ? '💥 cometa' : '💥 impacto', '#fb923c');
    }
  }

  function processSpawns() {
    const G = T.G;
    if (!G) return;
    if (G.spawnQ && G.spawnQ.length) {
      for (let i = G.spawnQ.length - 1; i >= 0; i--) {
        if (G.T >= G.spawnQ[i]) {
          G.spawnQ.splice(i, 1);
          if (G.mode === 'sobrevivencia') spawnSurvivor();
          else if ((G.mode === 'infinito' || G.histMode === 'infinito')) spawnInfinite();
        }
      }
    }
    if (G.mode === 'sobrevivencia') {
      if (G.T >= (G.nextSpawnAt || 0)) {
        spawnSurvivor();
        const jitter = 1 + (Math.random() * 2 - 1) * T.SURVIVAL.jitter;
        G.nextSpawnAt = G.T + Math.max(0.4, T.survivalInterval(G.T) * jitter);
      }
      G.wave = 1 + Math.floor(G.T / 20);
      return;
    }
    if ((G.mode === 'infinito' || G.histMode === 'infinito')) {
      if (G.T >= (G.nextSpawnAt || 0)) {
        spawnInfinite();
        const cfg = T.INFINITE || {};
        const jitter = 1 + (Math.random() * 2 - 1) * (cfg.jitter || 0.3);
        G.nextSpawnAt = G.T + Math.max(0.5, infiniteInterval(G.T) * jitter);
      }
      G.wave = (G.rogue && G.rogue.level) || 1;
    }
  }

  // ---------------------------------------------------------------------------
  // Passo da simulação
  // ---------------------------------------------------------------------------

  function tickFx(dt) {
    const G = T.G;
    if (!G) return;
    (G.fx || []).forEach(f => { f.l -= dt; });
    G.fx = (G.fx || []).filter(f => f.l > 0);
    if (G.banner) {
      G.banner.t -= dt;
      if (G.banner.t <= 0) G.banner = null;
    }
  }
  T.stepFx = tickFx;

  T.step = dt => {
    const G = T.G;
    if (!G || T.paused || G.over || G.phase !== 'fight') return;
    G.T += dt;
    if (G.history && G.mode === 'sobrevivencia' && G.histAcc) G.histAcc.seconds += dt;

    // Fechamento da arena (modos com colapso). Sobrevivência e Roguelike
    // Sobrevivência e Calamidade não encolhem: o desafio vem do tempo e dos inimigos, não do espaço.
    if (G.mode === 'sobrevivencia' || G.rogue) {
      G.R = G.R0;
    } else {
      const minR = T.BAL.minRadius;
      const phase = G.arenaPhase || 'wait';
      if (phase === 'wait') {
        G.R = G.R0;
        if (G.T >= G.shrinkStart) {
          G.arenaPhase = 'shrink';
          G.arenaCycle = (G.arenaCycle || 0) + 1;
          G.arenaWallDps = (T.BAL.collapseDps || 10) * G.arenaCycle;
          T.logEvent('⚠️ A arena começou a fechar!', 'warn');
          T.banner('⚠️ A arena está fechando!', 'warn');
        }
      } else if (phase === 'shrink') {
        G.R = Math.max(minR, G.R - T.BAL.shrinkRate * dt);
        if (G.R <= minR + 0.5) {
          G.R = minR;
          G.arenaPhase = 'closed';
          G.arenaClosedAt = G.T;
          // Pressa: cada fechamento reduz 15% do cooldown restante e da recarga futura.
          (G.us || []).forEach(u => {
            if (!u || !u.alive) return;
            u.cdr = Math.max(0.35, (u.cdr || 1) * 0.85);
            (u.ss || []).forEach(s => { if (s.t > 0) s.t *= 0.85; });
          });
          T.logEvent('☠️ Arena fechou! ⚡ Pressa: recargas −15%.', 'warn');
          T.banner('⚡ Pressa! Recargas −15%', 'warn');
        }
      } else if (phase === 'closed') {
        G.R = minR;
        if (G.T - (G.arenaClosedAt || 0) >= (T.BAL.reopenDelay || 10)) {
          G.arenaPhase = 'open';
          T.logEvent('🔓 A arena está reabrindo!', 'info');
          T.banner('🔓 Arena reabrindo!', 'info');
        }
      } else if (phase === 'open') {
        G.R = Math.min(G.R0, G.R + (T.BAL.reopenRate || 1.8) * dt);
        if (G.R >= G.R0 - 0.5) {
          G.R = G.R0;
          G.arenaPhase = 'wait';
          G.shrinkStart = G.T + (T.BAL.shrinkStart || 20);
          // Ao abrir ao máximo (não na geração inicial), surgem efeitos aleatórios, mais a cada vez.
          const count = Math.min(18, 2 + (G.arenaCycle || 1) * 2);
          const types = ['burn', 'slow', 'shock', 'gust', 'spike', 'curse', 'poison', 'mire', 'siphon', 'vortex'];
          for (let i = 0; i < count; i++) {
            const type = types[Math.floor(Math.random() * types.length)];
            const a = Math.random() * Math.PI * 2;
            const r = Math.random() * G.R0 * 0.75;
            G.haz.push({
              uid: ++hazUid,
              x: Math.cos(a) * r,
              y: Math.sin(a) * r,
              r: 26 + Math.random() * 22,
              type,
              born: G.T,
              life: 14 + Math.random() * 10,
              made: true
            });
          }
          // Chance baixa de surgir uma barreira/espelho neutro ao reabrir.
          if (Math.random() < 0.3) {
            const n = Math.random() < 0.2 ? 2 : 1;
            const kinds = ['wall', 'mirror'];
            let made = 0;
            for (let i = 0; i < n; i++) {
              const o = spawnArenaObj(kinds[Math.floor(Math.random() * kinds.length)]);
              if (o) made++;
            }
            if (made) T.logEvent('🧱 Objetos surgiram na arena!', 'info');
          }
          T.logEvent('✨ A arena abriu com ' + count + ' efeitos aleatórios!', 'info');
          T.banner('✨ Efeitos na arena!', 'info');
        }
      }
    }

    const alive = G.us.filter(u => u.alive);
    const byTeam = [[], [], [], []];
    alive.forEach(u => { if (byTeam[u.team]) byTeam[u.team].push(u); });
    const enemiesFor = byTeam.map((_, team) =>
      byTeam.reduce((acc, arr, i) => (i === team ? acc : acc.concat(arr)), []));

    // Cooldowns correm para todos (inclusive durante o windup).
    alive.forEach(u => {
      const pi = T.PI[u.c.p] || {};
      const slow = u.slowT > G.T;
      const rate = (slow ? Math.max(0.1, 1 - pow(u, 'slowPow', 0.35)) : 1) *
        (u.o && (u.o.k === 'def' || u.o.k === 'ret') ? 0.6 : 1);
      const haste = (pi.atkSpeed || 1) *
        (u.hasteT > G.T ? 1 + pow(u, 'hastePow', 0.35) : 1) *
        ((u.atkSlowT || 0) > G.T ? Math.max(0.2, 1 - pow(u, 'atkSlowPow', 0.25)) : 1);
      u.at -= dt * rate * haste;
      u.ss.forEach(s => { if (s.t > 0) s.t = Math.max(0, s.t - dt * rate * haste); });
      if (u.wind) {
        u.wind.t -= dt;
        if (u.wind.t <= 0) fireWind(u);
      }
    });

    // Posição antes da IA e da física: o facing final usa o deslocamento real
    // (IA + empurrão + separação + clamp), não a intenção de movimento.
    alive.forEach(u => { u._px = u.x; u._py = u.y; });
    alive.forEach(u => { if (u.alive && u.isBoss) tickBoss(u, G, dt); });
    alive.forEach(u => { if (u.alive) ai(u, dt, enemiesFor[u.team], byTeam[u.team]); });
    alive.forEach(u => { if (u.alive) tickStatus(u, dt); });

    // Caixas aparecem de tempos em tempos.
    G.boxT -= dt;
    if (G.boxT <= 0) {
      G.boxT = T.BAL.boxEvery * (0.7 + Math.random() * 0.6);
      if (G.boxes.length < T.BAL.boxMax) T.spawnBox();
    }
    G.boxes = (G.boxes || []).filter(b => {
      b.t -= dt;
      if (b.t <= 0) return false;
      const who = G.us.find(u => u.alive && !u.isBoss && !u._infBoss && (!G.rogue || u.team === 0) && T.dist(u, b) < 18);
      if (who) {
        collectBox(who, b);
        return false;
      }
      return true;
    });

    // Perigos da arena e zonas criadas por habilidades. As zonas funcionam
    // mesmo em arenas sem perigo próprio.
    G.haz = G.haz || [];
    if (G.arena && G.arena.hazard !== 'none') {
      G.hazT -= dt;
      if (G.hazT <= 0) {
        G.hazT = 6 + Math.random() * 4;
        const a = Math.random() * Math.PI * 2;
        const r = Math.random() * G.R * 0.7;
        const nh = {
          x: Math.cos(a) * r,
          y: Math.sin(a) * r,
          r: 26 + Math.random() * 20,
          type: G.arena.hazard,
          born: G.T,
          life: 16 + Math.random() * 8
        };
        G.haz.push(nh);
        T.fx(nh.x, nh.y, '⚠️ perigo', '#fbbf24');
        const auto = G.haz.filter(h => !h.made);
        if (auto.length > 9) G.haz.splice(G.haz.indexOf(auto[0]), 1);
      }
    }
    G.haz = G.haz.filter(h => G.T - h.born < h.life);
    if (G.arenaPhase === 'shrink') G.haz = G.haz.filter(h => Math.hypot(h.x, h.y) < G.R + 8);
    alive.forEach(u => {
      if (!u.alive) return;
      // A recorrência é por zona: um efeito não bloqueia os outros.
      u.hazSeen = u.hazSeen || Object.create(null);
      hazardsAt(G, u.x, u.y).filter(h => hazTargetOk(h, u)).forEach(h => {
        const id = h.uid || (h.uid = ++hazUid);
        if (h.type === 'vortex') { hazardHit(u, h, dt); return; }
        if ((u.hazSeen[id] || 0) > G.T) return;
        u.hazSeen[id] = G.T + 0.9;
        u.hazT = G.T + 0.9; // compatibilidade com quem lê o cooldown antigo
        hazardHit(u, h, dt);
      });
    });

    // Objetos criados por habilidades.
    G.objs = (G.objs || []).filter(o => o && o.hp > 0 && G.T - o.born < o.life &&
      (G.arenaPhase !== 'shrink' || Math.hypot(o.x, o.y) <= Math.max(8, G.R - 4)));
    G.objs.forEach(o => {
      if (o.type === 'trap' && o.armed) {
        const victim = alive.find(u => u.alive && u.team !== o.team && Math.hypot(u.x - o.x, u.y - o.y) < o.r + 10);
        if (victim) {
          o.armed = false; o.hp = 0;
          T.fx(o.x, o.y - 10, '💣 boom', '#fbbf24');
          alive.forEach(u => {
            if (!u.alive || u.team === o.team) return;
            if (Math.hypot(u.x - o.x, u.y - o.y) > o.r + 12) return;
            T.damage(u, Math.max(8, (o.ownerAtk || 10) * 0.9), 'caiu numa armadilha');
            pushAway(o, u, 0.9);
          });
          unitSfx('blast', victim, true);
        }
      } else if (o.type === 'totem') {
        o.tickCd -= dt;
        if (o.tickCd <= 0) {
          o.tickCd = 1.0;
          const hostile = o.sCat === 'dano' || o.sCat === 'debuff' || o.alvo === 'enemy';
          alive.forEach(u => {
            if (!u.alive || Math.hypot(u.x - o.x, u.y - o.y) > o.r) return;
            if (hostile) {
              if (u.team === o.team) return;
              T.damage(u, Math.max(4, (o.ownerAtk || 10) * 0.18), 'foi atingido por um totem');
              T.callout(u, '🗿 totem', 'debuff');
            } else {
              if (u.team !== o.team) return;
              const before = u.hp;
              u.hp = Math.min(u.hpM, u.hp + u.hpM * 0.018 * healMult(u));
              if (u.hp > before) T.fx(u.x, u.y - 14, '💚', '#86efac');
            }
          });
        }
      }
    });
    G.objs = G.objs.filter(o => o && o.hp > 0 && G.T - o.born < o.life &&
      (G.arenaPhase !== 'shrink' || Math.hypot(o.x, o.y) <= Math.max(8, G.R - 4)));

    // Movimento, empurrão e separação.
    const decay = Math.exp(-6.2 * dt);
    const separation = Math.min(1, 0.3 * dt * 60);
    alive.forEach(u => {
      if (!u.alive) return;
      u.x += u.kx * dt;
      u.y += u.ky * dt;
      u.kx *= decay;
      u.ky *= decay;
      alive.forEach(v => {
        if (v === u || !v.alive) return;
        const d = T.dist(u, v);
        const minD = (u.unitR || 22) + (v.unitR || 22) - 22;
        if (d < minD && d > 0.001) {
          const push = (minD - d) * separation;
          u.x += (u.x - v.x) / d * push;
          u.y += (u.y - v.y) / d * push;
        }
      });
      const r = Math.hypot(u.x, u.y);
      // Sprites grandes (chefe) precisam de folga extra para não vazar da arena.
      const max = Math.max(10, G.R - Math.max(13, (u.unitR || 22) * 0.55));
      if (r > max) {
        u.x *= max / r;
        u.y *= max / r;
      }
      (G.objs || []).forEach(o => {
        if ((o.type !== 'wall' && o.type !== 'mirror') || o.hp <= 0) return;
        const dx = u.x - o.x, dy = u.y - o.y;
        const d = Math.hypot(dx, dy) || 0.001;
        const minD = o.r + 12;
        if (d < minD) {
          u.x = o.x + dx / d * minD;
          u.y = o.y + dy / d * minD;
          u.kx *= 0.35; u.ky *= 0.35;
        }
      });
      // Direção da sprite: olha para onde efetivamente se moveu neste quadro.
      // Zona morta e histerese evitam o flip com tremores laterais; durante
      // windup/cast a intenção de ataque mantém a sprite travada.
      const vx = dt > 0 ? (u.x - u._px) / dt : 0;
      const vy = dt > 0 ? (u.y - u._py) / dt : 0;
      u.vx = vx; u.vy = vy;
      statAdd(u, 'dist', Math.hypot(u.x - u._px, u.y - u._py));
      const casting = !!(u.wind || (u.castT || 0) > G.T);
      if (!casting && Math.abs(vx) > 15 && Math.abs(vx) > Math.abs(vy) * 0.4) {
        const f = vx < 0 ? -1 : 1;
        if (f !== u.face && G.T >= (u.faceHold || 0)) {
          u.face = f;
          u.faceHold = G.T + 0.1;
        }
      } else if (!casting && Math.hypot(vx, vy) < 6 && u.aimFace && G.T >= (u.faceHold || 0)) {
        u.face = u.aimFace;
        u.faceHold = G.T + 0.1;
      }
    });

    if (G.arenaPhase === 'shrink') {
      const wallDps = G.arenaWallDps || T.BAL.collapseDps || 10;
      const ah = G.arena && G.arena.hazard !== 'none' ? G.arena.hazard : null;
      const ahDmg = ah && ['burn', 'shock', 'spike', 'poison', 'siphon'].includes(ah);
      alive.forEach(u => {
        if (!u.alive) return;
        const r = Math.hypot(u.x, u.y);
        if (r <= G.R - 28) return;
        if (ah) {
          if ((u.wallHazT || 0) <= G.T) {
            u.wallHazT = G.T + 0.9;
            hazardHit(u, { type: ah, uid: 'wall', ownerId: -1, team: -1, x: 0, y: 0, r: G.R }, dt);
          }
          if (!ahDmg) T.damage(u, wallDps * dt, 'foi esmagado pela parede da arena');
        } else {
          T.damage(u, wallDps * dt, 'foi esmagado pela parede da arena');
        }
      });
    }

    // Runas: círculos mágicos que disparam depois do atraso combinado.
    G.runes = (G.runes || []).filter(r => {
      if (G.T - r.born < r.delay) return true;
      const foes = G.us.filter(e => e.alive && e.team !== r.team);
      const s = r.s;
      T.fx(r.x, r.y, '🔮', '#c4b5fd', 'r2', r.r);
      foes.forEach(e => {
        if (Math.hypot(e.x - r.x, e.y - r.y) > r.r) return;
        if (s) {
          if (s.cat === 'dano') T.hit(r.owner, e, s.mult, s);
          applyStatus(r.owner, e, s);
        } else if (r.owner) T.hit(r.owner, e, 1);
      });
      return false;
    });

    const projectileHit = (p, hit) => {
      p.seen.push(hit);
      if (p.s) T.apply(p.a, p.s, hit);
      else T.hit(p.a, hit, p.m, p.s);
      if (p.s && p.s.ef && p.s.ef.projPush && effectRoll(p.s, 'projPush', hit)) {
        pushAway(p.a, hit, Math.abs(T.efCfg(p.s, 'projPush').p));
      }
      if (p.seq) seqHit(p.a, p.seq, hit);
    };
    const chainTarget = (p, from) => {
      const list = G.us.filter(e => e.alive && e.team !== p.a.team && p.seen.indexOf(e) < 0 &&
        Math.hypot(e.x - p.x, e.y - p.y) <= p.chainRadius);
      if (!list.length) return null;
      return list.reduce((a, b) =>
        Math.hypot(a.x - from.x, a.y - from.y) < Math.hypot(b.x - from.x, b.y - from.y) ? a : b);
    };

    const projScale = T.clamp(Number(T.projScale) || 1, 0.5, 3);
    G.pr = G.pr.filter(p => {
      p.l -= dt;
      if (p.l <= 0) {
        if (p.seq) seqHit(p.a, p.seq, null);
        return false;
      }
      if (p.homing > 0) {
        let tgt = p.tgt && p.tgt.alive && Math.hypot(p.tgt.x - p.x, p.tgt.y - p.y) <= p.homingRange
          ? p.tgt : null;
        if (!tgt) {
          const near = G.us.filter(e => e.alive && e.team !== p.a.team &&
            Math.hypot(e.x - p.x, e.y - p.y) <= p.homingRange);
          if (near.length) tgt = near.reduce((a, b) =>
            Math.hypot(a.x - p.x, a.y - p.y) < Math.hypot(b.x - p.x, b.y - p.y) ? a : b);
        }
        if (tgt) {
          const dx = tgt.x - p.x;
          const dy = tgt.y - p.y;
          const d = Math.hypot(dx, dy) || 1;
          const blend = Math.min(1, dt * p.homing * 6);
          let vx = p.vx * (1 - blend) + dx / d * blend;
          let vy = p.vy * (1 - blend) + dy / d * blend;
          const l = Math.hypot(vx, vy) || 1;
          p.vx = vx / l; p.vy = vy / l;
          p.tgt = tgt;
        }
      }
      const px = p.x;
      const py = p.y;
      p.x += p.vx * p.v * dt;
      p.y += p.vy * p.v * dt;
      const barrier = (G.objs || []).find(o => (o.type === 'wall' || o.type === 'mirror') && o.hp > 0 &&
        Math.hypot(p.x - o.x, p.y - o.y) < o.r + 4 * projScale * (p.psize || 1));
      if (barrier) {
        let nx = p.x - barrier.x;
        let ny = p.y - barrier.y;
        const nl = Math.hypot(nx, ny) || 1;
        nx /= nl; ny /= nl;
        if (barrier.type === 'mirror') {
          // Espelho: devolve o projétil contra quem atirou, sem gastar ricochetes.
          barrier.hp -= Math.max(6, (p.a ? p.a.atk : 20) * 0.15);
          T.fx(p.x, p.y, '🪞', '#67e8f9');
          const dot = p.vx * nx + p.vy * ny;
          p.vx -= 2 * dot * nx;
          p.vy -= 2 * dot * ny;
          p.x = px + nx * 3;
          p.y = py + ny * 3;
          p.reflTeam = p.a ? p.a.team : null;
          p.tgt = null;
          p.homing = 0;
          p.chainLeft = 0;
          return true;
        }
        barrier.hp -= Math.max(10, (p.a ? p.a.atk : 20) * 0.35);
        T.fx(p.x, p.y, '🧱', '#cbd5e1');
        if (p.bouncesLeft > 0) {
          const dot = p.vx * nx + p.vy * ny;
          p.vx -= 2 * dot * nx;
          p.vy -= 2 * dot * ny;
          p.x = px + nx * 3;
          p.y = py + ny * 3;
          p.bouncesLeft--;
          return true;
        }
        if (p.seq) seqHit(p.a, p.seq, null);
        return false;
      }
      const wantTeam = Number.isFinite(p.reflTeam) ? p.reflTeam : null;
      const hit = G.us.find(e => e.alive &&
        (wantTeam != null ? e.team === wantTeam : e.team !== p.a.team) &&
        p.seen.indexOf(e) < 0 && T.dist(p, e) < 12 * projScale * (p.psize || 1));
      if (hit) {
        projectileHit(p, hit);
        if (p.chainLeft > 0) {
          p.chainLeft--;
          const next = chainTarget(p, hit);
          if (next) {
            const dx = next.x - p.x;
            const dy = next.y - p.y;
            const d = Math.hypot(dx, dy) || 1;
            p.vx = dx / d; p.vy = dy / d;
            p.l = Math.max(p.l, p.chainRadius / p.v);
            T.fx(p.x, p.y, '', '#a78bfa', 'line', next.x, next.y);
            if (p.l > 0) return true;
          }
        }
        if (p.pierceLeft > 0) {
          p.pierceLeft--;
          if (Number.isFinite(p.pierceLeft) && p.pierceLeft <= 0) {
            if (p.seq) seqHit(p.a, p.seq, hit);
            return false;
          }
          return true;
        }
        if (p.seq) seqHit(p.a, p.seq, hit);
        return false;
      }
      if (Math.hypot(p.x, p.y) >= G.R + (G.arenaPhase === 'shrink' ? 0 : 10)) {
        if (p.seq) seqHit(p.a, p.seq, null);
        return false;
      }
      return true;
    });

    // Golpes seguintes da sequência. A recarga só é aplicada em finishSeq.
    alive.forEach(u => { if (u.hitSeq) seqStep(u); });

    tickFx(dt);
    T.fixLeader();
    processSpawns();
    if (G.rogue) processCalamityCurses(dt);

    const localTeam = G.pvp ? G.pvpTeam : 0;
    if (G.mode === 'sobrevivencia' || (G.mode === 'infinito' || G.histMode === 'infinito')) {
      const mineAlive = G.us.some(u => u.alive && u.team === localTeam);
      if (!mineAlive) {
        const msg = (G.mode === 'infinito' || G.histMode === 'infinito')
          ? '☠️ Você caiu na Calamidade · nível ' + ((G.rogue && G.rogue.level) || 1)
          : '☠️ Você caiu na onda ' + (G.wave || 1);
        endBattle(msg, false, -1);
      }
      return;
    }

    // Assim que o time do jogador cai, abre o resultado na hora — inclusive
    // com 3 ou 4 times, quando a luta entre os outros ainda continuaria.
    const mineAlive = G.us.some(u => u.alive && u.team === localTeam);
    if (!mineAlive && !G.over) {
      const left = new Set(G.us.filter(u => u.alive).map(u => u.team));
      const txt = left.size
        ? '☠️ Seu time foi eliminado · ' + left.size + ' time(s) na arena'
        : 'Empate';
      const winner = left.size === 1 ? [...left][0] : -1;
      endBattle(txt, false, winner);
      return;
    }

    const teams = new Set(G.us.filter(u => u.alive).map(u => u.team));
    if (teams.size <= 1 && !G.over) {
      const won = teams.size === 1 && teams.has(0);
      const winner = teams.size === 1 ? [...teams][0] : -1;
      const txt = teams.size === 0 ? 'Empate' : (won ? 'Vitória!' : 'Time ' + (winner + 1) + ' venceu');
      endBattle(txt, won, winner);
    }
  };

  // ---------------------------------------------------------------------------
  // Começo, fim e loop
  // ---------------------------------------------------------------------------

  function pickArena() {
    if (T.arenaPick === 'random') return T.choose(T.ARENAS);
    return T.ARENAS.find(a => a.id === T.arenaPick) || T.ARENAS[0];
  }

  // Setor angular de cada time: com 2 times são duas metades, com 3 terços,
  // com 4 quartos. O time 0 começa à esquerda, como no spawn padrão.
  T.teamZone = (team, nT) => {
    const n = Math.max(1, nT | 0);
    return {
      base: Math.PI + team * (2 * Math.PI / n),
      half: Math.PI / n
    };
  };

  const wrapPi = a => ((a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;

  // Mantém o ponto dentro do setor do time e dentro da arena (com folga para
  // o sprite não vazar pela borda).
  T.clampToZone = (x, y, team, G, u) => {
    const n = Math.max(1, (G && G.nT) || 1);
    const z = T.teamZone(team, n);
    const margin = u && u.unitR ? u.unitR * 0.55 : 0;
    const max = Math.max(16, ((G && G.R) || T.BAL.arenaMax) * 0.86 - margin);
    let r = Math.hypot(x, y);
    if (r <= 1e-6) return { x: 0, y: 0 };
    if (r > max) {
      const k = max / r;
      x *= k; y *= k; r = max;
    }
    // No posicionamento o chefe não é preso ao setor do time: ele pode ficar
    // no centro ou em qualquer ponto da arena, como pede o modo de chefe.
    if (u && (u.isBoss || u.bossSolo) && G && G.phase === 'prep') {
      return { x, y };
    }
    const lim = z.half * 0.94;
    const diff = Math.max(-lim, Math.min(lim, wrapPi(Math.atan2(y, x) - z.base)));
    const a = z.base + diff;
    return { x: Math.cos(a) * r, y: Math.sin(a) * r };
  };

  function placeSquad(team, n, nT, G) {
    const base = Math.PI + team * (2 * Math.PI / nT);
    const ca = Math.cos(base);
    const sa = Math.sin(base);
    const tx = -sa;
    const ty = ca;
    const rr = G.R0 * 0.55;
    const out = [];
    for (let i = 0; i < n; i++) {
      // Standees maiores: afasta o esquadrão para os sprites não se cobrirem.
      const off = (i - (n - 1) / 2) * 62;
      let x = ca * rr + tx * off;
      let y = sa * rr + ty * off;
      const len = Math.hypot(x, y);
      const max = G.R0 * 0.78;
      if (len > max) { x = x / len * max; y = y / len * max; }
      out.push(T.clampToZone(x, y, team, G));
    }
    return out;
  }

  T.startBattle = opts => {
    if (T.resumeBattle) T.resumeBattle();
    T.stopLoop();
    T.paused = false;
    if (T.hideRoguePick) T.hideRoguePick();
    if (T.audio && T.audio.setPaused) T.audio.setPaused(false);
    const run = (opts && opts.run) || { round: 1, wins: 0 };
    const round = Math.max(1, (opts && opts.round) | 0 || run.round || 1);
    const pvp = !!(opts && opts.pvp) && Array.isArray(opts.lineups) && opts.lineups.length >= 2;
    const coop = !!(opts && opts.pvpCoop);
    // No 1v1 cada jogador traz até 3 campeões; no 2v2 cada assento traz 1,
    // somando dois campeões por equipe.
    const perTeam = coop ? 2 : 3;
    const pvpLineups = pvp ? opts.lineups.map(list =>
      (list || []).map(c => T.san(T.norm(T.clone(c)))).filter(c => !T.isCreature(c) && !T.isBoss(c)).slice(0, perTeam)) : null;
    // Dentro da história T.mode continua 'historia'; o combate usa o modo real
    // para reaproveitar spawns, colapso e contagem de rodadas.
    const history = !pvp && (!!(opts && opts.history) || T.mode === 'historia');
    const requestedHist = (opts && opts.histMode) || (T.hist && T.hist.mode) || 'aventura';
    const histMode = history
      ? (Object.hasOwn({ aventura: 1, chefe: 1, infinito: 1, sobrevivencia: 1 }, requestedHist) ? requestedHist : 'aventura')
      : '';
    const mode = pvp ? 'classico'
      : history ? ((histMode === 'aventura' || histMode === 'chefe') ? 'historia' : histMode)
        : (Object.hasOwn(T.MODES, T.mode) ? T.mode : 'classico');
    const stage = history && histMode === 'aventura'
      ? (opts && opts.stage) || T.hist.stage : 0;
    // Na Calamidade o posicionamento é mais curto: o jogador ainda rearrange
    // as posições, mas a luta (e os spawns) não demora para começar.
    const endless = mode === 'infinito' || histMode === 'infinito';
    const prepSecs = endless
      ? Math.max(8, Math.round((T.BAL.prepTime || 15) * (round > 1 ? 0.6 : 0.75)))
      : (T.BAL.prepTime || 15);

    const playable = T.RO.filter(c => !T.isCreature(c) && !T.isBoss(c) && T.canUseChamp(c));
    let picks = pvp ? pvpLineups[0].slice()
      : T.pickNames.map(n => T.byName(n)).filter(Boolean).filter(c => !T.isCreature(c) && !T.isBoss(c) && T.canUseChamp(c));
    if (history) {
      picks = picks.filter(c => T.hist.owned[c.n] && T.canUseChamp(c));
      if (!picks.length) picks = playable.filter(c => T.hist.owned[c.n]).slice(0, 3);
    }
    if (!picks.length) picks = playable.slice(0, 3);
    if (!picks.length) {
      T.toast('Sem campeões: entre para carregar os campeões da nuvem ou crie um no editor.', 'warn', 5200);
      T.G = null;
      T.go('menu');
      return;
    }

    // Inimigos de preenchimento podem usar o roster seed; o jogador, não.
    const roster = (T.RO || []).filter(c => T.canBattleChamp(c));
    // Inimigos "gerados" sempre recebem uma distribuição própria de atributos,
    // com altos e baixos, sem mexer na build que o jogador montou.
    const makeFoe = () => {
      const c = T.clone(T.choose(roster));
      c.up = T.rollUp(c);
      return c;
    };
    const advCycle = history && histMode === 'aventura' ? (((Math.max(1, stage) - 1) % 10) + 1) : 0;
    const advTier = history && histMode === 'aventura' ? Math.floor((Math.max(1, stage) - 1) / 10) : 0;
    const advBossStage = history && histMode === 'aventura' && advCycle === 10;
    const bossFight = !!(opts && opts.bossFight);
    const bossName = String((opts && opts.bossName) || T.hist.bossSel || '');
    const bossRoster = (T.RO || []).filter(T.isBoss);
    const chosenBoss = bossFight ? (bossRoster.find(c => c.n === bossName) || bossRoster[0] || null) : null;

    const nT = pvp ? 2
      : (history && histMode === 'aventura') ? (advBossStage ? 2 : Math.min(4, 2 + Math.floor((advCycle - 1) / 4)))
        : (mode === 'sobrevivencia' || mode === 'infinito' || histMode === 'infinito') ? 2
        : (opts && opts.bossFight) ? 2 : T.nT;
    const arena = pvp && opts.arenaId && T.ARENAS.some(a => a.id === opts.arenaId)
      ? T.ARENAS.find(a => a.id === opts.arenaId) : pickArena();
    const us = [];
    const HR = T.HIST_REWARD || {};
    const advScaleBase = 1 + advTier * 0.18;
    const scale = pvp ? 1
      : (history && histMode === 'aventura') ? Math.min(4.5, advScaleBase + 0.07 * (advCycle - 1))
        : 1;
    const battleAI = pvp ? 'normal'
      : (history && histMode === 'aventura')
        ? (advCycle >= 10 ? 'brutal' : advCycle >= 8 ? 'dificil' : advCycle >= 5 ? 'normal' : (advTier > 0 ? 'normal' : 'facil'))
        : (mode === 'infinito' || histMode === 'infinito') ? 'normal'
        : T.aiLevel;

    for (let team = 0; team < nT; team++) {
      const histExtra = !pvp && history && histMode === 'aventura' && !advBossStage
        ? (advCycle >= 9 ? 3 : advCycle >= 7 ? 2 : advCycle >= 4 ? 1 : 0) : 0;
      const enemyCount = Math.max(1, picks.length + (team === 0 ? 0 : histExtra));
      const champs = pvp ? pvpLineups[team]
        : team === 0 ? picks
          : (opts && opts.bossFight) ? (chosenBoss ? [T.clone(chosenBoss)] : [])
          : advBossStage ? (() => {
              const mb = makeFoe();
              mb._miniBoss = true;
              return [mb, ...Array.from({ length: Math.max(1, Math.min(3, 1 + Math.floor(advCycle / 4))) }, () => makeFoe())];
            })()
          : mode === 'sobrevivencia'
            ? Array.from({ length: enemyCount }, (_, i) =>
              survivorChamp(i % 3 === 0 ? 'demonio' : i % 3 === 1 ? 'criatura' : 'zumbi'))
            : (mode === 'infinito' || histMode === 'infinito')
              ? Array.from({ length: 2 }, (_, i) => survivorChamp(i === 0 ? 'zumbi' : 'criatura'))
              : Array.from({ length: enemyCount }, () => makeFoe());
      champs.forEach(raw => {
        const c = (history && team === 0 && T.histBuild) ? T.histBuild(raw) : raw;
        const u = T.mk(c, team, battleAI, pvp ? { neutral: true } : null);
        if (team !== 0 && (mode === 'infinito' || histMode === 'infinito')) {
          const cfg = T.INFINITE || {};
          u.hpM *= (cfg.baseHp || 0.45);
          u.hp = u.hpM;
          u.atk *= (cfg.baseAtk || 0.45);
        } else if (team !== 0 && scale !== 1) {
          u.hpM *= scale;
          u.hp = u.hpM;
          u.atk *= scale;
        }
        if (team !== 0 && T.isBoss(c)) {
          const BC = T.BOSS || {};
          const evo = Math.max(0, Math.min(20, (T.histBossRec ? T.histBossRec(c.n).evo : 0) | 0));
          const solo = !!(opts && opts.bossFight);
          const advBoss = !solo && advBossStage;
          const power = 1 + evo * (BC.atkPerEvo || 0.03);
          const hpBase = (BC.baseHp || 1000) + evo * (BC.hpPerEvo || 120);
          const hpMult = solo ? 1 : (advBoss ? 0.55 : 0.7);
          const atkMult = solo ? 1 : (advBoss ? 0.6 : 0.75);
          u.isBoss = true;
          u.bossEvo = evo;
          u.bossSolo = solo;
          u.bossScale = solo ? (BC.soloScale || 1.9) : (BC.miniScale || 1.55);
          u.unitR = solo ? (BC.soloR || 38) : (BC.miniR || 34);
          u.hpM = Math.round(hpBase * hpMult);
          u.hp = u.hpM;
          u.atk = Math.max(1, u.atk * power * atkMult);
          u.spd = (u.spd || 1) * (1 + evo * (BC.spdPerEvo || 0.01)) * (solo ? 1 : 0.95);
          u.bossMoveDelay = BC.moveDelay || 20;
          u.bossMoved = false;
          u.bossPowerSteps = 0;
          u.bossSkillsUnlocked = Math.min((u.ss || []).length, BC.startSkills || 2);
          u.bossMaxSkills = (u.ss || []).length;
          u.nerf = { pct: 0, mult: { hp: 1, atk: 1, spd: 1, dod: 1, crit: 1, obe: 1 }, label: '' };
        }
        us.push(u);
      });
    }

    const G = {
      us,
      T: 0,
      R0: 0,
      R: 0,
      arena,
      mode,
      history,
      histMode,
      histAcc: { seconds: 0 },
      stage,
      pvp,
      pvpCoop: pvp && coop,
      pvpTeam: pvp ? Math.max(0, Math.min(1, (opts.pvpTeam | 0))) : 0,
      pvpSeat: pvp && coop ? Math.max(0, Math.min(3, (opts.pvpSeat | 0))) : -1,
      pvpRule: pvp ? String(opts.rule || 'max') : '',
      pvpRival: pvp ? String(opts.rivalName || 'Adversário').slice(0, 16) : '',
      pvpEnd: pvp && typeof opts.onEnd === 'function' ? opts.onEnd : null,
      aiLevel: battleAI,
      nT,
      round,
      run,
      wave: 1,
      spawned: 0,
      kills: 0,
      nextSpawnAt: 0,
      nextChampAt: 0,
      rogue: (mode === 'infinito' || histMode === 'infinito') ? {
        xp: 0,
        level: 1,
        xpNeed: (T.INFINITE || {}).xpBase || 45,
        energy: 0,
        picks: 0,
        upgrades: {},
        mods: {
          atk: 0, hp: 0, spd: 0, crit: 0, dod: 0, cdr: 0, vamp: 0, shieldKill: 0,
          energy: 0, regen: 0, area: 0, thorns: 0, healPct: 0,
          projPierce: 0, projBounce: 0, projChain: 0, projChainRadius: 0,
          projHoming: 0, projHomingRange: 0, projSpeed: 0,
          execBonus: 0, execCrit: 0, huntBonus: 0
        },
        bossPool: [],
        bossKills: 0,
        nextBossAt: (T.INFINITE || {}).bossEvery || 75,
        bossAlive: false,
        pick: null,
        nextCurseAt: 90,
        curseLevel: 0,
        pending: [],
        nextObjAt: 35
      } : null,
      bossFight: !!bossFight,
      bossName: chosenBoss ? chosenBoss.n : '',
      advBossStage: !!advBossStage,
      fx: [],
      pr: [],
      ledger: {},
      logs: [],
      boxes: [],
      haz: [],
      objs: [],
      runes: [],
      marks: [],
      spawnQ: [],
      phase: 'prep',
      prepLeft: prepSecs,
      prepMax: prepSecs,
      over: null,
      overAt: 0,
      overMs: 0,
      nextRound: 0,
      nextRun: null,
      hudAcc: 0,
      last: performance.now(),
      boxT: T.BAL.boxEvery * 0.6,
      hazT: 5,
      shrinkStart: T.BAL.shrinkStart,
      shrinkAnnounced: false,
      collapseAnnounced: false,
      arenaPhase: 'wait',
      arenaCycle: 0,
      arenaClosedAt: 0,
      arenaWallDps: T.BAL.collapseDps || 10,
      banner: null
    };

    G.R0 = T.arenaRadius(us.length);
    if (G.rogue) G.R0 = Math.round(G.R0 * 1.5);
    G.R = G.R0;
    T.R0 = G.R0;

    // Reposiciona as equipes agora que o raio real é conhecido.
    for (let team = 0; team < nT; team++) {
      const list = us.filter(u => u.team === team);
      const spots = placeSquad(team, list.length, nT, G);
      list.forEach((u, i) => {
        u.x = spots[i].x;
        u.y = spots[i].y;
        // Quem nasce à esquerda olha para a direita, e vice-versa.
        u.face = u.x <= 0 ? 1 : -1;
      });
    }
    us.forEach(u => { if (u.isBoss && u.team !== 0) { u.x = 0; u.y = 0; u.face = 1; u.bossHome = { x: 0, y: 0 }; } });
    us.forEach((u, i) => { u.id = i; });

    // Perigos iniciais da arena temática.
    if (arena.hazard !== 'none') {
      const count = 3 + Math.floor(G.R0 / 130);
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const r = Math.random() * G.R0 * 0.68;
        G.haz.push({
          x: Math.cos(a) * r,
          y: Math.sin(a) * r,
          r: 26 + Math.random() * 18,
          type: arena.hazard,
          born: 0,
          life: 1e9
        });
      }
    }

    T.G = G;
    T.selI = 0;
    const end = T.$('#end');
    if (end) end.style.display = 'none';
    const bhist = T.$('#bhist');
    if (bhist) bhist.style.display = 'none';
    const bfin = T.$('#bfin');
    if (bfin) bfin.textContent = 'Finalizar';
    ['#brm', '#bteam'].forEach(sel => {
      const el = T.$(sel);
      if (el) el.style.display = '';
    });
    const prep = T.$('#prep');
    if (prep) prep.style.display = 'flex';
    const log = T.$('#log');
    if (log) log.classList.add('off');

    T.go('g', { ephemeral: true });
    if (T.audio) T.audio.sfx('start');
    if (T.buildHud) T.buildHud();
    if (T.resizeCanvas) T.resizeCanvas();
    T.fixLeader();
    if (T.updateHud) T.updateHud();

    const histLabel = history
      ? (histMode === 'aventura' ? 'História · estágio ' + stage
        : histMode === 'chefe' ? 'História · Batalha de Chefe' + (G.bossName ? ' · ' + G.bossName : '')
        : histMode === 'infinito' ? 'História · Calamidade'
        : 'História · Sobrevivência')
      : 'Batalha';
    T.banner((pvp ? '⚔️ PvP · ' + G.pvpRival : histLabel) + ' · ' + arena.n + (round > 1 ? ' · Rodada ' + round : ''), 'info');
    T.logEvent('⚔️ ' + (pvp ? 'PvP contra ' + G.pvpRival : histLabel +
      (histMode === 'infinito' ? ' — rodada ' + round : '')) +
      ' na arena ' + arena.n + ' — seu time: ' + picks.map(c => c.n).join(', '), 'info', 0);
    // Sempre mantém a fase de posicionamento, inclusive nas rodadas seguintes:
    // era assim que o arraste era pulado no Infinito/rodadas avançadas.
    T.logEvent('⏳ Posicionamento: arraste seus campeões e comece quando quiser.', 'info', 0);

    T.raf = requestAnimationFrame(T.loop);
  };

  // Concede moedas e XP da história só aos campeões possuídos pelo jogador.
  // `kind` separa o registro de cada modo dentro de T.hist.modes.
  function grantHistReward(coins, xp, kind, best) {
    const G = T.G;
    if (!G || !G.history || !T.hist) return null;
    coins = Math.max(0, Math.floor(coins || 0));
    xp = Math.max(0, Math.floor(xp || 0));
    const levels = [];
    G.us.filter(u => u.team === 0 && u.c && T.hist.owned[u.c.n]).forEach(u => {
      const info = T.histGrantXp(u.c.n, xp);
      if (info && info.levels) levels.push(u.c.n + ' → ' + info.lvl);
    });
    T.hist.coins += coins;
    const rec = T.hist.modes && T.hist.modes[kind];
    if (rec) {
      rec.runs = (rec.runs || 0) + 1;
      rec.coins = (rec.coins || 0) + coins;
      rec.xp = (rec.xp || 0) + xp;
      Object.keys(best || {}).forEach(k => {
        if ((best[k] || 0) > (rec[k] || 0)) rec[k] = Math.floor(best[k]);
      });
    }
    T.saveHist();
    if (levels.length) {
      T.logEvent('⬆️ Subiu de nível: ' + levels.join(', '), 'win', 0);
      if (T.audio) T.audio.sfx('level');
    }
    return { coins, xp, levels };
  }

  function endBattle(txt, won, winner) {
    const G = T.G;
    if (!G || G.over) return;
    // No PvP o host é autoritativo; guests só exibem o fim recebido por snapshot.
    if (G.pvp && T.pvp && !T.pvp.isHost) return;
    G.over = txt;
    G.overAt = G.T;
    G.overMs = performance.now();
    if (T.hideRoguePick) T.hideRoguePick();
    // No PvP o resultado é da equipe do assento local, não sempre do time 0.
    const decided = Number.isInteger(winner) && winner >= 0;
    G.winner = decided ? winner : -1;
    const localWon = G.pvp ? (decided && winner === G.pvpTeam) : !!won;
    G.won = G.pvp ? localWon : !!won;
    if (T.metaAdd) { T.metaAdd('battles', 1); if (localWon) T.metaAdd('wins', 1); }
    T.logEvent(txt + (won ? '' : ' — você perdeu'), 'end');
    if (T.audio) T.audio.sfx(localWon ? 'win' : 'lose');
    if (G.pvp && typeof G.pvpEnd === 'function') {
      try { G.pvpEnd(localWon, txt); } catch (err) { console.warn('PvP: falha ao registrar resultado.', err); }
    }

    let histReward = null;
    if ((G.mode === 'infinito' || G.histMode === 'infinito') && won && !G.rogue) {
      const wins = (G.run.wins || 0) + 1;
      G.nextRound = G.round + 1;
      G.nextRun = { round: G.nextRound, wins };
      if (!G.history) {
        T.banner('🏆 Rodada ' + G.round + ' vencida!', 'win');
        T.toast('Rodada ' + G.round + ' vencida! Vitórias: ' + wins, 'ok', 2200);
      }
    }
    if (G.history) {
      const HR = T.HIST_REWARD || {};
      if (G.histMode === 'aventura') {
        if (won) {
          const coins = 25 + G.stage * 8;
          const xp = 10 + G.stage * 2;
          histReward = grantHistReward(coins, xp, 'aventura');
          T.hist.wins += 1;
          T.hist.stage += 1;
          if (G.bossName && T.histBossRec) {
            const rec = T.histBossRec(G.bossName);
            rec.wins = (rec.wins || 0) + 1;
            rec.evo = Math.min((T.BOSS || {}).maxEvo || 20, (rec.evo || 0) + 1);
          }
          T.saveHist();
          G.nextRound = G.stage;
          T.banner(G.advBossStage ? '👑 Chefe derrotado!' : '🏆 Estágio ' + (G.stage - 1) + ' vencido!', 'win');
          T.toast('🪙 +' + coins + ' · +' + xp + ' XP para o time!' + (G.advBossStage ? ' Chefe evoluiu!' : ''), 'ok', 3200);
        } else {
          T.toast('Derrota no estágio ' + G.stage + '. Tente de novo!', 'warn', 3000);
        }
      } else if (G.histMode === 'chefe') {
        const cfg = HR.chefe || { coinWin: 80, xpWin: 30, coinLose: 20, xpLose: 8 };
        const coins = won ? (cfg.coinWin || 80) : (cfg.coinLose || 20);
        const xp = won ? (cfg.xpWin || 30) : (cfg.xpLose || 8);
        histReward = grantHistReward(coins, xp, 'chefe');
        if (won && G.bossName && T.histBossRec) {
          const rec = T.histBossRec(G.bossName);
          rec.wins = (rec.wins || 0) + 1;
          rec.evo = Math.min((T.BOSS || {}).maxEvo || 20, (rec.evo || 0) + 1);
          T.saveHist();
          T.banner('👑 ' + G.bossName + ' derrotado!', 'win');
          T.toast('Chefe evoluiu para ' + rec.evo + '/20! 🪙 +' + coins + ' · +' + xp + ' XP', 'ok', 3400);
        } else {
          if (won) T.banner('👑 Chefe derrotado!', 'win');
          T.toast((won ? 'Vitória!' : 'Derrota.') + ' 🪙 +' + coins + ' · +' + xp + ' XP', won ? 'ok' : 'warn', 3200);
        }
      } else if (G.histMode === 'sobrevivencia') {
        // Recompensa pequena e contínua: tempo vivo + inimigos derrubados.
        const cfg = HR.sobrevivencia || {};
        const sec = Math.floor(G.histAcc.seconds || 0);
        const kills = G.kills || 0;
        const coins = Math.floor(sec / (cfg.coinSec || 8)) + kills * (cfg.coinKill || 1);
        const xp = Math.floor(sec / (cfg.xpSec || 10)) + kills * (cfg.xpKill || 1);
        histReward = grantHistReward(coins, xp, 'sobrevivencia', {
          bestTime: sec, bestKills: kills
        });
        T.toast('🧟 Sobreviveu ' + sec + 's · 🪙 +' + coins + ' · +' + xp + ' XP', 'ok', 3400);
      } else if (G.histMode === 'infinito') {
        const cfg = HR.infinito || {};
        const sec = Math.floor(G.histAcc.seconds || G.T || 0);
        const kills = G.kills || 0;
        const R = G.rogue || {};
        const lvl = R.level || 1;
        const bosses = R.bossKills || 0;
        const coins = Math.floor(sec / (cfg.coinSec || 10)) + kills * (cfg.coinKill || 1) + Math.max(0, lvl - 1) * (cfg.coinLevel || 6) + bosses * (cfg.coinBoss || 30);
        const xp = Math.floor(sec / (cfg.xpSec || 12)) + kills * (cfg.xpKill || 1) + Math.max(0, lvl - 1) * (cfg.xpLevel || 4) + bosses * (cfg.xpBoss || 20);
        histReward = grantHistReward(coins, xp, 'infinito', {
          bestRound: lvl, bestWins: bosses, bestTime: sec, bestKills: kills
        });
        T.toast('♾️ Nível ' + lvl + ' · ' + sec + 's · 🪙 +' + coins + ' · +' + xp + ' XP', won ? 'ok' : 'warn', 3400);
      }
    }

    const et = T.$('#et');
    if (et) {
      let extra = '';
      if (G.pvp) {
        extra = '<br><small>' + T.esc(G.pvpRival) + ' · ' +
          (G.pvpRule === 'max' ? 'nível máximo' : G.pvpRule === 'min' ? 'nível mínimo' : 'coleção') +
          ' · ' + G.T.toFixed(0) + 's</small>';
      } else if (G.history && histReward) {
        const rewardLine = '<br><small>🪙 +' + histReward.coins + ' · +' + histReward.xp +
          ' XP para o time usado.</small>' +
          (histReward.levels.length
            ? '<br><small>⬆️ Subiu de nível: ' + T.esc(histReward.levels.join(', ')) + '</small>' : '');
        if (G.histMode === 'aventura') {
          extra = won
            ? '<br><small>' + (G.advBossStage ? 'Chefe do estágio derrotado! ' : '') + 'Próximo estágio ' + T.hist.stage + '.</small>' + rewardLine
            : '<br><small>Estágio ' + G.stage + ' · o progresso foi mantido.</small>';
        } else if (G.histMode === 'chefe') {
          const rec = G.bossName && T.histBossRec ? T.histBossRec(G.bossName) : null;
          extra = '<br><small>Chefe: ' + T.esc(G.bossName || 'Chefe') +
            (rec ? ' · evolução ' + rec.evo + '/20' : '') + '.</small>' + rewardLine;
        } else if (G.histMode === 'sobrevivencia') {
          extra = '<br><small>Sobreviveu ' + Math.floor(G.histAcc.seconds || 0) + 's e derrubou ' +
            (G.kills || 0) + ' inimigo(s).</small>' + rewardLine;
        } else {
          const Rg = G.rogue || {};
          extra = G.rogue
            ? '<br><small>Nível ' + (Rg.level || 1) + ' · ' + Math.floor(G.histAcc.seconds || G.T || 0) + 's · ' + (G.kills || 0) + ' abate(s) · ' + (Rg.bossKills || 0) + ' chefe(s).</small>' + rewardLine
            : '<br><small>' + (won ? 'Rodada ' : 'Sequência encerrada na rodada ') + G.round +
              ' · ' + ((G.run.wins || 0) + (won ? 1 : 0)) + ' vitória(s).</small>' + rewardLine;
        }
      } else if ((G.mode === 'infinito' || G.histMode === 'infinito')) {
        const Rg = G.rogue || {};
        extra = G.rogue
          ? '<br><small>Nível ' + (Rg.level || 1) + ' · ' + G.T.toFixed(0) + 's · ' + (G.kills || 0) + ' abate(s) · ' + (Rg.bossKills || 0) + ' chefe(s).</small>'
          : '<br><small>Você chegou à rodada ' + G.round + ' com ' + ((G.run.wins || 0) + (won ? 1 : 0)) + ' vitória(s).</small>';
      } else if (G.mode === 'sobrevivencia') {
        extra = '<br><small>Sobreviveu ' + G.T.toFixed(0) + 's e derrubou ' + (G.kills || 0) + ' inimigo(s).</small>';
      } else {
        extra = '<br><small>' + (G.arena ? G.arena.n : '') + ' · ' + G.T.toFixed(0) + 's</small>';
      }
      et.innerHTML = T.esc(txt) + (won ? '' : '<br><small>Você perdeu.</small>') + extra;
    }
    const bestEl = T.$('#bbest');
    if (bestEl && T.battleLeadersHtml) bestEl.innerHTML = T.battleLeadersHtml();
    const end = T.$('#end');
    if (end) end.style.display = 'flex';
    const bnext = T.$('#bnext');
    const showNext = (((G.mode === 'infinito' || G.histMode === 'infinito') && !G.rogue) || (G.mode === 'historia' && G.histMode !== 'infinito')) && won;
    if (bnext) {
      bnext.style.display = showNext ? '' : 'none';
      bnext.textContent = G.history && (G.histMode === 'aventura' || G.histMode === 'chefe') ? 'Próxima luta →' : 'Próxima rodada →';
    }
    const bhist = T.$('#bhist');
    if (bhist) bhist.style.display = G.history && !G.pvp ? '' : 'none';
    const bfin = T.$('#bfin');
    if (bfin) bfin.textContent = G.pvp ? 'Voltar à sala' : 'Finalizar';
    ['#brm', '#bteam'].forEach(sel => {
      const el = T.$(sel);
      if (el) el.style.display = G.pvp ? 'none' : '';
    });
    if (T.updateHud) T.updateHud();
  }

  T.beginFight = () => {
    const G = T.G;
    if (!G || G.phase !== 'prep') return;
    G.phase = 'fight';
    G.prepLeft = 0;
    G.T = 0;
    G.last = performance.now();
    G.boxT = 3;
    G.hazT = 5;
    if (G.mode === 'sobrevivencia') {
      G.nextSpawnAt = G.T + T.SURVIVAL.spawnStart;
      G.nextChampAt = G.T + T.SURVIVAL.champFirst;
    }
    if ((G.mode === 'infinito' || G.histMode === 'infinito') && G.rogue) {
      const cfg = T.INFINITE || {};
      // Primeiro reforço entra junto com a luta; os seguintes usam a curva
      // rápida de T.INFINITE (spawnStart/spawnMin/spawnRamp).
      G.nextSpawnAt = G.T;
      G.rogue.nextBossAt = G.T + (cfg.bossEvery || 75);
    }
    if (T.resizeCanvas) T.resizeCanvas();
    const prep = T.$('#prep');
    if (prep) prep.style.display = 'none';
    T.banner((G.mode === 'infinito' || G.histMode === 'infinito') && G.round > 1 ? '⚔️ Rodada ' + G.round + ' — Luta!' : '⚔️ Luta!', 'info');
    T.logEvent('⚔️ A luta começou!', 'info', 0);
    if (T.updateHud) T.updateHud();
  };

  T.loop = t => {
    const G = T.G;
    if (!G) return;
    if (T.paused) { T.raf = 0; return; }
    const dt = Math.min(0.05, Math.max(0, (t - G.last) / 1000));
    G.last = t;

    if (G.phase === 'prep') {
      G.prepLeft -= dt;
      tickFx(dt);
      if (G.prepLeft <= 0) T.beginFight();
    } else if (G.phase === 'rogue') {
      tickFx(dt);
    } else if (!G.over) {
      T.step(dt * (T.BAL.pace || 1) * (T.gameSpeed || 1));
    } else {
      tickFx(dt);
    }

    T.draw();
    G.hudAcc += dt;
    if (G.hudAcc >= 1 / T.BAL.hudHz) {
      G.hudAcc = 0;
      T.updateHud();
    }

    if (G.over) {
      T.raf = 0;
      return;
    }
    T.raf = requestAnimationFrame(T.loop);
  };

  T.stopLoop = () => {
    if (T.raf) cancelAnimationFrame(T.raf);
    T.raf = 0;
  };

  T.backToMenu = () => {
    T.stopLoop();
    T.G = null;
    const g = T.$('#g');
    if (g) g.classList.remove('rogue');
    if (T.clearHitBars) T.clearHitBars();
    if (T.hideRoguePick) T.hideRoguePick();
    const end = T.$('#end');
    if (end) end.style.display = 'none';
    const prep = T.$('#prep');
    if (prep) prep.style.display = 'none';
    T.go('menu');
  };

  // "Trocar time" volta à sala já com a lista de campeões em foco.
  T.changeTeam = () => {
    T.backToMenu();
    const ro = T.$('#ro');
    if (ro && ro.scrollIntoView) {
      try { ro.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (err) { /* ignore */ }
    }
    if (T.toast) T.toast('Escolha outro time e clique em Lutar.', 'info', 2400);
  };

  // ---------------------------------------------------------------------------
  // Seleção e comandos do jogador
  // ---------------------------------------------------------------------------

  T.fixLeader = () => {
    const m = T.mine();
    if (m[T.selI] && m[T.selI].alive) return;
    let best = -1;
    m.forEach((u, i) => {
      if (!u.alive) return;
      if (best < 0) { best = i; return; }
      const pa = T.pointsFor(u.c);
      const pb = T.pointsFor(m[best].c);
      const better = pa > pb || (pa === pb && u.atk > m[best].atk);
      if (better) best = i;
    });
    if (best >= 0) T.selI = best;
  };

  T.nearestEnemy = () => {
    if (!T.G) return null;
    const lead = T.mine()[T.selI];
    const enemies = T.G.us.filter(e => e.alive && e.team !== 0);
    if (!lead || !enemies.length) return null;
    return enemies.reduce((a, b) => (T.dist(lead, a) < T.dist(lead, b) ? a : b));
  };

  const DURATION = { def: 5, ret: 3.5, atk: 4, fin: 3, foc: 8 };
  const CMDN = { def: 'Defender', ret: 'Recuar', free: 'Livre', atk: 'Atacar', fin: 'Finalizar', foc: 'Focar' };

  // Uma ordem por vez. Enquanto a ordem atual durar, as outras ficam
  // bloqueadas. "Livre" é a única exceção: ela cancela a ordem ativa.
  T.cmd = (kind, target) => {
    const G = T.G;
    if (!G || G.over || G.phase !== 'fight') return false;
    const u = T.mine()[T.selI];
    if (!u || !u.alive) return false;
    if (kind === 'foc' && !target) return false;
    if ((u.paraT > G.T) || (u.stunT > G.T) || (u.sleepT > G.T) || (u.fearT > G.T)) {
      T.logEvent('⚠️ ' + u.c.n + ' não pode receber ordens agora', 'warn', 0);
      return false;
    }
    // PvP: guest envia comando ao host; host simula e devolve por snapshot.
    if (G.pvp && T.pvp && !T.pvp.isHost) {
      return !!T.pvp.sendCmd(kind, u.id, target ? target.id : null);
    }

    if (kind === 'free') {
      const had = !!u.o;
      u.o = null;
      u.wish = null;
      u.cmdLock = G.T + 0.8;
      T.callout(u, '📣 livre', 'info');
      if (had) T.logEvent('📣 ' + u.c.n + ': Livre', 'order', 0);
      return true;
    }

    if (u.o) {
      T.callout(u, '⏳ ordem ativa', 'cast');
      return false;
    }
    if (G.T < (u.cmdLock || 0)) return false;

    u.cmdLock = G.T + 0.8;
    const label = (CMDN[kind] || kind) + (target ? ' → ' + target.c.n : '');
    if (Math.random() * 100 < u.obe) {
      u.o = { k: kind, tgt: target || null, t: G.T + (DURATION[kind] || 4) };
      T.callout(u, '✅ ' + (CMDN[kind] || kind), 'buff');
      T.logEvent('📣 ' + u.c.n + ' obedeceu: ' + label, 'order', 0);
      return true;
    }
    // Desobedeceu: 50% faz uma ordem diferente, 50% ignora.
    if (Math.random() < 0.5) {
      const pool = ['def', 'ret', 'atk', 'fin', 'foc'].filter(k => k !== kind);
      const alt = pool[Math.floor(Math.random() * pool.length)] || 'def';
      let altTgt = null;
      if (alt === 'foc') {
        const enemies = G.us.filter(x => x.alive && x.team !== u.team);
        altTgt = enemies.length ? enemies[Math.floor(Math.random() * enemies.length)] : null;
        if (!altTgt) {
          const alt2 = ['def', 'ret', 'atk', 'fin'].filter(k => k !== kind);
          const pick = alt2[Math.floor(Math.random() * alt2.length)] || 'def';
          u.o = { k: pick, tgt: null, t: G.T + (DURATION[pick] || 4) };
          T.callout(u, '↪ ' + (CMDN[pick] || pick), 'warn');
          T.logEvent('📣 ' + u.c.n + ' desobedeceu: ' + label + ' → fez ' + (CMDN[pick] || pick), 'warn', 0);
          return true;
        }
      }
      u.o = { k: alt, tgt: altTgt, t: G.T + (DURATION[alt] || 4) };
      T.callout(u, '↪ ' + (CMDN[alt] || alt), 'warn');
      T.logEvent('📣 ' + u.c.n + ' desobedeceu: ' + label + ' → fez ' + (CMDN[alt] || alt), 'warn', 0);
      return true;
    }
    u.o = null;
    T.callout(u, '❌ ignorou', 'debuff');
    T.logEvent('📣 ' + u.c.n + ' ignorou: ' + label, 'warn', 0);
    return false;
  };

  // Marca direcional temporária do ponto clicado: dura poucos segundos e
  // é substituída quando outro ponto é clicado.
  T.addMoveMark = (x, y, team, id) => {
    const G = T.G;
    if (!G || !Number.isFinite(x) || !Number.isFinite(y)) return null;
    const t = team === 1 ? 1 : 0;
    const m = {
      id: id || ('mk_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7)),
      x, y,
      team: t,
      born: performance.now(),
      untilT: (G.T || 0) + 3.5
    };
    G.marks = (Array.isArray(G.marks) ? G.marks : []).filter(k => k && k.team !== t);
    G.marks.push(m);
    if (G.marks.length > 12) G.marks.splice(0, G.marks.length - 12);
    return m;
  };

  // Clique no cenário: apenas o líder selecionado ganha uma intenção de ir
  // até aquele ponto. Os outros campeões continuam com a IA normal.
  T.pointWish = (x, y) => {
    const G = T.G;
    if (!G || T.paused || G.over || G.phase !== 'fight') return false;
    if (!Number.isFinite(x) || !Number.isFinite(y)) return false;
    const u = T.mine()[T.selI];
    if (!u || !u.alive) return false;
    const R = (G.R || G.R0) * 0.92;
    const d = Math.hypot(x, y);
    const k = d > R ? R / d : 1;
    const wx = x * k, wy = y * k;
    if (G.pvp && T.pvp && !T.pvp.isHost) {
      const mark = T.addMoveMark(wx, wy, u.team);
      return !!T.pvp.sendWish(u.id, wx, wy, mark ? mark.id : null);
    }
    T.addMoveMark(wx, wy, u.team);
    // Intenção, não destino: a unidade é atraída para lá com força suave e
    // pode desviar para lutar, pegar caixas ou seguir outras ordens.
    u.wish = { x: wx, y: wy, t: G.T + 5, strength: 0.34, arrive: 28 };
    T.callout(u, '👀 direção', 'info');
    return true;
  };

  T.selectUnit = i => {
    const m = T.mine();
    if (m[i] && m[i].alive) {
      T.selI = i;
      if (T.updateHud) T.updateHud();
    }
  };

  T.cycleLeader = dir => {
    const m = T.mine();
    if (!m.length) return;
    for (let i = 1; i <= m.length; i++) {
      const j = (T.selI + dir * i + m.length * 3) % m.length;
      if (m[j].alive) {
        T.selI = j;
        if (T.updateHud) T.updateHud();
        return;
      }
    }
  };
})(window.TBB = window.TBB || {});

