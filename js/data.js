// Dados estáticos: tipos, funções, vantagens, raridades, habilidades e campeões padrão.
(function (T) {
  'use strict';

  T.TY = {
    fogo: '#ef4444', agua: '#3b82f6', terra: '#a16207', vento: '#7dd3c0',
    raio: '#facc15', luz: '#fff3b0', trevas: '#7c3aed', neutro: '#9ca3af'
  };
  T.TN = {
    fogo: '🔥 Fogo', agua: '💧 Água', terra: '⛰️ Terra', vento: '🌪️ Vento',
    raio: '⚡ Raio', luz: '✨ Luz', trevas: '🌑 Trevas', neutro: '⚪ Neutro'
  };
  T.FN = {
    lutador: '🥊 Lutador', magico: '🔮 Mágico', genial: '🧠 Genial', fera: '🐾 Fera',
    angelical: '😇 Angelical', maldoso: '😈 Maldoso', outro: '❓ Outro', heroi: '🦸 Herói'
  };

  // Cada tipo/função tem vantagem sobre 1 tipo e 1 função.
  T.BT = { fogo: 'vento', vento: 'terra', terra: 'raio', raio: 'agua', agua: 'fogo', luz: 'trevas', trevas: 'neutro', neutro: 'luz' };
  T.TF = { fogo: 'fera', vento: 'magico', terra: 'lutador', raio: 'genial', agua: 'angelical', luz: 'maldoso', trevas: 'heroi', neutro: 'outro' };
  T.FT = { lutador: 'vento', fera: 'terra', magico: 'raio', genial: 'fogo', maldoso: 'neutro', angelical: 'trevas', heroi: 'agua', outro: 'luz' };
  T.BF = { lutador: 'fera', fera: 'magico', magico: 'genial', genial: 'maldoso', maldoso: 'angelical', angelical: 'heroi', heroi: 'outro', outro: 'lutador' };

  T.rel = (attacker, defender) =>
    (T.BT[attacker.t] === defender.t) +
    (T.TF[attacker.t] === defender.f) +
    (T.FT[attacker.f] === defender.t) +
    (T.BF[attacker.f] === defender.f);

  // Pontos iniciais por raridade. Cada raridade acima dá +5 base; no nível máximo
  // todas as raridades somam 45 pontos (comum ganha 15 por níveis, raro 10, épico 5, lendário 0).
  T.LV = { comum: 30, raro: 35, epico: 40, lendario: 45 };
  T.LVLMAX = 10;
  // Bônus ao subir do nível N para N+1 (índice 0 = subir para o nível 2).
  T.LVLBONUS = {
    comum:    [2, 2, 1, 2, 2, 1, 2, 2, 1],
    raro:     [1, 1, 1, 1, 2, 1, 1, 1, 1],
    epico:    [1, 1, 0, 1, 0, 1, 0, 1, 0],
    lendario: [0, 0, 0, 0, 0, 0, 0, 0, 0]
  };
  T.RN = { comum: '⚪ Comum', raro: '🔵 Raro', epico: '🟣 Épico', lendario: '🟠 Lendário' };
  T.TC = ['#38bdf8', '#f87171', '#22c55e', '#a855f7'];
  T.TAGS = [
    'tank', 'bruiser', 'dps', 'atirador', 'assassino', 'mago',
    'suporte', 'curandeiro', 'controlador', 'utilitario'
  ];
  T.TE = {
    tank: '🛡️', bruiser: '💪', dps: '🗡️', atirador: '🏹', assassino: '🥷',
    mago: '🔮', suporte: '💚', curandeiro: '✨', controlador: '🌀', utilitario: '🔧'
  };
  T.TAGN = {
    tank: 'Tanque', bruiser: 'Briguento', dps: 'Dano', atirador: 'Atirador',
    assassino: 'Assassino', mago: 'Mago', suporte: 'Suporte',
    curandeiro: 'Curandeiro', controlador: 'Controlador', utilitario: 'Utilitário'
  };

  T.SKN = { area: '💥 Área', heal: '💚 Cura', push: '🌬️ Empurrão', proj: '🏹 Projétil' };
  T.SKC = { area: 7, heal: 9, push: 6, proj: 6 };

  T.SCAT = { dano: '⚔️ Dano', buff: '✨ Buff', debuff: '💜 Debuff', outro: '🔧 Outro' };
  T.SMODE = { '': '— (nenhuma)', contato: '🤜 Contato', proj: '🏹 Projétil' };
  // Alvo da habilidade. Buffs/debuffs não usam alcance nem projétil: eles
  // simplesmente funcionam no alvo escolhido quando a habilidade dispara.
  T.SALVO = { self: '👤 Você', ally: '🤝 Aliados', enemy: '👾 Inimigo atual' };

  // Efeitos que uma habilidade pode aplicar. `power` substitui o buff implícito
  // de +30% que existia em toda habilidade do tipo Buff.
  T.EFN = {
    area: '⭕ Área', heal: '💚 Cura', push: '🌬️ Empurrão', pull: '🧲 Puxão',
    burn: '🔥 Chamas', poison: '☠️ Veneno', bleed: '🩸 Sangramento',
    curse: '🌑 Maldição', paralyze: '⚡ Paralisia', slow: '🐌 Lentidão',
    shield: '🛡️ Escudo', power: '💥 Impulso',
    crit: '🎯 Crítico', haste: '⚡ Vel. ataque', move: '👟 Movimento',
    dodge: '💨 Esquiva', drain: '🩸 Roubar vida', rage: '😤 Fúria',
    guard: '🔰 Guarda', regen: '💚 Regeneração', cleanse: '✨ Purificar',
    summon: '🐣 Gerar criatura',
    fire: '🔥 Fogo no cenário', ice: '❄️ Gelo no cenário',
    shock: '⚡ Choque no cenário', gust: '🌪️ Vento no cenário',
    spike: '🌵 Espinhos no cenário', hex: '🌑 Maldição local',
    venom: '☠️ Veneno no cenário', mire: '🕳️ Atoleiro',
    siphon: '🩸 Dreno de vida', vortex: '🌀 Vórtice de sucção',
    wall: '🧱 Barreira', trap: '💣 Armadilha', totem: '🗿 Totem', mirror: '🪞 Espelho',
    pierce: '➶️ Perfuração', bounce: '🔁 Ricochete', homing: '🎯 Teleguiação',
    projPush: '💨 Projétil empurrão', chain: '⚡ Corrente de projéteis',
    shockChain: '🌩️ Choque em cadeia', rune: '🔮 Runa',
    confuse: '😵 Confusão', mad: '🤪 Loucura', critFx: '💥 Crítico especial',
    stun: '💫 Atordoar', silence: '🔇 Silêncio', blind: '🙈 Cegueira',
    root: '🌿 Enraizar', fear: '😱 Medo', weak: '🥀 Fraqueza',
    vuln: '💔 Vulnerável', wound: '🩹 Ferida grave', sleep: '💤 Sono',
    armorBreak: '🪓 Quebra-armadura', atkSlow: '🐢 Lentidão de ataque', reflect: '🪞 Reflexo',
    extraHits: '➕ Golpes extras'
  };
  // Modos especiais de alguns efeitos. O valor fica em `efv[chave].mode`.
  T.EFMODE = {
    shockChain: { quantidade: '📊 Número de inimigos', distancia: '📏 Distância' },
    critFx: { dano: '⚔️ Dano', chamas: '🔥 Chamas', veneno: '☠️ Veneno', paralise: '⚡ Paralisia' },
    extraHits: { next: '➡️ Próximo ataque', time: '⏳ Por tempo' }
  };
  T.CMODS = { hp: 'Vida', atk: 'Ataque', spd: 'Velocidade', dod: 'Esquiva', crit: 'Crítico', obe: 'Obediência' };
  T.DMG_ATTR_SCALE = { hp: 0.12, atk: 1, spd: 18, dod: 2, crit: 2, obe: 0.5 };
  T.dmgAttrKeys = () => Object.keys(T.CMODS);
  T.dmgBase = (u, attr) => {
    const k = Object.hasOwn(T.CMODS, attr) ? attr : 'atk';
    const sc = T.DMG_ATTR_SCALE[k] || 1;
    let v = 0;
    if (k === 'hp') v = (u && u.hpM) || 0;
    else if (k === 'atk') v = (u && u.atk) || 0;
    else if (k === 'spd') v = (u && u.spd) || 1;
    else if (k === 'dod') v = (u && u.dod) || 0;
    else if (k === 'crit') v = (u && u.crit) || 0;
    else if (k === 'obe') v = (u && u.obe) || 0;
    return Math.max(1, v * sc);
  };
  // Efeitos de cenário reaproveitam os perigos das arenas. A chave do efeito é
  // diferente da chave do perigo para que `ice` possa usar o tipo `slow`.
  T.FIELD_EF = {
    fire: 'burn', ice: 'slow', shock: 'shock', gust: 'gust', spike: 'spike',
    hex: 'curse', venom: 'poison', mire: 'mire', siphon: 'siphon', vortex: 'vortex'
  };
  // Efeitos que criam objetos na arena (entidades com posição/HP/duração).
  T.OBJ_EF = { wall: 'wall', trap: 'trap', totem: 'totem', mirror: 'mirror' };
  // Valores antigos, usados apenas como fallback de campeões salvos sem `efv`.
  T.EFX = {
    burn: { dmg: 0.22, dur: 4 },
    poison: { dmg: 0.14, dur: 6 },
    bleed: { dmg: 0.18, dur: 4 },
    curse: { dur: 5 },
    paralyze: { dur: 1.6 },
    slow: { dur: 3 },
    shield: { pct: 0.20, dur: 5 },
    power: { pct: 0.30, dur: 5 },
    crit: { amount: 18, dur: 6 },
    haste: { mult: 1.35, dur: 6 },
    move: { mult: 1.40, dur: 6 },
    dodge: { amount: 14, dur: 6 },
    drain: { pct: 0.18, dur: 6 },
    rage: { dur: 6 },
    guard: { dr: 0.72, dur: 6 },
    regen: { pct: 0.02, dur: 6 }
  };
  T.CC = { dano: '#ef4444', debuff: '#a855f7', buff: '#38bdf8', outro: '#9ca3af' };

  // Grupos do seletor de efeitos e metadados completos de cada um. `d` é a
  // duração padrão em segundos; `p` é a força padrão na unidade descrita em
  // `unit`. `d:null` / `p:null` significa que o efeito não usa esse ajuste.
  T.EFGROUPS = {
    positivo: '✨ Positivos', negativo: '💜 Negativos',
    mecanico: '🔧 Mecânicos', cenario: '🌍 Cenário', objeto: '🧱 Objetos'
  };
  const em = (g, desc, basis, opts) => Object.assign({
    g, desc, basis, d: null, p: null, unit: '', min: 0, max: 100, step: 1
  }, opts || {});
  T.EFMETA = {
    area: em('mecanico',
      'Atinge todos os inimigos dentro do raio da habilidade.',
      'Raio configurado no campo ⭕ Área (20 a 300).'),
    heal: em('positivo',
      'Cura o alvo escolhido; com ⭕ Área, cura os aliados dentro do raio.',
      'Força em % da vida máxima do alvo. Um ponto = 1% da vida.',
      { p: 25, min: 1, max: 100, unit: '% da vida' }),
    push: em('mecanico',
      'Empurra o alvo para longe e trava o movimento por um instante.',
      'Força multiplica o empurrão padrão do jogo.',
      { p: 1, min: 0.5, max: 3, step: 0.1, unit: '×' }),
    pull: em('mecanico',
      'Puxa o alvo em direção a quem usou a habilidade.',
      'Força multiplica o puxão padrão do jogo. Bom para trazer inimigos para perto.',
      { p: 1, min: 0.5, max: 3, step: 0.1, unit: '×' }),
    burn: em('negativo',
      'Causa dano contínuo por segundo enquanto o efeito durar.',
      'Força em % do ataque de quem aplicou, por segundo.',
      { d: 4, p: 22, unit: '% atk/s' }),
    poison: em('negativo',
      'Dano contínuo mais longo; ignora esquiva.',
      'Força em % do ataque de quem aplicou, por segundo.',
      { d: 6, p: 14, unit: '% atk/s' }),
    bleed: em('negativo',
      'Dano contínuo que ignora parte da resistência do alvo.',
      'Força em % do ataque de quem aplicou, por segundo.',
      { d: 4, p: 18, unit: '% atk/s' }),
    curse: em('negativo',
      'O alvo recebe mais dano e a cura nele é reduzida pela metade.',
      'Força em % extra de dano recebido. A redução de cura é fixa em 50%.',
      { d: 5, p: 25, unit: '% dano recebido' }),
    paralyze: em('negativo',
      'O alvo fica parado: não se move nem ataca.',
      'Duração reduzida pela resistência a controle da personalidade.',
      { d: 1.6, unit: 's' }),
    slow: em('negativo',
      'Reduz a velocidade de movimento e a recarga do alvo.',
      'Força em % de redução de velocidade; resistência a controle reduz o tempo.',
      { d: 3, p: 35, unit: '% mais lento' }),
    shield: em('positivo',
      'Cria uma barreira que absorve dano antes da vida.',
      'Força em % da vida máxima de quem recebe o escudo.',
      { d: 5, p: 20, unit: '% da vida' }),
    power: em('positivo',
      'Aumenta somente o dano causado. Velocidade é o efeito ⚡ Vel. ataque.',
      'Força em % de ataque somada ao dano de cada golpe.',
      { d: 5, p: 30, unit: '% de ataque' }),
    crit: em('positivo',
      'Aumenta a chance de crítico.',
      'Força em pontos percentuais somados ao crítico final.',
      { d: 6, p: 18, unit: 'pontos %' }),
    haste: em('positivo',
      'Acelera ataques e recargas das habilidades.',
      'Força em % de velocidade de ataque e recarga.',
      { d: 6, p: 35, unit: '% mais rápido' }),
    move: em('positivo',
      'Aumenta a velocidade de movimento.',
      'Força em % de velocidade de movimento.',
      { d: 6, p: 40, unit: '% mais rápido' }),
    dodge: em('positivo',
      'Aumenta a chance de esquiva.',
      'Força em pontos percentuais somados à esquiva final.',
      { d: 6, p: 14, unit: 'pontos %' }),
    drain: em('positivo',
      'Converte parte do dano causado em cura.',
      'Força em % do dano causado que volta como vida.',
      { d: 6, p: 18, unit: '% do dano' }),
    rage: em('positivo',
      'Fúria: aumenta o dano causado e reduz o dano recebido.',
      'Força em % de dano causado; a redução de dano recebido é fixa em 10%.',
      { d: 6, p: 20, unit: '% dano causado' }),
    guard: em('positivo',
      'Reduz o dano recebido.',
      'Força em % de redução de dano (100% anula todo o dano).',
      { d: 6, p: 28, unit: '% menos dano' }),
    regen: em('positivo',
      'Recupera vida continuamente por segundo.',
      'Força em % da vida máxima recuperada por segundo.',
      { d: 6, p: 2, unit: '% vida/s' }),
    cleanse: em('positivo',
      'Remove chamas, veneno, sangramento, maldição, paralisia e lentidão.',
      'Efeito imediato: não usa duração nem força.'),
    summon: em('mecanico',
      'Gera criaturas aliadas no local do alvo. Nunca gera campeões: só usa os monstros da sobrevivência.',
      'Força é a quantidade de criaturas geradas por uso (1 a 5).',
      { p: 1, min: 1, max: 5, step: 1, unit: 'criaturas' }),
    fire: em('cenario',
      'Cria uma zona de fogo no local do alvo. Só afeta quem estiver definido no alvo da habilidade.',
      'Força é o raio da zona; duração é o tempo que ela fica na arena.',
      { d: 8, p: 55, min: 20, max: 140, step: 5, unit: 'px de raio' }),
    ice: em('cenario',
      'Cria uma zona de gelo no local do alvo que deixa mais lento só quem estiver definido no alvo da habilidade.',
      'Força é o raio da zona; duração é o tempo que ela fica na arena.',
      { d: 7, p: 55, min: 20, max: 140, step: 5, unit: 'px de raio' }),
    shock: em('cenario',
      'Cria uma zona de choque no local do alvo que eletrocuta e pode paralisar só quem estiver definido no alvo da habilidade.',
      'Força é o raio da zona; duração é o tempo que ela fica na arena.',
      { d: 6, p: 55, min: 20, max: 140, step: 5, unit: 'px de raio' }),
    gust: em('cenario',
      'Cria uma zona de vento no local do alvo que empurra para fora da arena só quem estiver definido no alvo da habilidade.',
      'Força é o raio da zona; duração é o tempo que ela fica na arena.',
      { d: 6, p: 60, min: 20, max: 140, step: 5, unit: 'px de raio' }),
    spike: em('cenario',
      'Cria uma zona de espinhos no local do alvo que fere só quem estiver definido no alvo da habilidade.',
      'Força é o raio da zona; duração é o tempo que ela fica na arena.',
      { d: 8, p: 50, min: 20, max: 140, step: 5, unit: 'px de raio' }),
    hex: em('cenario',
      'Cria uma maldição presa a um espaço específico: só quem estiver definido no alvo da habilidade recebe mais dano e cura reduzida.',
      'Força é o raio da zona; duração é o tempo que a maldição fica presa no chão.',
      { d: 9, p: 60, min: 20, max: 140, step: 5, unit: 'px de raio' }),
    venom: em('cenario',
      'Cria uma poça de veneno no local do alvo que envenena só quem estiver definido no alvo da habilidade.',
      'Força é o raio da zona; duração é o tempo que o veneno fica na arena.',
      { d: 7, p: 55, min: 20, max: 140, step: 5, unit: 'px de raio' }),
    mire: em('cenario',
      'Cria um atoleiro localizado: só quem estiver definido no alvo da habilidade fica preso e mais devagar.',
      'Força é o raio da zona; duração é o tempo que o atoleiro fica no chão.',
      { d: 6, p: 60, min: 20, max: 140, step: 5, unit: 'px de raio' }),
    siphon: em('cenario',
      'Cria um círculo de dreno que suga a vida de quem estiver definido no alvo da habilidade e entrega ao criador.',
      'Força é o raio da zona; duração é o tempo que o dreno fica ativo.',
      { d: 7, p: 55, min: 20, max: 140, step: 5, unit: 'px de raio' }),
    vortex: em('cenario',
      'Cria um vórtice que puxa continuamente para o centro só quem estiver definido no alvo da habilidade.',
      'Força é o raio da zona; duração é o tempo que o vórtice fica ativo. Tem aviso visual claro.',
      { d: 5, p: 70, min: 20, max: 160, step: 5, unit: 'px de raio' }),
    wall: em('objeto',
      'Cria uma barreira temporária que bloqueia movimento e projéteis.',
      'Força é o tamanho da barreira; duração é o tempo que ela fica na arena. Atratividade define o quanto os campeões tendem a ir até ela (1-100).',
      { d: 6, p: 55, min: 25, max: 120, step: 5, unit: 'px de tamanho', attract: 35 }),
    trap: em('objeto',
      'Cria uma armadilha que explode quando um inimigo pisa, causando dano e pequeno empurrão.',
      'Força é o raio da explosão; duração é o tempo que a armadilha fica armada. Atratividade define o quanto os campeões tendem a ir até ela (1-100).',
      { d: 10, p: 45, min: 20, max: 120, step: 5, unit: 'px de raio', attract: 45 }),
    totem: em('objeto',
      'Cria um totem destrutível que aplica efeito periódico em aliados próximos (cura) ou inimigos (dano) conforme o alvo da habilidade.',
      'Força é o raio de alcance do totem; duração é o tempo que ele fica ativo. Atratividade define o quanto os campeões tendem a ir até ele (1-100).',
      { d: 8, p: 70, min: 30, max: 140, step: 5, unit: 'px de raio', attract: 55 }),
    mirror: em('objeto',
      'Cria um espelho no cenário que reflete os projéteis de volta contra quem atirou. Também bloqueia o movimento.',
      'Força é o tamanho do espelho; duração é o tempo que ele fica na arena. Atratividade define o quanto os campeões tendem a ir até ele (1-100).',
      { d: 8, p: 55, min: 25, max: 120, step: 5, unit: 'px de tamanho', attract: 35 }),
    pierce: em('mecanico',
      'O projétil atravessa inimigos e só some ao bater em paredes ou sair da arena.',
      'Força é o limite de inimigos atravessados; 0 = atravessa todos.',
      { p: 0, min: 0, max: 12, step: 1, unit: 'alvos (0 = todos)' }),
    bounce: em('mecanico',
      'O projétil ricocheteia nas paredes, mas some ao acertar um inimigo.',
      'Força é o número máximo de quicadas na parede.',
      { p: 3, min: 1, max: 10, step: 1, unit: 'quicadas' }),
    homing: em('mecanico',
      'O projétil vira suavemente em direção ao alvo. Valores baixos dão uma leve guia.',
      'Força é a intensidade da guia; duração é o raio de procura em pixels.',
      { d: 260, p: 35, min: 0, max: 100, step: 5, unit: '% de guia' }),
    projPush: em('mecanico',
      'Ao acertar, o projétil empurra o inimigo e trava o movimento dele por um instante.',
      'Força multiplica o empurrão padrão.',
      { p: 1.2, min: 0.5, max: 3, step: 0.1, unit: '×' }),
    chain: em('mecanico',
      'O projétil salta de inimigo em inimigo até acabar o número de alvos.',
      'Força é o número de inimigos; duração é o raio do salto em pixels.',
      { d: 150, p: 3, min: 2, max: 8, step: 1, unit: 'inimigos' }),
    shockChain: em('mecanico',
      'Um choque electrocuta vários inimigos em sequência, com linhas de energia entre eles.',
      'Força é o número de inimigos ou o raio; duração é o raio quando o modo é por distância.',
      { d: 3, p: 160, min: 1, max: 400, step: 5, unit: 'alvos / px', mode: 'shockChain' }),
    rune: em('mecanico',
      'Desenha um círculo mágico sob o oponente que só dispara depois de alguns segundos.',
      'Duração é o atraso do disparo; força é o raio do círculo.',
      { d: 2, p: 55, min: 20, max: 160, step: 5, unit: 'px de raio' }),
    confuse: em('negativo',
      'O inimigo fica confuso e acaba batendo em si mesmo durante a confusão.',
      'Duração em segundos; a chance é configurada no próprio efeito.',
      { d: 4, unit: 's' }),
    mad: em('negativo',
      'O inimigo enlouquece, corre até os aliados e ataca o próprio time.',
      'Duração em segundos; a chance é configurada no próprio efeito.',
      { d: 5, unit: 's' }),
    critFx: em('mecanico',
      'Dá ao crítico desta habilidade um resultado especial: dano maior, chamas, veneno ou paralisia.',
      'Força é a chance do crítico especial; duração é o dano em % (200 = dobro).',
      { d: 200, p: 100, min: 0, max: 100, step: 5, unit: '% de chance', mode: 'critFx' }),
    stun: em('negativo',
      'Atordoa o alvo: ele não se move nem ataca.',
      'Duração em segundos; resistência a controle reduz o tempo.',
      { d: 1.5, unit: 's' }),
    silence: em('negativo',
      'Silencia o alvo: ele não consegue usar habilidades enquanto durar.',
      'Duração em segundos; resistência a controle reduz o tempo.',
      { d: 3, unit: 's' }),
    blind: em('negativo',
      'Cega o alvo, fazendo seus ataques errarem com mais frequência e reduzindo crítico.',
      'Força em % de chance de errar; duração em segundos.',
      { d: 4, p: 25, unit: '% de erro' }),
    root: em('negativo',
      'Enraíza o alvo: ele não consegue se mover, mas ainda pode atacar.',
      'Duração em segundos; resistência a controle reduz o tempo.',
      { d: 2.5, unit: 's' }),
    fear: em('negativo',
      'Assusta o alvo, fazendo-o fugir de quem aplicou o efeito.',
      'Duração em segundos; resistência a controle reduz o tempo.',
      { d: 2.2, unit: 's' }),
    weak: em('negativo',
      'Enfraquece o alvo, reduzindo o dano que ele causa.',
      'Força em % de redução de dano causado; duração em segundos.',
      { d: 4, p: 20, unit: '% menos dano' }),
    vuln: em('negativo',
      'Deixa o alvo vulnerável, fazendo-o receber mais dano.',
      'Força em % de dano extra recebido; duração em segundos.',
      { d: 4, p: 15, unit: '% mais dano' }),
    wound: em('negativo',
      'Causa ferida grave: reduz a cura recebida pelo alvo.',
      'Força em % de redução de cura; duração em segundos.',
      { d: 5, p: 40, unit: '% menos cura' }),
    sleep: em('negativo',
      'Faz o alvo dormir: ele não age até o tempo acabar ou até receber dano.',
      'Duração em segundos; resistência a controle reduz o tempo. Quebra ao receber dano.',
      { d: 3.5, unit: 's' }),
    armorBreak: em('negativo',
      'Quebra a armadura do alvo, reduzindo sua proteção contra dano.',
      'Força em % de redução de defesa/guarda; duração em segundos.',
      { d: 4, p: 20, unit: '% menos defesa' }),
    atkSlow: em('negativo',
      'Deixa os ataques e recargas do alvo mais lentos.',
      'Força em % de lentidão de ataque; duração em segundos.',
      { d: 4, p: 25, unit: '% mais lento' }),
    reflect: em('positivo',
      'Reflete parte do dano recebido de volta ao atacante.',
      'Força em % do dano recebido refletido; duração em segundos.',
      { d: 5, p: 20, unit: '% refletido' }),
    extraHits: em('positivo',
      'Adiciona golpes extras à próxima habilidade de ataque ou por um período.',
      'Força = quantidade de golpes extras. Modo: próximo ataque consome ao usar; por tempo dura alguns segundos.',
      { d: 6, p: 1, min: 1, max: 20, step: 1, unit: 'golpes', mode: 'extraHits' })
  };

  T.efDesc = key => (T.EFMETA[key] || {}).desc || '';
  T.efBasis = key => (T.EFMETA[key] || {}).basis || '';
  T.efDefault = key => {
    const meta = T.EFMETA[key];
    if (!meta) return { d: 0, p: 0 };
    return { d: meta.d == null ? 0 : meta.d, p: meta.p == null ? 0 : meta.p, attract: meta.attract == null ? 50 : meta.attract };
  };
  T.inferAlvo = s => {
    if (!s || typeof s !== 'object') return 'self';
    if (s.cat === 'debuff') return 'enemy';
    if (s.cat === 'dano') return 'enemy';
    const ef = s.ef || {};
    if (ef.summon) return 'self';
    if (ef.burn || ef.poison || ef.bleed || ef.curse || ef.paralyze || ef.slow ||
        ef.push || ef.pull || ef.trap || ef.stun || ef.silence || ef.blind ||
        ef.root || ef.fear || ef.weak || ef.vuln || ef.wound || ef.sleep ||
        ef.armorBreak || ef.atkSlow || ef.confuse || ef.mad ||
        Object.keys(T.FIELD_EF).some(k => ef[k])) {
      return 'enemy';
    }
    if (s.cat === 'buff' || ef.heal || ef.shield || ef.power || ef.crit ||
        ef.haste || ef.move || ef.dodge || ef.drain || ef.rage || ef.guard ||
        ef.regen || ef.cleanse || ef.wall || ef.totem || ef.mirror || ef.reflect || ef.extraHits) {
      return ef.area ? 'ally' : 'self';
    }
    return 'self';
  };
  // Configuração absoluta de um efeito. Campeões antigos (sem `efv`) mantêm o
  // cálculo pelo multiplicador da habilidade; efeitos adicionados no editor
  // usam os números escolhidos pelo jogador.
  T.efCfg = (s, key) => {
    const meta = T.EFMETA[key];
    if (!meta) return { d: 0, p: 0, c: 100, legacy: false, attract: 50 };
    const def = T.efDefault(key);
    const raw = s && s.efv && s.efv[key];
    const extra = {
      mode: meta.mode ? (T.EFMODE[meta.mode] || {})[raw && raw.mode] ? raw.mode : Object.keys(T.EFMODE[meta.mode] || {})[0] : '',
      stat: raw && T.CMODS[raw.stat] ? raw.stat : '',
      base: Object.hasOwn(T.CMODS, raw && raw.base) ? raw.base : (Object.hasOwn(T.CMODS, s && s.base) ? s.base : 'atk'),
      attract: meta.attract == null ? undefined : Math.max(1, Math.min(100, Math.round(T.num(raw && raw.attract, def.attract == null ? 50 : def.attract))))
    };
    if (raw && typeof raw === 'object' &&
        (Object.hasOwn(raw, 'd') || Object.hasOwn(raw, 'p') || Object.hasOwn(raw, 'c'))) {
      const finite = (v, fallback) => {
        const n = +v;
        return Number.isFinite(n) ? n : fallback;
      };
      const d = raw.d == null ? def.d : finite(raw.d, def.d || 0);
      const p = raw.p == null ? def.p : finite(raw.p, def.p || 0);
      const c = raw.c == null ? 100 : finite(raw.c, 100);
      return Object.assign({ d, p, c, legacy: false }, extra);
    }
    const m = Math.max(0.5, Math.min(+(s && s.mult) || 1, 8));
    const scale = 0.7 + 0.3 * Math.min(m, 2.5);
    const e = T.EFX[key] || {};
    let d = e.dur ? e.dur * scale : 0;
    let p = def.p;
    if (key === 'burn' || key === 'poison' || key === 'bleed') p = (e.dmg || 0) * 100 * scale;
    else if (key === 'shield') { d = e.dur * m; p = (e.pct || 0) * 100 * m; }
    else if (key === 'heal') p = 25 * m;
    else if (key === 'push' || key === 'pull') p = m;
    else if (key === 'crit' || key === 'dodge') p = e.amount || p;
    else if (key === 'haste' || key === 'move') p = Math.round(((e.mult || 1) - 1) * 100);
    else if (key === 'drain') p = (e.pct || 0) * 100;
    else if (key === 'guard') p = Math.round((1 - (e.dr || 1)) * 100);
    else if (key === 'regen') p = (e.pct || 0) * 100 * m;
    else if (key === 'power') { d = e.dur * m; p = (e.pct || 0) * 100; }
    else if (key === 'curse' || key === 'slow' || key === 'rage') p = def.p;
    if (s && s.cat === 'debuff' && key === 'slow' && !s.efv) d = 3 * m;
    if (s && s.cat === 'buff' && key === 'power' && !s.efv) { d = 5 * m; p = 30; }
    return Object.assign({ d, p, c: 100, legacy: true }, extra);
  };
  T.efText = (key, cfg) => {
    const meta = T.EFMETA[key];
    if (!meta) return '';
    const c = cfg || T.efDefault(key);
    const d = (c.d || 0).toFixed(1);
    const p = Math.round(c.p || 0);
    const texts = {
      area: 'Atinge em área.',
      heal: `Cura ${p}% da vida máxima.`,
      push: `Empurra com força ${(c.p || 0).toFixed(1)}×.`,
      pull: `Puxa com força ${(c.p || 0).toFixed(1)}× em direção ao usuário.`,
      burn: `Queima por ${d}s: ${p}% do ataque por segundo.`,
      poison: `Envenena por ${d}s: ${p}% do ataque por segundo.`,
      bleed: `Sangra por ${d}s: ${p}% do ataque por segundo.`,
      curse: `Maldiz por ${d}s: +${p}% de dano recebido e cura pela metade.`,
      paralyze: `Paralisa por ${d}s.`,
      slow: `Deixa ${p}% mais lento por ${d}s.`,
      shield: `Escudo de ${p}% da vida por ${d}s.`,
      power: `+${p}% de ataque por ${d}s.`,
      crit: `+${p} pontos de crítico por ${d}s.`,
      haste: `+${p}% de velocidade de ataque por ${d}s.`,
      move: `+${p}% de movimento por ${d}s.`,
      dodge: `+${p} pontos de esquiva por ${d}s.`,
      drain: `Rouba ${p}% do dano causado por ${d}s.`,
      rage: `Fúria: +${p}% de dano e −10% de dano recebido por ${d}s.`,
      guard: `Reduz o dano recebido em ${p}% por ${d}s.`,
      regen: `Recupera ${p}% da vida por segundo por ${d}s.`,
      cleanse: 'Remove todos os efeitos negativos.',
      summon: `Gera ${p} criatura(s) aliada(s) no local do alvo.`,
      fire: `Fogo no cenário: raio ${p}, dura ${d}s.`,
      ice: `Gelo no cenário: raio ${p}, dura ${d}s.`,
      shock: `Choque no cenário: raio ${p}, dura ${d}s.`,
      gust: `Vento no cenário: raio ${p}, dura ${d}s.`,
      spike: `Espinhos no cenário: raio ${p}, dura ${d}s.`,
      hex: `Maldição local: raio ${p}, dura ${d}s.`,
      venom: `Veneno no cenário: raio ${p}, dura ${d}s.`,
      mire: `Atoleiro local: raio ${p}, dura ${d}s.`,
      siphon: `Dreno de vida: raio ${p}, dura ${d}s.`,
      vortex: `Vórtice de sucção: raio ${p}, puxa por ${d}s.`,
      wall: `Barreira: tamanho ${p}, dura ${d}s. Bloqueia movimento e projéteis. Atratividade ${Math.round(c.attract ?? 35)}.`,
      trap: `Armadilha: raio ${p}, armada por ${d}s. Explode ao pisar. Atratividade ${Math.round(c.attract ?? 45)}.`,
      totem: `Totem: raio ${p}, dura ${d}s. Efeito periódico na área. Atratividade ${Math.round(c.attract ?? 55)}.`,
      mirror: `Espelho: tamanho ${p}, dura ${d}s. Reflete projéteis de volta. Atratividade ${Math.round(c.attract ?? 35)}.`,
      pierce: p > 0 ? `Atravessa até ${p} inimigo(s); some em paredes.` : 'Atravessa inimigos sem limite; some em paredes.',
      bounce: `Ricocheteia em paredes até ${Math.round(c.p)} vez(es); some no inimigo.`,
      homing: `Projétil teleguiado com ${Math.round(c.p)}% de intensidade (alcance ${Math.round(c.d)}px).`,
      projPush: `Projétil empurra o alvo com força ${(c.p || 0).toFixed(1)}×.`,
      chain: `Salta entre ${Math.round(c.p)} inimigos em até ${Math.round(c.d)}px.`,
      shockChain: `Choque em ${c.mode === 'distancia' ? 'raio de ' + Math.round(c.p) + 'px' : Math.round(c.p) + ' inimigo(s)'}.`,
      rune: `Runa sob o alvo: raio ${Math.round(c.p)}, dispara em ${(c.d || 0).toFixed(1)}s.`,
      confuse: `Confunde o alvo por ${d}s: ele bate em si mesmo.`,
      mad: `Enlouquece o alvo por ${d}s: ele ataca os próprios aliados.`,
      critFx: `Crítico especial: ${T.EFMODE.critFx[c.mode] || 'dano'} com ${Math.round(c.p)}% de chance (${Math.round(c.d)}% de força).`,
      stun: `Atordoa por ${d}s.`,
      silence: `Silencia por ${d}s: sem habilidades.`,
      blind: `Cega por ${d}s: ${p}% de chance de errar ataques.`,
      root: `Enraíza por ${d}s: não pode se mover.`,
      fear: `Amedronta por ${d}s: o alvo foge.`,
      weak: `Enfraquece por ${d}s: -${p}% de dano causado.`,
      vuln: `Vulnerável por ${d}s: +${p}% de dano recebido.`,
      wound: `Ferida grave por ${d}s: -${p}% de cura recebida.`,
      sleep: `Dorme por ${d}s (acorda ao receber dano).`,
      armorBreak: `Quebra-armadura por ${d}s: -${p}% de defesa.`,
      atkSlow: `Lentidão de ataque por ${d}s: -${p}% de velocidade de ataque.`,
      reflect: `Reflete ${p}% do dano recebido por ${d}s.`,
      extraHits: c.mode === 'time'
        ? `+${Math.round(c.p)} golpe(s) extra(s) por ${d}s.`
        : `+${Math.round(c.p)} golpe(s) extra(s) no próximo ataque.`
    };
    const text = texts[key] || meta.desc;
    return c.c < 100 ? text + ` Chance: ${Math.round(c.c)}%.` : text;
  };

  T.ST = ['hp', 'atk', 'spd', 'dod', 'crit', 'obe'];
  T.UPMIN = 0;       // valores negativos desativados: não geram pontos extras
  T.UPMAX = 45;
  // "Modo livre" ignora o orçamento de pontos e eleva o teto percentual.
  T.isFreeBuild = c => !!(c && c.livre);
  // Campeões e criaturas convivem no elenco, mas só criaturas podem ser geradas
  // por habilidades. A classe viaja junto com a ficha salva.
  T.KINDS = { campeao: '🏆 Campeão', criatura: '👾 Criatura', chefe: '👑 Chefe' };
  T.isCreature = c => !!(c && (c.kind === 'criatura' || c.tipo === 'criatura'));
  T.isBoss = c => !!(c && c.kind === 'chefe');
  T.statCap = c => (T.isFreeBuild(c) ? 95 : 76);
  T.SL = {
    hp: '❤️ Vida', atk: '⚔️ Ataque', spd: '👟 Velocidade',
    dod: '💨 Esquiva', crit: '💥 Crítico', obe: '🎯 Obediência'
  };

  // Limites usados ao criar habilidades. São amplos de propósito: o editor
  // deixa mexer em tempo, multiplicador, alcance, raio e velocidade livremente.
  T.SKILL_RANGE = {
    multMin: 0, multMax: 8,
    cdMin: 1, cdMax: 60,
    rngMin: 20, rngMax: 600,
    pspdMin: 60, pspdMax: 900,
    radMin: 20, radMax: 300,
    psizeMin: 0.3, psizeMax: 4,
    // Número de golpes sem teto: qualquer inteiro positivo é aceito. `Infinity`
    // aqui significa "sem máximo" — a interface não escreve um atributo max.
    hitsMin: 1, hitsMax: Infinity,
    gapMin: 0.1, gapMax: 2
  };

  // Três níveis fixos de habilidade por campeão.
  T.TIERS = ['normal', 'media', 'ultimate'];
  T.TIER = {
    normal: { n: 'Normal', icon: '◆', mult: 1.6, multMax: T.SKILL_RANGE.multMax, cd: 6, cdMin: T.SKILL_RANGE.cdMin, cdMax: T.SKILL_RANGE.cdMax, color: '#60a5fa' },
    media: { n: 'Média', icon: '◆◆', mult: 2.0, multMax: T.SKILL_RANGE.multMax, cd: 9, cdMin: T.SKILL_RANGE.cdMin, cdMax: T.SKILL_RANGE.cdMax, color: '#c084fc' },
    ultimate: { n: 'Ultimate', icon: '★', mult: 2.6, multMax: T.SKILL_RANGE.multMax, cd: 16, cdMin: T.SKILL_RANGE.cdMin, cdMax: T.SKILL_RANGE.cdMax, color: '#fbbf24' }
  };

  T.PN = {
    corajosa: '🦁 Corajosa', medrosa: '🐢 Medrosa', sadico: '😈 Sádica',
    masoquista: '😖 Masoquista', furiosa: '🔥 Furiosa', cautelosa: '🧐 Cautelosa',
    leal: '🫶 Leal', impulsiva: '⚡ Impulsiva', orgulhosa: '👑 Orgulhosa',
    estrategista: '🧠 Estrategista', mesquinho: '🤑 Mesquinha',
    vingativa: '🗡️ Vingativa', sanguinaria: '🩸 Sanguinária',
    teimosa: '🪨 Teimosa', sortuda: '🍀 Sortuda', protetora: '🛡️ Protetora',
    mimada: '💅 Mimada'
  };

  T.PD = {
    corajosa: '🦁 <b>Corajosa</b>: nunca recua e luta até o fim.',
    medrosa: '🐢 <b>Medrosa</b>: abaixo de 35% de vida recua sozinha; ataca um pouco mais devagar, mas corre mais.',
    sadico: '😈 <b>Sádica</b>: persegue o inimigo com menos vida e causa +18% de dano em alvos feridos. Recua abaixo de 22% de vida.',
    masoquista: '😖 <b>Masoquista</b>: gosta de apanhar — recebe 12% menos dano e ganha fúria (+20% de ataque) ao ser atingida. Nunca recua.',
    furiosa: '🔥 <b>Furiosa</b>: quanto menos vida tem, mais dano causa (até +30%). Nunca recua.',
    cautelosa: '🧐 <b>Cautelosa</b>: mantém distância, recebe 6% menos dano e recua abaixo de 30% de vida.',
    leal: '🫶 <b>Leal</b>: fica perto dos aliados feridos, recebe +15% de cura e nunca abandona o time.',
    impulsiva: '⚡ <b>Impulsiva</b>: ataca 20% mais rápido, mas recebe +10% de dano e obedece um pouco menos.',
    orgulhosa: '👑 <b>Orgulhosa</b>: causa +8% de dano, mas desobedece mais às ordens.',
    estrategista: '🧠 <b>Estrategista</b>: escolhe melhor os alvos e tem +6% de crítico.',
    mesquinho: '🤑 <b>Mesquinha</b>: é atraída pelas caixas de bônus e corre mais para pegá-las; ganha +25% de efeito das caixas.',
    vingativa: '🗡️ <b>Vingativa</b>: guarda quem a atingiu por último e causa +20% de dano nesse alvo.',
    sanguinaria: '🩸 <b>Sanguinária</b>: recupera 18% do dano que causa e ataca mais forte alvos feridos.',
    teimosa: '🪨 <b>Teimosa</b>: resiste 50% a paralisia e lentidão, tem +10% de obediência e recebe 5% menos dano.',
    sortuda: '🍀 <b>Sortuda</b>: +8% de esquiva, +8% de crítico e efeitos de caixa 25% melhores.',
    protetora: '🛡️ <b>Protetora</b>: aliados a até 90 de distância recebem 10% menos dano; protege os feridos.',
    mimada: '💅 <b>Mimada</b>: causa +12% de dano, mas obedece bem menos e cura 20% menos.'
  };

  // Modificadores usados pelo motor de batalha.
  // dr < 1 reduz o dano recebido; dmg é multiplicador de dano causado;
  // flee é a fração de vida em que a unidade recua sozinha.
  T.PI = {
    corajosa: {},
    medrosa: { flee: 0.35, dmg: 0.95, atkSpeed: 0.9, move: 1.15 },
    sadico: { flee: 0.22, aggro: 'weak', bonusVsHurt: 1.18 },
    masoquista: { dr: 0.88, rage: true },
    furiosa: { dmgLow: 1.30 },
    cautelosa: { flee: 0.30, dr: 0.94, keepAway: true },
    leal: { healBonus: 1.15, aggro: 'protect' },
    impulsiva: { atkSpeed: 1.20, dr: 1.10, obe: -8 },
    orgulhosa: { dmg: 1.08, obe: -10 },
    estrategista: { dmg: 1.03, crit: 6, smart: true },
    mesquinho: { greed: true, boxBonus: 1.25, move: 1.12 },
    vingativa: { vengeful: true, dmg: 1.05 },
    sanguinaria: { lifesteal: 0.18, bonusVsHurt: 1.12, aggro: 'weak' },
    teimosa: { controlResist: 0.5, obe: 10, dr: 0.95 },
    sortuda: { dod: 8, crit: 8, boxBonus: 1.25 },
    protetora: { allyDr: 0.90, aggro: 'protect' },
    mimada: { dmg: 1.12, healBonus: 0.8, obe: -14 }
  };

  // Indicadores de status (ícone, nome, cor).
  T.STAT = {
    burn: ['🔥', 'Chamas', '#fb923c'],
    poison: ['☠️', 'Veneno', '#a3e635'],
    bleed: ['🩸', 'Sangramento', '#f87171'],
    curse: ['🌑', 'Maldição', '#a855f7'],
    para: ['⚡', 'Paralisia', '#facc15'],
    slow: ['🐌', 'Lentidão', '#c4b5fd'],
    shield: ['🛡️', 'Escudo', '#38bdf8'],
    rage: ['😤', 'Fúria', '#fb7185'],
    buff: ['✨', 'Buff', '#38bdf8'],
    crit: ['🎯', 'Crítico', '#fde047'],
    haste: ['⚡', 'Velocidade', '#facc15'],
    move: ['👟', 'Movimento', '#7dd3c0'],
    dodge: ['💨', 'Esquiva', '#93c5fd'],
    drain: ['🩸', 'Roubo de vida', '#fb7185'],
    guard: ['🔰', 'Guarda', '#38bdf8'],
    power: ['💥', 'Impulso', '#38bdf8'],
    regen: ['💚', 'Regeneração', '#86efac'],
    cleanse: ['✨', 'Purificação', '#c4b5fd'],
    confuse: ['😵', 'Confusão', '#f0abfc'],
    mad: ['🤪', 'Loucura', '#f472b6'],
    stun: ['💫', 'Atordoado', '#fde68a'],
    silence: ['🔇', 'Silêncio', '#94a3b8'],
    blind: ['🙈', 'Cegueira', '#64748b'],
    root: ['🌿', 'Enraizamento', '#65a30d'],
    fear: ['😱', 'Medo', '#c084fc'],
    weak: ['🥀', 'Fraqueza', '#fda4af'],
    vuln: ['💔', 'Vulnerável', '#fb7185'],
    wound: ['🩹', 'Ferida grave', '#dc2626'],
    sleep: ['💤', 'Sono', '#818cf8'],
    armorBreak: ['🪓', 'Quebra-armadura', '#f59e0b'],
    atkSlow: ['🐢', 'Lentidão de ataque', '#a78bfa'],
    reflect: ['🪞', 'Reflexo', '#67e8f9'],
    extraHits: ['➕', 'Golpes extras', '#fbbf24']
  };
  T.ORD = {
    def: '🛡 Defender', ret: '↩ Recuar', atk: '⚔ Atacar',
    fin: '⏳ Finalizar', foc: '📍 Focar', stun: '💫 Atordoado'
  };

  // Ajustes de balanceamento centralizados.
  T.BAL = {
    pace: 1,            // ritmo geral da simulação (1 = normal)
    hpBase: 100,        // vida base (padrão)
    hpPer: 10,          // vida por ponto de atributo
    atkBase: 1,         // ataque base
    atkPer: 1,          // ataque por ponto de atributo
    moveBase: 48,       // velocidade de movimento base (px/s)
    moveSpd: 0.95,      // velocidade por ponto de velocidade
    pushBase: 420,      // força base de empurrão
    skillWindup: 0.42,  // pausa antes de uma habilidade acontecer
    damageCap: 5,       // multiplicador máximo de dano de um golpe
    dotTick: 0.5,       // intervalo entre pulos de dano contínuo
    shrinkStart: 20,    // segundos até a arena começar a fechar
    shrinkRate: 3.0,    // unidades por segundo
    reopenDelay: 10,    // segundos fechada antes de reabrir
    reopenRate: 1.8,    // unidades por segundo ao reabrir
    minRadius: 101,     // raio mínimo (75 × 1.35, acompanha a arena maior)
    collapseDps: 10,    // dano por segundo na parede/colapso (base; aumenta a cada ciclo)
    arenaBase: 210,     // raio com poucos campeões
    arenaPer: 18,       // raio adicional por campeão
    arenaMax: 380,      // raio máximo (antes do multiplicador de cenário)
    arenaScale: 1.35,   // arena 35% maior em todos os modos
    prepTime: 15,       // segundos de posicionamento antes da luta
    boxEvery: 6,        // intervalo médio entre caixas de bônus
    boxMax: 5,          // caixas simultâneas
    boxLife: 18,        // duração de uma caixa
    dprMax: 2,          // limite de devicePixelRatio para performance
    hudHz: 10,          // atualizações do HUD por segundo
    nerfPer: 0.025,     // penalidade por ponto negativo, só no próprio atributo
    nerfMax: 0.60,      // teto da penalidade em um único atributo
    creaturePower: 0.5, // criaturas têm no máximo metade da força de um comum
    summonMax: 8,       // teto de criaturas geradas por equipe (anti-travamento)
    fieldMax: 14,       // teto de zonas de cenário simultâneas
    objectMax: 10,      // teto de objetos criados por habilidade
    camZoom: 1.28       // aproximação quando a câmera segue o campeão
  };

  // Zoom manual da arena durante a batalha. O ajuste é multiplicado pela escala
  // que enquadra a arena, então 1 = tudo visível, >1 = aproximado.
  T.CAM_ZOOM = { min: 0.75, max: 2.4, step: 0.12, focus: 1.16, panSlack: 28 };

  // E-mail do dono. A verificação real também vive nas regras do Firestore
  // (firestore.rules) — aqui só controlamos o que a interface mostra.
  T.OWNER_EMAILS = ['sanunguer3@gmail.com'];
  T.isAdminEmail = email => T.OWNER_EMAILS.includes(String(email || '').trim().toLowerCase());

  // Sobrevivência: criaturas fracas aparecem por tempo, campeões fortes viram
  // "minibosses" e ficam mais comuns quanto mais tempo passa.
  T.SURVIVAL = {
    spawnStart: 3.0,     // primeiro reforço depois que a luta começa
    spawnMin: 0.7,       // intervalo mínimo entre spawns
    spawnRamp: 95,       // segundos para o intervalo encurtar bastante
    jitter: 0.35,        // variação aleatória do intervalo
    maxFoes: 16,         // teto de inimigos vivos ao mesmo tempo
    champFirst: 24,      // primeiro campeão forte garantido
    champEvery: 26,      // campeões fortes garantidos a partir daí
    champChanceMax: 0.30 // chance extra por spawn no fim da curva
  };

  // Roguelike do Infinito: inimigos fracos no começo, escalam devagar, deixam
  // energia que vira XP da run. A cada nível, o jogador escolhe uma melhoria.
  T.INFINITE = {
    // Calamidade: inimigos fracos, mas a arena não fica vazia.
    spawnStart: 1.1,
    spawnMin: 0.35,
    spawnRamp: 70,
    jitter: 0.2,
    maxFoes: 16,
    baseHp: 0.28,
    baseAtk: 0.28,
    scalePerMin: 0.03,
    scaleMax: 2.0,
    eliteEvery: 28,
    bossEvery: 75,
    bossHp: 2.2,
    bossAtk: 1.25,
    energyMin: 8,
    energyMax: 14,
    bossEnergy: 90,
    xpBase: 45,
    xpGrowth: 28
  };

  T.INFINITE_UPGRADES = [
    { id: 'atk', icon: '⚔️', n: 'Lâmina Afiada', desc: '+6% dano de ataque.', max: 5, apply: m => { m.atk += 0.06; } },
    { id: 'hp', icon: '❤️', n: 'Coração de Aço', desc: '+8% vida máxima e cura 8%.', max: 5, apply: m => { m.hp += 0.08; m.healPct += 0.08; } },
    { id: 'spd', icon: '💨', n: 'Passos Leves', desc: '+5% velocidade de movimento.', max: 4, apply: m => { m.spd += 0.05; } },
    { id: 'crit', icon: '💥', n: 'Olho Crítico', desc: '+3% chance de crítico.', max: 4, apply: m => { m.crit += 3; } },
    { id: 'dod', icon: '🌀', n: 'Reflexos', desc: '+3% esquiva.', max: 4, apply: m => { m.dod += 3; } },
    { id: 'cdr', icon: '⏱️', n: 'Recarga Rápida', desc: '-4% recarga das habilidades.', max: 4, apply: m => { m.cdr += 0.04; } },
    { id: 'vamp', icon: '🩸', n: 'Vampirismo', desc: '+2% roubo de vida.', max: 4, apply: m => { m.vamp += 0.02; } },
    { id: 'shield', icon: '🛡️', n: 'Escudo de Batalha', desc: 'Ganha 10 de escudo ao derrotar inimigo.', max: 3, apply: m => { m.shieldKill += 10; } },
    { id: 'energy', icon: '✨', n: 'Coletor de Energia', desc: '+10% energia ganha.', max: 4, apply: m => { m.energy += 0.10; } },
    { id: 'regen', icon: '🌿', n: 'Regeneração', desc: 'Recupera 0,5% da vida máxima a cada 3s.', max: 3, apply: m => { m.regen += 0.005; } },
    { id: 'area', icon: '💣', n: 'Impacto Amplo', desc: '+8% área/alcance das habilidades.', max: 3, apply: m => { m.area += 0.08; } },
    { id: 'thorns', icon: '🌵', n: 'Espinhos', desc: 'Reflete 5% do dano recebido.', max: 3, apply: m => { m.thorns += 0.05; } },
    { id: 'pierce', icon: '🏹', n: 'Chumbo Rompedor', desc: '+1 penetração nos projéteis.', max: 3, apply: m => { m.projPierce += 1; } },
    { id: 'bounce', icon: '🔁', n: 'Ricochete Mágico', desc: '+1 quique nos projéteis.', max: 2, apply: m => { m.projBounce += 1; } },
    { id: 'chain', icon: '⚡', n: 'Corrente Arcana', desc: '+1 salto nos projéteis e +30 de alcance.', max: 2, apply: m => { m.projChain += 1; m.projChainRadius += 30; } },
    { id: 'homing', icon: '🎯', n: 'Mira Guiada', desc: '+15% de perseguição e +60 de alcance nos projéteis.', max: 3, apply: m => { m.projHoming += 0.15; m.projHomingRange += 60; } },
    { id: 'velocity', icon: '🚀', n: 'Pólvora Arcana', desc: '+12% na velocidade dos projéteis.', max: 3, apply: m => { m.projSpeed += 0.12; } },
    { id: 'execute', icon: '🩸', n: 'Sentença de Sangue', desc: '+8% de dano e +2% de crítico contra alvos com menos de 50% de vida.', max: 3, apply: m => { m.execBonus += 0.08; m.execCrit += 2; } },
    { id: 'fury', icon: '😤', n: 'Fúria do Ferido', desc: '+10% de dano quanto menos vida você tiver.', max: 3, apply: m => { m.huntBonus += 0.10; } },
    { id: 'siphon', icon: '🧪', n: 'Sifão Vital', desc: '+1,5% de roubo de vida e +0,3% de regeneração.', max: 3, apply: m => { m.vamp += 0.015; m.regen += 0.003; } },
    { id: 'ward', icon: '🔮', n: 'Guarda Encantada', desc: '+6 de escudo ao abater e +2% de esquiva.', max: 3, apply: m => { m.shieldKill += 6; m.dod += 2; } },
    { id: 'grimoire', icon: '📖', n: 'Grimório Aberto', desc: '-6% de recarga e +6% de área/alcance.', max: 3, apply: m => { m.cdr += 0.06; m.area += 0.06; } },
    { id: 'vitality', icon: '💚', n: 'Vitalidade Arcana', desc: '+10% de vida, +2% de esquiva e cura 6%.', max: 3, apply: m => { m.hp += 0.10; m.dod += 2; m.healPct += 0.06; } },
    { id: 'focus', icon: '👁️', n: 'Foco do Caçador', desc: '+4% de crítico e +4% de dano.', max: 4, apply: m => { m.crit += 4; m.atk += 0.04; } }
  ];

  // Batalha de chefe: chefe grande no centro, evolui a cada vitória do jogador.
  T.BOSS = {
    baseHp: 1000,
    hpPerEvo: 120,
    atkPerEvo: 0.03,
    spdPerEvo: 0.01,
    moveDelay: 20,
    moveHpPct: 0.20,
    powerStepPct: 0.20,
    powerAtk: 0.06,
    powerSpd: 0.04,
    maxEvo: 20,
    startSkills: 2,
    maxSkills: 8,
    // Tamanho visual/corporal em uma única fonte (evita chefe gigante com
    // área de toque pequena e escalas diferentes entre preview e batalha).
    soloScale: 1.9,
    miniScale: 1.55,
    soloR: 38,
    miniR: 34
  };

  // Recompensas dos modos dentro da história. Sobrevivência dá pouco e sempre;
  // infinito é roguelike: recompensa por tempo, abates, nível e chefes.
  T.HIST_REWARD = {
    sobrevivencia: { coinSec: 8, xpSec: 10, coinKill: 1, xpKill: 1 },
    infinito: {
      coinBase: 18, coinRound: 10, coinWin: 2,
      xpBase: 10, xpRound: 5,
      lossCoinRound: 6, lossXpRound: 3,
      scaleBase: 0.10, scaleMax: 3.0,
      coinSec: 10, xpSec: 12, coinKill: 1, xpKill: 1, coinLevel: 6, xpLevel: 4, coinBoss: 30, xpBoss: 20
    }
  };

  // Arquétipos básicos da sobrevivência. São criaturas, não campeões: não
  // sofrem nerf por pontos e T.mk aplica CREATURE_POWER (no máximo metade de
  // um campeão comum). Por isso todos os atributos aqui são não negativos.
  T.SURV_MOBS = {
    zumbi: {
      n: 'Zumbi', kind: 'criatura', t: 'terra', f: 'lutador', r: 'comum', tag: 'tank', p: 'teimosa',
      up: { hp: 2, atk: 0, spd: 0, dod: 0, crit: 0, obe: 5 }
    },
    demonio: {
      n: 'Demônio', kind: 'criatura', t: 'trevas', f: 'maldoso', r: 'comum', tag: 'dps', p: 'sanguinária',
      up: { hp: 0, atk: 0, spd: 2, dod: 0, crit: 2, obe: 2 }
    },
    criatura: {
      n: 'Criatura', kind: 'criatura', t: 'neutro', f: 'fera', r: 'comum', tag: 'dps', p: 'medrosa',
      up: { hp: 0, atk: 0, spd: 3, dod: 0, crit: 0, obe: 5 }
    }
  };

  // Variantes "shiny": cada campeão sorteado tem uma chance pequena de nascer
  // com um filtro de cor diferente. As chances são independentes e somam 8,1%.
  T.SHINY = {
    prata:   { p: 0.02,  n: 'Prata',    icon: '🥈', col: '#e5e7eb',
               filter: 'grayscale(1) brightness(1.35) contrast(1.05)' },
    dourado: { p: 0.01,  n: 'Dourado',  icon: '🥇', col: '#fbbf24',
               filter: 'sepia(1) saturate(3) hue-rotate(-12deg) brightness(1.07)' },
    rgb:     { p: 0.001, n: 'Colorido', icon: '🌈', col: '#f472b6', dynamic: true },
    cor:     { p: 0.05,  n: 'Aleatório', icon: '🎨', col: '#c084fc', dynamic: true },
    aleatoria: { p: 0,   n: 'Aleatória', icon: '🎲', col: '#94a3b8', dynamic: true }
  };

  // Sorteia a variante de um campeão. Se o jogador "tem" um shiny (c.shiny),
  // ele sempre aparece com aquela cor — o resto é roleta por unidade.
  T.rollShiny = c => {
    if (c && Object.hasOwn(T.SHINY, c.shiny)) {
      return { k: c.shiny, hue: Math.floor(Math.random() * 360) };
    }
    // Ordem do mais raro para o mais comum: o primeiro limiar que cair vale.
    const r = Math.random();
    let acc = 0;
    for (const k of ['rgb', 'dourado', 'prata', 'cor']) {
      acc += T.SHINY[k].p;
      if (r < acc) return { k, hue: Math.floor(Math.random() * 360) };
    }
    return null;
  };

  // Modos de jogo.
  T.MODES = {
    historia: '📖 História',
    classico: '⚔️ Clássico',
    infinito: '♾️ Calamidade',
    sobrevivencia: '🧟 Sobrevivência'
  };

  // Níveis de dificuldade da IA.
  T.AI_LEVELS = {
    facil: {
      n: 'Fácil', icon: '🌱', hp: 0.85, atk: 0.85, crit: -3, dodge: -2,
      cast: 1.35, orderChance: 0.15, noise: 34, smart: 0.35, reaction: 1.35
    },
    normal: {
      n: 'Normal', icon: '⚖️', hp: 1, atk: 1, crit: 0, dodge: 0,
      cast: 1, orderChance: 0.5, noise: 12, smart: 0.7, reaction: 1
    },
    dificil: {
      n: 'Difícil', icon: '🔥', hp: 1.08, atk: 1.08, crit: 4, dodge: 2,
      cast: 0.8, orderChance: 0.85, noise: 4, smart: 0.9, reaction: 0.72
    },
    brutal: {
      n: 'Brutal', icon: '💀', hp: 1.16, atk: 1.16, crit: 7, dodge: 4,
      cast: 0.65, orderChance: 1, noise: 0, smart: 1, reaction: 0.5
    }
  };

  // Arenas temáticas. Cada uma muda o piso, a parede e cria pequenas zonas
  // de perigo que combinam com o tema.
  T.ARENAS = [
    { id: 'terra', n: 'Terra Antiga', icon: '🪨', floor: '#7f8a79', floor2: '#4a5448', wall: '#a39b8b', accent: '#6ee7a0', hazard: 'none', hz: '—' },
    { id: 'fogo', n: 'Forja Ardente', icon: '🔥', floor: '#7a3a28', floor2: '#351711', wall: '#f97316', accent: '#fb923c', hazard: 'burn', hz: 'chamas' },
    { id: 'gelo', n: 'Geleira Eterna', icon: '❄️', floor: '#7c9fb5', floor2: '#334b5c', wall: '#bae6fd', accent: '#7dd3fc', hazard: 'slow', hz: 'lentidão' },
    { id: 'raio', n: 'Campo de Raios', icon: '⚡', floor: '#6b5b2a', floor2: '#2b2614', wall: '#facc15', accent: '#fde047', hazard: 'shock', hz: 'choque' },
    { id: 'vento', n: 'Pico dos Ventos', icon: '🌪️', floor: '#5f7f74', floor2: '#2e433d', wall: '#7dd3c0', accent: '#5eead4', hazard: 'gust', hz: 'rajadas' },
    { id: 'espinhos', n: 'Fosso de Espinhos', icon: '🌵', floor: '#6b5b45', floor2: '#30281f', wall: '#d6b26a', accent: '#a3e635', hazard: 'spike', hz: 'espinhos' },
    { id: 'maldicto', n: 'Círculo Maledito', icon: '🌑', floor: '#3d2b52', floor2: '#1a1128', wall: '#a855f7', accent: '#c084fc', hazard: 'curse', hz: 'maldição local' },
    { id: 'pestilento', n: 'Pântano Pestilento', icon: '☠️', floor: '#3d4a25', floor2: '#1d2512', wall: '#a3e635', accent: '#bef264', hazard: 'poison', hz: 'veneno' },
    { id: 'lodaçal', n: 'Lodaçal Profundo', icon: '🕳️', floor: '#4a4034', floor2: '#241f18', wall: '#a8a29e', accent: '#d6d3d1', hazard: 'mire', hz: 'atoleiro' },
    { id: 'sangue', n: 'Altar de Sangue', icon: '🩸', floor: '#5a1f24', floor2: '#2a0d10', wall: '#f43f5e', accent: '#fb7185', hazard: 'siphon', hz: 'dreno de vida' }
  ];

  // Caixas de bônus que aparecem na arena.
  T.BOXES = {
    heal: { n: 'Cura', icon: '💚', col: '#86efac', desc: 'recupera 22% da vida' },
    shield: { n: 'Escudo', icon: '🛡️', col: '#38bdf8', desc: 'ganha escudo por 8s' },
    fury: { n: 'Fúria', icon: '😤', col: '#fb7185', desc: '+20% de dano por 8s' },
    bless: { n: 'Bênção', icon: '✨', col: '#c4b5fd', desc: '+30% de ataque e velocidade por 8s' },
    luck: { n: 'Sorte', icon: '🍀', col: '#fde047', desc: '+8% de crítico nesta luta' }
  };

  const skill = (n, cat, mode, ef, mult, cd, extra) => Object.assign({
    n, cat, mode, ef, mult, cd,
    base: 'atk', // atributo base do dano
    rng: 150, pspd: 230, rad: 65, psize: 1,
    hits: 1, gap: 0.4, // ataques podem repetir o golpe antes da recarga
    castSprite: '', // troca o boneco enquanto o golpe é preparado/desferido
    sprite: ''      // imagem do projétil ( habilidades 'proj' )
  }, extra || {});

  // Habilidade padrão de um slot (normal/média/ultimate), usada para migrar
  // campeões antigos e completar os três slots.
  T.mkSkill = (tier, c) => {
    const key = T.TIER[tier] ? tier : 'normal';
    const tag = (c && c.tag) || 'dps';
    const tierInfo = T.TIER[key];
    if (tag === 'suporte' || tag === 'curandeiro') {
      if (key === 'normal') return skill('Pulso', 'dano', 'contato', { area: 1 }, 1.3, 5, { rad: 70 });
      if (key === 'media') return skill('Bênção', 'outro', '', { heal: 1 }, 1.1, 9, { rad: 70 });
      return skill('Aurora', 'outro', '', { heal: 1, area: 1, shield: 1 }, 1.6, 16, { rad: 85 });
    }
    if (tag === 'tank' || tag === 'bruiser') {
      if (key === 'normal') return skill('Tapa', 'dano', 'contato', { push: 1 }, 1.3, 5, { rad: 65 });
      if (key === 'media') return skill('Muralha', 'buff', '', { shield: 1, power: 1 }, 1.0, 9, { rad: 70 });
      return skill('Terremoto', 'dano', 'contato', { area: 1, push: 1 }, 2.4, 16, { rad: 90 });
    }
    if (key === 'normal') return skill('Golpe', 'dano', 'contato', { area: 1 }, tierInfo.mult, 6, { rad: 70 });
    if (key === 'media') return skill('Investida', 'dano', 'proj', {}, tierInfo.mult, 9, { rng: 180, pspd: 260 });
    return skill('Ímpeto', 'dano', 'proj', { area: 1 }, tierInfo.mult, 16, { rng: 190, pspd: 300, rad: 85 });
  };

  T.defaultSkills = c => T.TIERS.map(t => T.mkSkill(t, c));

  T.clampSkill = s => {
    if (!s || typeof s !== 'object') return s;
    const ti = T.TIER[s.tier] || T.TIER.normal;
    s.n = String(s.n || ti.n);
    const R = T.SKILL_RANGE;
    s.cat = Object.hasOwn(T.SCAT, s.cat) ? s.cat : 'dano';
    const isDmg = s.cat === 'dano';
    // Dano "indefinido" (vazio, NaN ou infinito) não vira dano básico: é zero.
    const rawMult = s.mult;
    s.mult = rawMult == null || !Number.isFinite(+rawMult)
      ? (isDmg ? 0 : ti.mult)
      : T.clamp(+rawMult, R.multMin, R.multMax);
    s.cd = T.clamp(s.cd == null ? ti.cd : s.cd, R.cdMin, R.cdMax);
    s.rng = T.clamp(s.rng == null ? 150 : s.rng, R.rngMin, R.rngMax);
    s.pspd = T.clamp(s.pspd == null ? 230 : s.pspd, R.pspdMin, R.pspdMax);
    s.rad = T.clamp(s.rad == null ? 60 : s.rad, R.radMin, R.radMax);
    s.psize = T.clamp(s.psize == null ? 1 : s.psize, R.psizeMin, R.psizeMax);
    s.mode = Object.hasOwn(T.SMODE, s.mode) ? s.mode : '';
    s.base = Object.hasOwn(T.CMODS, s.base) ? s.base : 'atk';
    // Buff/debuff não têm projétil nem alcance: funcionam no alvo escolhido.
    if (s.cat === 'buff' || s.cat === 'debuff') s.mode = '';
    // Sequência só existe em ataques. Fora deles o multiplicador da habilidade
    // não participa do efeito: cada efeito tem sua própria força em `efv`.
    const rawHits = s.hits;
    s.hits = isDmg
      ? (rawHits == null || !Number.isFinite(+rawHits)
        ? R.hitsMin : Math.max(R.hitsMin, Math.round(+rawHits)))
      : 1;
    s.gap = isDmg
      ? T.clamp(s.gap == null ? 0.4 : s.gap, R.gapMin, R.gapMax)
      : 0.4;
    s.alvo = Object.hasOwn(T.SALVO, s.alvo) ? s.alvo : T.inferAlvo(s);
    s.ef = s.ef && typeof s.ef === 'object' ? s.ef : {};
    Object.keys(s.ef).forEach(k => { if (!Object.hasOwn(T.EFN, k)) delete s.ef[k]; });
    const rawEfv = s.efv && typeof s.efv === 'object' ? s.efv : {};
    s.efv = {};
    Object.keys(T.EFN).forEach(k => {
      if (!s.ef[k]) return;
      const meta = T.EFMETA[k];
      const given = rawEfv[k];
      const hasCustom = given && typeof given === 'object' &&
        (Object.hasOwn(given, 'd') || Object.hasOwn(given, 'p') || Object.hasOwn(given, 'c') ||
         Object.hasOwn(given, 'base') || Object.hasOwn(given, 'mode') || Object.hasOwn(given, 'stat'));
      if (!hasCustom) return;
      const cfg = T.efCfg({ ef: s.ef, efv: rawEfv, mult: s.mult, cat: s.cat, base: s.base }, k);
      const finite = (v, fallback) => {
        const n = +v;
        return Number.isFinite(n) ? n : fallback;
      };
      const out = {
        d: finite(cfg.d, 0),
        p: finite(cfg.p, 0),
        c: finite(cfg.c, 100)
      };
      if (meta.mode && T.EFMODE[meta.mode] && Object.hasOwn(T.EFMODE[meta.mode], cfg.mode)) {
        out.mode = cfg.mode;
      }
      if (cfg.stat && T.CMODS[cfg.stat]) out.stat = cfg.stat;
      if (T.CMODS[cfg.base]) out.base = cfg.base;
      s.efv[k] = out;
    });
    // Sem configuração explícita, mantém o fallback dos campeões antigos.
    if (!Object.keys(s.efv).length) delete s.efv;
    s.castSprite = typeof s.castSprite === 'string' ? s.castSprite : '';
    s.sprite = typeof s.sprite === 'string' ? s.sprite : '';
    return s;
  };

  // O roster seed é carregado por js/seed-roster.js (64 campeões, 1 por tipo×função).
  // Ele preenche DEFAULT_RO/BANK; state.js mescla no elenco sem sobrescrever saves.
  T.DEFAULT_RO = [];
  T.BANK = T.DEFAULT_RO;

  // Antigos campeões padrão ficam bloqueados em saves e na nuvem.
  T.LEGACY_NAMES = ['Brasa', 'Maré', 'Pedrão', 'Zéfiro', 'Fulgor', 'Lúmen', 'Sombra', 'Névoa', 'Lava'];

  // Migração de habilidades no formato antigo (sk: 'area' etc).
  T.KM = {
    area: { cat: 'dano', mode: 'contato', ef: { area: 1 }, rad: 65, mult: 1.8, rng: 150, pspd: 230, cd: 7 },
    heal: { cat: 'outro', mode: '', ef: { heal: 1 }, mult: 1, rng: 150, pspd: 230, rad: 60, cd: 9 },
    push: { cat: 'dano', mode: 'contato', ef: { push: 1 }, rad: 45, mult: 1.2, rng: 150, pspd: 230, cd: 6 },
    proj: { cat: 'dano', mode: 'proj', ef: {}, mult: 1.5, rng: 150, pspd: 230, rad: 60, cd: 6 }
  };

  T.lvlOf = c => T.clamp(Math.floor(T.num(c && c.lvl, 1)), 1, T.LVLMAX);

  T.xpNeed = lvl => {
    const n = T.clamp(Math.floor(T.num(lvl, 1)), 1, T.LVLMAX);
    return n >= T.LVLMAX ? 0 : 50 * n;
  };

  T.pointsFor = c => {
    const r = (c && c.r) || 'comum';
    const lvl = T.lvlOf(c);
    const bonus = T.LVLBONUS[r] || T.LVLBONUS.comum;
    let extra = 0;
    for (let i = 0; i < lvl - 1; i++) extra += bonus[i] || 0;
    return (T.LV[r] || T.LV.comum) + extra;
  };

  T.levelInfo = c => {
    const lvl = T.lvlOf(c);
    const need = T.xpNeed(lvl);
    return {
      lvl,
      xp: Math.max(0, Math.floor(T.num(c && c.xp, 0))),
      need,
      points: T.pointsFor(c),
      max: need === 0
    };
  };

  // Nível/XP: no modo história as vitórias concedem XP; os demais modos não.
  T.addXp = (c, amount) => {
    if (!c) return null;
    c.lvl = T.lvlOf(c);
    c.xp = Math.max(0, Math.floor(T.num(c.xp, 0)));
    c.xp += Math.max(0, Math.floor(T.num(amount, 0)));
    let levels = 0;
    while (c.lvl < T.LVLMAX && c.xp >= T.xpNeed(c.lvl)) {
      c.xp -= T.xpNeed(c.lvl);
      c.lvl++;
      levels++;
    }
    if (c.lvl >= T.LVLMAX) c.xp = 0;
    return Object.assign({ levels }, T.levelInfo(c));
  };

  T.free = c => T.pointsFor(c) - T.ST.reduce((sum, k) => sum + ((c && c.up[k]) || 0), 0);

  // Atributos negativos devolvem pontos, mas não são grátis: a penalidade fica
  // restrita ao próprio atributo. Crítico negativo reduz só a chance de crítico;
  // vida negativa reduz só a vida; e assim por diante.
  T.negStats = c => {
    const up = (c && c.up) || {};
    return T.ST.filter(k => (up[k] || 0) < 0).map(k => ({ k, v: up[k] }));
  };

  T.nerf = c => {
    const zero = () => {
      const pct = {}, mult = {};
      T.ST.forEach(k => { pct[k] = 0; mult[k] = 1; });
      return { pct, mult };
    };
    // Criaturas não são campeões: elas não entram no orçamento de pontos e não
    // recebem o nerf por pontos. O equilíbrio delas vem de CREATURE_POWER.
    if (T.isCreature(c)) {
      const z = zero();
      return { list: [], total: 0, pct: z.pct, mult: z.mult, label: '' };
    }
    const list = T.negStats(c);
    const total = list.reduce((s, x) => s - x.v, 0);
    const { pct, mult } = zero();
    const fmt = v => Math.round(v * 1000) / 10;
    const parts = [];
    list.forEach(x => {
      const penalty = Math.min(T.BAL.nerfMax, -x.v * T.BAL.nerfPer);
      pct[x.k] = penalty;
      mult[x.k] = 1 - penalty;
      parts.push(`−${fmt(penalty)}% ${x.k === 'hp' ? 'vida' : x.k === 'atk' ? 'ataque' : x.k === 'spd' ? 'velocidade' : x.k === 'dod' ? 'esquiva' : x.k === 'crit' ? 'crítico' : 'obediência'}`);
    });
    return { list, total, pct, mult, label: parts.join(' · ') };
  };

  T.stv = (c, k) => {
    const up = (c && c.up) || {};
    const mod = (Array.isArray(c && c.mods) ? c.mods : []).reduce((n, m) =>
      n + (m && m.stat === k ? T.num(m.amount, 0) : 0), 0);
    if (k === 'hp') return Math.max(1, T.BAL.hpBase + T.BAL.hpPer * (up.hp || 0) + mod);
    if (k === 'atk') return Math.max(1, T.BAL.atkBase + T.BAL.atkPer * (up.atk || 0) + mod);
    return Math.max(0, Math.min(T.statCap(c), 1 + 3 * (up[k] || 0) + mod));
  };

  // Distribuição usada quando um campeão é "gerado": distribui pontos positivos
  // em 2 a 4 atributos, sem valores negativos.
  T.rollUp = c => {
    const budget = Math.max(0, Math.floor(T.pointsFor(c)));
    const up = {};
    T.ST.forEach(k => { up[k] = 0; });
    const keys = T.ST.slice();
    for (let i = keys.length - 1; i > 0; i--) {
      const j = T.rnd(i + 1);
      const tmp = keys[i]; keys[i] = keys[j]; keys[j] = tmp;
    }
    const n = 2 + T.rnd(3);
    const chosen = keys.slice(0, Math.min(n, keys.length));
    let available = budget;
    for (let i = 0; i < available; i++) {
      const k = chosen[T.rnd(chosen.length)];
      if (up[k] < T.UPMAX) up[k]++;
    }
    T.ST.forEach(k => { up[k] = T.clamp(up[k], T.UPMIN, T.UPMAX); });
    return up;
  };

  // Cálculos derivados usados pelo editor e pelo HUD. Mantém as fórmulas em
  // um só lugar para que os números mudem em tempo real.
  T.calc = c => {
    if (!c) return null;
    const pi = T.PI[c.p] || {};
    const nerf = T.nerf(c);
    const nm = nerf.mult;
    const hp = T.stv(c, 'hp') * nm.hp;
    const atk = T.stv(c, 'atk') * nm.atk;
    const spd = T.stv(c, 'spd') * nm.spd;
    const cap = T.statCap(c);
    const dod = Math.min(cap, (T.stv(c, 'dod') + (pi.dod || 0)) * nm.dod);
    const crit = Math.min(cap, (T.stv(c, 'crit') + (pi.crit || 0)) * nm.crit);
    const obe = Math.min(95, Math.max(0, (T.stv(c, 'obe') + (pi.obe || 0)) * nm.obe));
    const dr = (pi.dr || 1);
    const hpEff = Math.round(hp / dr);
    const move = Math.round(T.BAL.moveBase + T.BAL.moveSpd * spd);
    const atkRate = (1 * (pi.atkSpeed || 1)).toFixed(2);
    const dmgBase = Math.round(atk * (pi.dmg || 1) * (pi.dmgLow ? (1 + pi.dmgLow) / 2 : 1));
    const skills = (c.sks || []).map(s => {
      const hits = s.cat === 'dano'
        ? Math.max(1, Math.round(T.num(s.hits, 1))) : 1;
      const perHit = atk * T.num(s.mult, 0);
      const cycle = Math.max(1, (s.cd || 1) + (hits - 1) * (s.gap || 0));
      return {
        n: s.n,
        tier: s.tier,
        hit: Math.round(perHit * hits),
        dps: +(perHit * hits / cycle).toFixed(1)
      };
    });
    return { hp, atk, spd, dod, crit, obe, hpEff, move, atkRate, dmgBase, skills, nerf, free: T.free(c) };
  };

  // A arena cresce com o número de campeões e fica dentro de limites seguros.
  // O multiplicador de cenário deixa todos os modos 35% maiores.
  T.arenaRadius = n => T.clamp(T.clamp(T.BAL.arenaBase + T.BAL.arenaPer * Math.max(2, n | 0), 240, T.BAL.arenaMax) * T.BAL.arenaScale, 240 * T.BAL.arenaScale, T.BAL.arenaMax * T.BAL.arenaScale);

  T.normSkill = s => {
    if (!s || typeof s !== 'object') return s;
    const legacy = s.k;
    if (legacy) {
      Object.assign(s, T.clone(T.KM[legacy] || T.KM.area));
      delete s.k;
    }
    s.n = String(s.n || (legacy && T.SKN[legacy] ? T.SKN[legacy].split(' ')[1] : '') || 'Habilidade');
    return T.clampSkill(s);
  };

  T.norm = c => {
    c.up = c.up && typeof c.up === 'object' ? c.up : {};
    c.mods = Array.isArray(c.mods) ? c.mods.filter(m => m && T.CMODS[m.stat]).slice(0, 6).map(m => {
      const lim = m.stat === 'hp' ? 500 : m.stat === 'atk' ? 100 : 75;
      return { stat: m.stat, amount: T.clamp(Math.round(T.num(m.amount, 0)), -lim, lim) };
    }) : [];
    let list = Array.isArray(c.sks) ? c.sks.slice() : [];
    if (!list.length && c.sk && T.SKN[c.sk]) {
      list = [{ n: T.SKN[c.sk].split(' ')[1], k: c.sk, cd: T.SKC[c.sk] || 7, sprite: '' }];
    }
    list = list.filter(s => s && typeof s === 'object');
    if (T.isBoss(c)) {
      c.kind = 'chefe';
      if (!list.length) list = [T.mkSkill('normal', c), T.mkSkill('media', c)];
      c.sks = list.map((s, i) => {
        const tier = s.tier || (i === 0 ? 'normal' : i === 1 ? 'media' : 'ultimate');
        s.tier = tier;
        const out = T.normSkill(s) || s;
        out.tier = tier;
        return T.clampSkill(out);
      });
      while (c.sks.length < 2) c.sks.push(T.clampSkill(T.mkSkill(c.sks.length ? 'media' : 'normal', c)));
      const maxSk = (T.BOSS && T.BOSS.maxSkills) || 8;
      if (c.sks.length > maxSk) c.sks = c.sks.slice(0, maxSk);
      c.bossHp = Math.max(100, Math.round(T.num(c.bossHp, 1000)));
      c.bossEvo = Math.max(0, Math.min(20, Math.round(T.num(c.bossEvo, 0))));
      return c;
    }
    const maxSk = (T.BOSS && T.BOSS.maxSkills) || 8;
    if (!list.length) list = T.TIERS.map(tier => T.mkSkill(tier, c));
    c.sks = list.slice(0, maxSk).map((s, i) => {
      const tier = s.tier && (T.TIERS.indexOf(s.tier) >= 0 || s.tier === 'ultimate')
        ? s.tier : (T.TIERS[i] || 'ultimate');
      s.tier = tier;
      const out = T.normSkill(s) || s;
      out.tier = tier;
      return T.clampSkill(out);
    });
    while (c.sks.length < 3) {
      const tier = T.TIERS[c.sks.length] || 'ultimate';
      c.sks.push(T.clampSkill(T.mkSkill(tier, c)));
    }
    return c;
  };

  T.byName = name => T.RO.find(c => c.n === name) || null;

  T.inv = (map, value) => Object.keys(map).filter(k => map[k] === value);

  T.statusList = (u, G) => {
    if (!u) return [];
    const now = (G && G.T) || 0;
    const out = [];
    if (u.burnT > now) out.push('burn');
    if (u.poisonT > now) out.push('poison');
    if (u.bleedT > now) out.push('bleed');
    if (u.curseT > now) out.push('curse');
    if (u.paraT > now) out.push('para');
    if (u.slowT > now) out.push('slow');
    if (u.rageT > now) out.push('rage');
    if (u.shield > 0) out.push('shield');
    if (u.buffT > now) out.push('buff');
    if (u.critT > now) out.push('crit');
    if (u.hasteT > now) out.push('haste');
    if (u.moveT > now) out.push('move');
    if (u.dodgeT > now) out.push('dodge');
    if (u.stealT > now) out.push('drain');
    if (u.drT > now) out.push('guard');
    if (u.regenT > now) out.push('regen');
    if ((u.extraHitsT || 0) > now || (u.extraHitsNext || 0) > 0) out.push('extraHits');
    if (u.confusT > now) out.push('confuse');
    if (u.madT > now) out.push('mad');
    return out;
  };
})(window.TBB = window.TBB || {});