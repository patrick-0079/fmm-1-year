export type DuelSide = "player" | "qianxiao";
export type DuelTarget = number | "hero";
export type DuelMove =
  | { kind: "summon"; card: number }
  | { kind: "spell"; card: number; target: DuelTarget }
  | { kind: "attack"; monster: number; target: DuelTarget }
  | { kind: "end" };

export const cards = {
  star:    { name: "巡夜星猫", attack: 2, health: 3, copies: 3, text: "均衡的伙伴，适合守住阵地。", tag: "均衡" },
  moon:    { name: "守月兔",   attack: 1, health: 4, copies: 3, text: "血量充足，能替你多挡几次攻击。", tag: "耐久" },
  comet:   { name: "追光彗星", attack: 3, health: 1, copies: 2, text: "攻击出众，出场后需要保护。", tag: "强攻" },
  lantern: { name: "提灯萤",   attack: 1, health: 2, copies: 2, text: "登场时从牌组摸一张牌。", tag: "摸牌" },
  swallow: { name: "逐星燕",   attack: 2, health: 1, copies: 2, text: "登场当回合就能攻击一次。", tag: "速攻" },
  fawn:    { name: "铃兰幼鹿", attack: 2, health: 3, copies: 2, text: "登场时为自己的牌手回复 1 点生命。", tag: "回春" },
  spark:   { name: "星火",     attack: 0, health: 0, copies: 2, text: "对敌方牌手或一位敌方伙伴造成 2 点伤害。", tag: "伤害 2" },
  wish:    { name: "晚安祈愿", attack: 0, health: 0, copies: 2, text: "为受伤的己方牌手或伙伴回复最多 3 点生命。", tag: "回复 3" },
  shield:  { name: "弦月之盾", attack: 0, health: 0, copies: 2, text: "让一位己方伙伴抵消下一次伤害。护盾不能叠加。", tag: "护盾" },
} as const;

export type CardKind = keyof typeof cards;
export const cardKinds = Object.keys(cards) as CardKind[];
export const deckSize = cardKinds.reduce((sum, kind) => sum + cards[kind].copies, 0);
export const boardLimit = 2;
export const opening = { player: { hp: 12, hand: 4 }, qianxiao: { hp: 8, hand: 3 } } as const;
export interface DuelCard { id: number; kind: CardKind }
export interface DuelMonster extends DuelCard { hp: number; ready: boolean; shield?: boolean }
export interface DuelField { hp: number; deck: DuelCard[]; hand: DuelCard[]; board: DuelMonster[] }
export interface Duel {
  player: DuelField; qianxiao: DuelField; turn: DuelSide; turnNumber: number;
  summoned: boolean; cast: boolean; winner?: DuelSide; log: string[];
}
export const other = (side: DuelSide): DuelSide => side === "player" ? "qianxiao" : "player";
export const duelistName = (side: DuelSide) => side === "player" ? "芙芙" : "浅笑";
export const friendlySpell = (kind: CardKind) => kind === "wish" || kind === "shield";

