// Sanitização de campeões vindos da nuvem ou do localStorage.
(function (T) {
  'use strict';

  const OKIMG = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/;
  const MAXIMG = 60000; // ~60 KB por sprite
  const cl = value => String(value == null ? '' : value).replace(/[<>"&'`\\]/g, '');

  function sanSkill(raw, tier) {
    const ti = T.TIER[tier] || T.TIER.ultimate || { n: 'Habilidade', mult: 1, cd: 10, color: '#a78bfa' };
    let base;
    if (raw) {
      const copy = T.clone(raw);
      copy.tier = tier;
      base = T.normSkill(copy);
    } else {
      base = T.mkSkill(tier in T.TIER ? tier : 'ultimate');
    }
    const num = (v, min, max, def) => {
      const n = +v;
      return Math.min(max, Math.max(min, Number.isFinite(n) ? n : def));
    };
    const cat = Object.hasOwn(T.SCAT, base.cat) ? base.cat : 'dano';
    const mode = (cat === 'buff' || cat === 'debuff') ? '' :
      (Object.hasOwn(T.SMODE, base.mode) ? base.mode : '');
    const o = {
      n: cl(base.n) || ti.n,
      cat,
      mode,
      base: Object.hasOwn(T.CMODS, base.base) ? base.base : 'atk',
      alvo: Object.hasOwn(T.SALVO, base.alvo) ? base.alvo : T.inferAlvo(base),
      ef: {},
      efv: {},
      mult: base.mult == null || !Number.isFinite(+base.mult)
        ? (cat === 'dano' ? 0 : ti.mult)
        : num(base.mult, T.SKILL_RANGE.multMin, T.SKILL_RANGE.multMax, ti.mult),
      hits: cat === 'dano'
        ? Math.max(T.SKILL_RANGE.hitsMin,
          Math.round(base.hits == null || !Number.isFinite(+base.hits)
            ? 1 : num(base.hits, T.SKILL_RANGE.hitsMin, T.SKILL_RANGE.hitsMax, 1)))
        : 1,
      gap: cat === 'dano'
        ? num(base.gap, T.SKILL_RANGE.gapMin, T.SKILL_RANGE.gapMax, 0.4)
        : 0.4,
      rng: num(base.rng, T.SKILL_RANGE.rngMin, T.SKILL_RANGE.rngMax, 150),
      pspd: num(base.pspd, T.SKILL_RANGE.pspdMin, T.SKILL_RANGE.pspdMax, 230),
      rad: num(base.rad, T.SKILL_RANGE.radMin, T.SKILL_RANGE.radMax, 60),
      psize: num(base.psize, T.SKILL_RANGE.psizeMin, T.SKILL_RANGE.psizeMax, 1),
      cd: num(base.cd, T.SKILL_RANGE.cdMin, T.SKILL_RANGE.cdMax, ti.cd),
      castSprite: '',
      sprite: '',
      tier
    };
    Object.keys(T.EFN).forEach(ef => {
      if (!base.ef || !base.ef[ef]) return;
      o.ef[ef] = 1;
      const given = base.efv && base.efv[ef];
      const hasCustom = given && typeof given === 'object' &&
        (Object.hasOwn(given, 'd') || Object.hasOwn(given, 'p') || Object.hasOwn(given, 'c') ||
         Object.hasOwn(given, 'base') || Object.hasOwn(given, 'mode') || Object.hasOwn(given, 'stat') ||
         Object.hasOwn(given, 'attract'));
      if (!hasCustom) return;
      const meta = T.EFMETA[ef];
      const cfg = T.efCfg(base, ef);
      const finite = (v, fallback) => {
        const n = +v;
        return Number.isFinite(n) ? n : fallback;
      };
      o.efv[ef] = {
        d: finite(cfg.d, 0),
        p: finite(cfg.p, 0),
        c: finite(given.c == null ? 100 : given.c, 100)
      };
      if (meta.mode && T.EFMODE[meta.mode] && Object.hasOwn(T.EFMODE[meta.mode], cfg.mode)) {
        o.efv[ef].mode = cfg.mode;
      }
      if (T.CMODS[cfg.stat]) o.efv[ef].stat = cfg.stat;
      if (T.CMODS[cfg.base]) o.efv[ef].base = cfg.base;
      if (meta && meta.attract != null) o.efv[ef].attract = Math.max(1, Math.min(100, Math.round(finite(cfg.attract, meta.attract))));
    });
    if (!Object.keys(o.efv).length) delete o.efv;
    if (typeof base.castSprite === 'string' && base.castSprite.length <= MAXIMG && OKIMG.test(base.castSprite)) {
      o.castSprite = base.castSprite;
    }
    // Compatibilidade: campeões antigos guardavam a sprite do projétil em
    // `sprite`. Ela continua com o mesmo significado.
    if (typeof base.sprite === 'string' && base.sprite.length <= MAXIMG && OKIMG.test(base.sprite)) {
      o.sprite = base.sprite;
    }
    return o;
  }

  function san(x) {
    try {
      if (!x || typeof x !== 'object') return null;
      const k = (obj, val, def) => (Object.hasOwn(obj, val) ? val : def);
      const num = (v, min, max, def) => {
        const n = +v;
        return Math.min(max, Math.max(min, Number.isFinite(n) ? n : def));
      };

      const c = {
        n: cl(x.n).trim(),
        t: k(T.TN, x.t, 'neutro'),
        f: k(T.FN, x.f, 'outro'),
        r: k(T.RN, x.r, 'comum'),
        lvl: T.lvlOf({ lvl: x.lvl }),
        xp: Math.max(0, Math.floor(+x.xp || 0)),
        tag: T.TAGS.includes(x.tag) ? x.tag : 'dps',
        kind: x.kind === 'chefe' ? 'chefe' : (x.kind === 'criatura' || x.tipo === 'criatura' ? 'criatura' : 'campeao'),
        livre: !!x.livre,
        bossHp: Math.max(100, Math.round(T.num(x.bossHp, 1000))),
        bossEvo: Math.max(0, Math.min(20, Math.round(T.num(x.bossEvo, 0)))),
        p: k(T.PD, x.p, 'corajosa'),
        id: String(x.id || ''),
        dono: String(x.dono || ''),
        up: {},
        mods: [],
        sks: []
      };
      if (!c.n) return null;

      const rawUp = x.up && typeof x.up === 'object' ? x.up : {};
      T.ST.forEach(stat => {
        c.up[stat] = Math.min(T.UPMAX, Math.max(T.UPMIN, Math.floor(+rawUp[stat] || 0)));
      });
      if (Array.isArray(x.mods)) {
        c.mods = x.mods.filter(m => m && T.CMODS[m.stat]).slice(0, 6).map(m => ({
          stat: m.stat,
          amount: num(m.amount, m.stat === 'hp' ? -500 : m.stat === 'atk' ? -100 : -75,
            m.stat === 'hp' ? 500 : m.stat === 'atk' ? 100 : 75, 0)
        }));
      }
      // XP importada acima do necessário já converte em níveis.
      if (c.lvl < T.LVLMAX && c.xp >= T.xpNeed(c.lvl)) T.addXp(c, 0);
      if (!c.livre) {
        let guard = 0;
        while (T.free(c) < 0 && guard++ < 500) {
          let best = null;
          T.ST.forEach(k => { if (c.up[k] > T.UPMIN && (best == null || c.up[k] > c.up[best])) best = k; });
          if (best == null) break;
          c.up[best]--;
        }
      }

      if (typeof x.sprite === 'string' && x.sprite.length <= MAXIMG && OKIMG.test(x.sprite)) {
        c.sprite = x.sprite;
      }
      // Shiny "possuído" pelo jogador: prevalece sobre o sorteio na luta.
      if (Object.hasOwn(T.SHINY, x.shiny)) c.shiny = x.shiny;

      let raw = Array.isArray(x.sks)
        ? x.sks.filter(s => s && typeof s === 'object')
        : [];
      if (!raw.length && x.sk) raw = [{ k: x.sk }];

      if (c.kind === 'chefe') {
        const maxSk = (T.BOSS && T.BOSS.maxSkills) || 8;
        raw = raw.slice(0, maxSk);
        if (!raw.length) raw = [null, null];
        c.sks = raw.map((s, i) => {
          const tier = (s && s.tier && T.TIER[s.tier]) ? s.tier : (T.TIERS[i] || 'ultimate');
          const sk = sanSkill(s, tier);
          sk.tier = tier;
          return sk;
        });
        while (c.sks.length < 2) c.sks.push(sanSkill(null, c.sks.length ? 'media' : 'normal'));
        if (c.sks.length > maxSk) c.sks = c.sks.slice(0, maxSk);
      } else {
        // Campeões normais também podem ter 3 a 8 habilidades. Preserva as
        // três primeiras na ordem clássica (normal/média/ultimate) e mantém
        // as extras em vez de descartá-las ao salvar/carregar a ficha.
        const maxSk = (T.BOSS && T.BOSS.maxSkills) || 8;
        raw = raw.slice(0, maxSk);
        const picked = [];
        T.TIERS.forEach(tier => {
          const idx = raw.findIndex(s => s && s.tier === tier);
          picked.push({ s: idx >= 0 ? raw.splice(idx, 1)[0] : raw.shift(), tier });
        });
        raw.forEach(s => {
          const tier = s && s.tier && (T.TIERS.indexOf(s.tier) >= 0 || s.tier === 'ultimate')
            ? s.tier : 'ultimate';
          picked.push({ s, tier });
        });
        c.sks = picked.slice(0, maxSk).map(x => sanSkill(x.s, x.tier));
        const fill = T.TIERS[c.sks.length] || 'ultimate';
        while (c.sks.length < 3) c.sks.push(sanSkill(null, fill));
      }

      return c;
    } catch (err) {
      console.warn('Campeão inválido ignorado:', err);
      return null;
    }
  }

  T.san = san;
  T.cl = cl;
  T.OKIMG = OKIMG;
  T.MAXIMG = MAXIMG;
})(window.TBB = window.TBB || {});