function deal(side: DuelSide, offset: number, random: () => number): DuelField {
  const deck: DuelCard[] = [];
  for (const kind of cardKinds) {
    for (let n = 0; n < cards[kind].copies; n++) deck.push({ id: offset + deck.length, kind });
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  const hand = deck.splice(0, opening[side].hand);
  if (!hand.some(card => cards[card.kind].attack)) {
    const first = deck.findIndex(card => cards[card.kind].attack > 0);
    [hand[0], deck[first]] = [deck[first], hand[0]];
  }
  return { hp: opening[side].hp, hand, deck, board: [] };
}

export function startDuel(random: () => number = Math.random): Duel {
  return { player: deal("player", 0, random), qianxiao: deal("qianxiao", deckSize, random),
    turn: "player", turnNumber: 1, summoned: false, cast: false,
    log: ["芙芙先手，手中有四张牌。浅笑拿了三张。"] };
}

export function legalMoves(g: Duel): DuelMove[] {
  if (g.winner) return [];
  if (g.turn === "qianxiao" && g.turnNumber === 2) return [{ kind: "end" }];
  const side = g[g.turn], foe = g[other(g.turn)], moves: DuelMove[] = [];
  for (const card of side.hand) {
    if (cards[card.kind].attack) {
      if (!g.summoned && side.board.length < boardLimit) moves.push({ kind: "summon", card: card.id });
      continue;
    }
    if (g.cast) continue;
    const targets: DuelTarget[] = [];
    if (card.kind === "wish") {
      if (side.hp < opening[g.turn].hp) targets.push("hero");
      targets.push(...side.board.filter(m => m.hp < cards[m.kind].health).map(m => m.id));
    } else if (card.kind === "shield") {
      targets.push(...side.board.filter(m => !m.shield).map(m => m.id));
    } else {
      targets.push("hero", ...foe.board.map(m => m.id));
    }
    for (const target of targets) moves.push({ kind: "spell", card: card.id, target });
  }
  const targets: DuelTarget[] = foe.board.length ? foe.board.map(m => m.id) : ["hero"];
  for (const monster of side.board.filter(m => m.ready)) {
    for (const target of targets) moves.push({ kind: "attack", monster: monster.id, target });
  }
  moves.push({ kind: "end" });
  return moves;
}

function sameMove(a: DuelMove, b: DuelMove) {
  switch (a.kind) {
    case "end": return b.kind === "end";
    case "summon": return b.kind === a.kind && a.card === b.card;
    case "spell": return b.kind === a.kind && a.card === b.card && a.target === b.target;
    case "attack": return b.kind === a.kind && a.monster === b.monster && a.target === b.target;
  }
}
function draw(g: Duel, side: DuelSide) {
  const field = g[side], card = field.deck.shift(), name = duelistName(side);
  if (card) { field.hand.push(card); g.log.push(name + "摸了一张牌。"); }
  else { field.hp--; g.log.push(name + "的牌组已空，摸牌失去 1 点生命。"); }
}
function damage(g: Duel, target: DuelMonster | DuelField, points: number) {
  if ("kind" in target && target.shield) {
    target.shield = false;
    g.log.push(cards[target.kind].name + "的月盾抵消了这次伤害。");
  } else target.hp -= points;
}

/** Recheck the choice after every action so a stale target or a second click cannot spend a card. */
export function playDuelMove(g: Duel, move: DuelMove): boolean {
  if (!legalMoves(g).some(legal => sameMove(legal, move))) return false;
  const actor = g.turn, enemy = other(actor), own = g[actor], foe = g[enemy];
  const name = duelistName(actor), enemyName = duelistName(enemy);
  if (move.kind === "end") {
    g.turn = enemy; g.turnNumber++;
    g.summoned = false; g.cast = false;
    for (const monster of foe.board) monster.ready = true;
    draw(g, enemy);
  } else if (move.kind === "attack") {
    const attacker = own.board.find(m => m.id === move.monster)!;
    attacker.ready = false;
    const design = cards[attacker.kind];
    if (move.target === "hero") {
      damage(g, foe, design.attack);
      g.log.push(design.name + "攻击" + enemyName + "，造成 " + design.attack + " 点伤害。");
    } else {
      const defender = foe.board.find(m => m.id === move.target)!;
      g.log.push(design.name + "与" + cards[defender.kind].name + "交锋。");
      damage(g, defender, design.attack);
      damage(g, attacker, cards[defender.kind].attack);
    }
  } else {
    const at = own.hand.findIndex(card => card.id === move.card);
    const card = own.hand.splice(at, 1)[0], design = cards[card.kind];
    if (move.kind === "summon") {
      g.summoned = true;
      own.board.push({ ...card, hp: design.health, ready: card.kind === "swallow" });
      g.log.push(name + "召唤了" + design.name + "。");
      if (card.kind === "lantern") draw(g, actor);
      if (card.kind === "fawn" && own.hp < opening[actor].hp) {
        own.hp++; g.log.push(design.name + "为" + name + "回复 1 点生命。");
      }
    } else {
      g.cast = true;
      const side = friendlySpell(card.kind) ? actor : enemy, field = g[side];
      const target = move.target === "hero" ? field : field.board.find(m => m.id === move.target)!;
      const label = "kind" in target ? cards[target.kind].name : duelistName(side);
      if (card.kind === "wish") {
        const max = "kind" in target ? cards[target.kind].health : opening[side].hp;
        const amount = Math.min(3, max - target.hp);
        target.hp += amount; g.log.push(design.name + "为" + label + "回复 " + amount + " 点生命。");
      } else if (card.kind === "shield" && "kind" in target) {
        target.shield = true; g.log.push(label + "获得了月盾。");
      } else {
        g.log.push(name + "向" + label + "施放了星火。"); damage(g, target, 2);
      }
    }
  }
  for (const field of [own, foe]) {
    for (const fallen of field.board.filter(m => m.hp <= 0)) g.log.push(cards[fallen.kind].name + "退场。");
    field.board = field.board.filter(m => m.hp > 0);
  }
  if (foe.hp <= 0 || own.hp <= 0) {
    g.winner = foe.hp <= 0 ? actor : enemy;
    foe.hp = Math.max(0, foe.hp); own.hp = Math.max(0, own.hp);
    g.log.push(duelistName(g.winner) + "赢下了这局。");
  }
  return true;
}

/** A friendly opponent weighs one visible action at a time, with no access to hidden cards. */
export function suggestedMove(g: Duel): DuelMove | undefined {
  if (g.winner) return;
  const own = g[g.turn], foe = g[other(g.turn)];
  const score = (m: DuelMove): number => {
    if (m.kind === "end") return 0;
    if (m.kind === "summon") {
      const kind = own.hand.find(c => c.id === m.card)!.kind;
      if (kind === "lantern" && !own.deck.length && own.hp === 1) return -1;
      return 20 + cards[kind].attack + (kind === "swallow" ? 2 : 0);
    }
    if (m.kind === "attack") {
      const attacker = own.board.find(c => c.id === m.monster)!, attack = cards[attacker.kind].attack;
      if (m.target === "hero") return attack >= foe.hp ? 100 : 15 + attack;
      const guard = foe.board.find(c => c.id === m.target)!;
      const kill = !guard.shield && attack >= guard.hp;
      const survive = attacker.shield || attacker.hp > cards[guard.kind].attack;
      return 9 + (kill ? 5 + cards[guard.kind].attack : 0) + (survive ? 6 : 0);
    }
    const kind = own.hand.find(c => c.id === m.card)!.kind;
    if (kind === "shield") return 30 + cards[own.board.find(c => c.id === m.target)!.kind].attack;
    if (kind === "wish") {
      const friend = own.board.find(c => c.id === m.target);
      const missing = friend ? cards[friend.kind].health - friend.hp : opening[g.turn].hp - own.hp;
      return 3 + Math.min(3, missing) * 3;
    }
    if (m.target === "hero") return foe.hp <= 2 ? 100 : 2;
    const guard = foe.board.find(c => c.id === m.target)!;
    return !guard.shield && guard.hp <= 2 ? 35 + cards[guard.kind].attack : 8;
  };
  return legalMoves(g).reduce((best, move) => score(move) > score(best) ? move : best, {kind:"end"} as DuelMove);
}
export function qianxiaoMove(g: Duel) {
  if (g.turn === "qianxiao") return suggestedMove(g);
}
