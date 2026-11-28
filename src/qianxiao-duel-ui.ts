import { boardLimit, cardKinds, cards, duelistName, friendlySpell, legalMoves, opening,
  playDuelMove, qianxiaoMove, startDuel, suggestedMove, type CardKind, type Duel, type DuelCard,
  type DuelMove, type DuelSide, type DuelTarget } from "./qianxiao-duel";
import { sfx } from "./sound";
import "./qianxiao-duel.css";

const rules = [
  ["起手", "两副牌各有 20 张，分别洗牌，双方起手至少有一张伙伴牌。芙芙 12 血、4 张手牌，浅笑 8 血、3 张手牌。芙芙先手，第一回合不摸牌。浅笑的第一回合只摸牌，随后就轮到芙芙。"],
  ["出牌", "此后每回合开始摸一张牌。每回合最多召唤一位伙伴、施放一道法术，也可以让已就绪的伙伴攻击。这些行动都可跳过，先后顺序由你决定。每方场上最多有两位伙伴。"],
  ["交锋", "伙伴通常在登场后的下个己方回合就绪，逐星燕可以立即出击。每位伙伴每回合最多攻击一次。对手场上有伙伴时，只能攻击对方伙伴，交锋双方同时按攻击力造成伤害。对手场上没有伙伴时，可以直接攻击对方牌手。"],
  ["胜负", "生命降到零的伙伴退场，牌手生命降到零则输掉本局。星火可以越过伙伴击中牌手。空牌组每次摸牌扣自己的牌手 1 血，提灯萤的额外摸牌也适用。"],
];
function element<K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, text = "") {
  const el = document.createElement(tag);
  el.className = cls; el.textContent = text;
  return el;
}
function button(cls: string, text: string, action: () => void) {
  const el = element("button", cls, text);
  el.type = "button"; el.addEventListener("click", action); return el;
}
function art(kind: CardKind) {
  const el = element("span", "duel-art");
  const index = cardKinds.indexOf(kind);
  el.style.backgroundPosition = (index % 3 * 50) + "% " + (Math.floor(index / 3) * 50) + "%";
  el.setAttribute("aria-hidden", "true");
  return el;
}
function face(card: DuelCard, action: () => void, board?: { hp: number; shield?: boolean; state: string }) {
  const design = cards[card.kind], el = button("duel-card", "", action);
  el.dataset.kind = card.kind;
  const stats = design.attack ? design.attack + " 攻 · " + (board?.hp ?? design.health) + " 血" : design.tag;
  const caption = board ? (board.shield ? "月盾 · " : "") + board.state : design.attack ? design.tag : "法术";
  const label = element("span", "duel-card-label");
  label.append(element("strong", "", design.name), element("span", "duel-card-stats", stats), element("small", "", caption));
  el.append(art(card.kind), label);
  el.title = design.text;
  el.setAttribute("aria-label", [design.name, stats, caption, design.text].join("，"));
  return el;
}
type Selection = { kind: "attack" | "spell"; id: number };
type Page = "table" | "catalogue" | "rules" | "history";
export function mountQianxiaoDuel(root: HTMLElement, status: HTMLElement, options: {
  guide: boolean; started: () => void; win: () => void; close: () => void; suspended: () => boolean;
}) {
  let game: Duel, guide = options.guide, selection: Selection | undefined;
  let timer: number | undefined, disposed = false, checkpoint = false, page: Page = "table", hint = "";
  const panel = element("section","duel-panel"), area = element("div","duel-table"), nav = element("nav","duel-nav");
  panel.dataset.pageUi = ""; nav.setAttribute("aria-label","牌桌工具");
  panel.append(nav, area); root.append(panel);
  panel.addEventListener("keydown", event => {
    if (event.key !== "Escape") return;
    event.preventDefault(); event.stopPropagation();
    if (page !== "table") switchPage("table");
    else if (selection) { selection = undefined; render(); focusFirst(); }
    else options.close();
  });
  function focusFirst() {
    const selector = selection ? ".duel-target:enabled" : "[data-card]:enabled,[data-monster]:enabled,.duel-primary:enabled";
    (area.querySelector<HTMLButtonElement>(selector) ?? nav.querySelector<HTMLButtonElement>("button"))?.focus({preventScroll:true});
  }
  function choose(pick: Selection) {
    selection = selection?.id === pick.id && selection.kind === pick.kind ? undefined : pick;
    hint = ""; render(); focusFirst();
  }
  function submit(move: DuelMove, side: DuelSide) {
    if (disposed || page !== "table" || options.suspended() || game.turn !== side || !playDuelMove(game, move)) return;
    selection = undefined; hint = "";
    if (game.winner === "player" && !checkpoint) { checkpoint = true; options.win(); }
    if (game.winner) sfx(game.winner === "player" ? "complete" : "stumble");
    else sfx(move.kind === "attack" ? "interact" : "flip");
    render();
    if (!game.winner && game.turn === "qianxiao") schedule();
    else focusFirst();
  }
  function schedule() {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      if (disposed || game.winner || game.turn !== "qianxiao" || page !== "table") return;
      if (document.hidden || options.suspended()) { schedule(); return; }
      const move = qianxiaoMove(game); if (move) submit(move, "qianxiao");
    }, 480);
  }
  function switchPage(next: Page) {
    window.clearTimeout(timer);
    page = next; render();
    const active = nav.querySelector<HTMLButtonElement>('[aria-current="page"]');
    (active ?? nav.querySelector<HTMLButtonElement>("button"))?.focus({preventScroll:true});
    if (!guide && !game.winner && game.turn === "qianxiao" && page === "table") schedule();
  }
  function tools() {
    const links: [Page,string][] = [["table","回到牌桌"],["catalogue","牌谱"],["rules","玩法"],["history","出牌记录"]];
    nav.replaceChildren();
    for (const [key, name] of links) {
      if ((key === "table" && page === "table") || (key === "history" && guide)) continue;
      const b = button("duel-nav-link",name,() => switchPage(key));
      if (page === key) b.setAttribute("aria-current","page");
      nav.append(b);
    }
  }
  function supplement() {
    const titles = {catalogue:"星牌图鉴",rules:"对局规则",history:"出牌记录"};
    if (page === "table") return;
    status.textContent = "浅笑的星牌";
    area.append(element("h3","duel-section-title",titles[page]));
    if (page === "catalogue") {
      const grid = element("div","duel-catalogue");
      for (const kind of cardKinds) {
        const design = cards[kind], tile = element("article","duel-entry"), copy = element("div","");
        copy.append(element("strong","",design.name),element("small","", (design.attack ? design.attack + " 攻 · " + design.health + " 血" : "法术") + "　×" + design.copies),
          element("p","",design.text));
        tile.append(art(kind),copy); grid.append(tile);
      }
      area.append(grid);
    } else if (page === "rules") {
      const list = element("dl","duel-rule-list");
      for (const [title, text] of rules) list.append(element("dt","",title),element("dd","",text));
      area.append(list);
    } else {
      const list = element("ol","duel-log");
      for (const line of game.log.slice().reverse()) list.append(element("li","",line));
      area.append(list);
    }
  }
  function newMatch() {
    game = startDuel(); selection = undefined; checkpoint = false; guide = false; page = "table"; hint = "";
    render(); focusFirst();
  }
  function tellHint() {
    const move = suggestedMove(game);
    if (!move) return;
    if (move.kind === "end") hint = "可以结束回合了。";
    else if (move.kind === "summon") hint = "可以召唤" + cards[game.player.hand.find(c => c.id === move.card)!.kind].name + "。";
    else {
      const spell = move.kind === "spell" ? game.player.hand.find(c => c.id === move.card)! : undefined;
      const side = spell && friendlySpell(spell.kind) ? "player" : "qianxiao";
      const target = move.target === "hero" ? duelistName(side) : cards[game[side].board.find(c => c.id === move.target)!.kind].name;
      if (move.kind === "attack") hint = "点" + cards[game.player.board.find(m => m.id === move.monster)!.kind].name + "，再点" + target + "攻击。";
      else hint = "可以对" + target + "使用" + cards[spell!.kind].name + "。";
    }
    selection = undefined; render();
    area.querySelector<HTMLButtonElement>(".duel-hint")?.focus({preventScroll:true});
  }
  function targetMove(side: DuelSide, target: DuelTarget, moves: DuelMove[]) {
    if (!selection) return;
    const pick = selection;
    if (pick.kind === "attack") {
      if (side !== "qianxiao") return;
      return moves.find(m => m.kind === "attack" && m.monster === pick.id && m.target === target);
    }
    const spell = game.player.hand.find(c => c.id === pick.id)!;
    if (side !== (friendlySpell(spell.kind) ? "player" : "qianxiao")) return;
    return moves.find(m => m.kind === "spell" && m.card === pick.id && m.target === target);
  }
  function markTarget(el: HTMLButtonElement, side: DuelSide, target: DuelTarget, move?: DuelMove) {
    el.dataset.side = side; el.dataset.target = String(target);
    if (move) el.classList.add("duel-target");
  }
  function row(side: DuelSide, moves: DuelMove[]) {
    const field = game[side], row = element("section","duel-row"), name = duelistName(side);
    row.dataset.side = side; row.setAttribute("aria-label",name + "的场地");
    const heroTarget = targetMove(side,"hero",moves), max = opening[side].hp;
    const hero = button("duel-hero","",() => { if (heroTarget) submit(heroTarget,"player"); });
    const hp = element("span","duel-hp","♥ " + field.hp + " / " + max), bar = element("span","duel-life");
    bar.style.setProperty("--hp", (100 * field.hp / max) + "%");
    const counts = element("small","duel-counts");
    counts.append(element("span","","牌组 " + field.deck.length), element("span","","手牌 " + field.hand.length));
    hero.append(element("b","",name),hp,bar,counts);
    hero.setAttribute("aria-label",name + "，生命 " + field.hp + " / " + max);
    hero.disabled = !heroTarget; markTarget(hero,side,"hero",heroTarget); row.append(hero);
    for (const m of field.board) {
      const move = targetMove(side,m.id,moves);
      const canAttack = side === "player" && moves.some(a => a.kind === "attack" && a.monster === m.id);
      const tile = face(m,() => {
        if (move) submit(move,"player"); else if (canAttack) choose({kind:"attack",id:m.id});
      }, {hp:m.hp,shield:m.shield,state:canAttack ? "可攻击" : side === "player" ? "休息中" : cards[m.kind].tag});
      tile.dataset.monster = String(m.id); tile.disabled = !canAttack && !move;
      tile.classList.toggle("duel-selected",selection?.kind === "attack" && selection.id === m.id);
      markTarget(tile,side,m.id,move); row.append(tile);
    }
    for (let i = field.board.length; i < boardLimit; i++) row.append(element("span","duel-slot","伙伴空位"));
    return row;
  }
  function render() {
    const oldScroll = area.querySelector(".duel-hand")?.scrollLeft ?? 0;
    area.replaceChildren(); tools();
    if (page !== "table") { supplement(); return; }
    if (guide || game.winner) {
      const start = guide, won = !start && game.winner === "player";
      status.textContent = "浅笑的星牌";
      const intro = element("div","duel-intro"), fan = element("div","duel-fan");
      for (const kind of ["moon","star","swallow"] as const) fan.append(art(kind));
      intro.append(fan,element("h3","",start ? "来打一局吧，芙芙！" : won ? "芙芙赢了！" : "浅笑赢了"),
        element("p","",start ? "「你先召唤伙伴吧，我让一回合。下回合让伙伴出击，把我的生命降到零就赢啦！」" :
          won ? "「这手漂亮！下次再来找我打牌吧。」" : "「再来一局？看看这次会遇到哪位伙伴。」"));
      intro.append(element("div","duel-opening",start ? "芙芙 12 血 · 4 张起手　／　浅笑 8 血 · 3 张起手" :
        "芙芙 " + game.player.hp + " 血　／　浅笑 " + game.qianxiao.hp + " 血"));
      intro.append(button("duel-primary",start ? "发牌，开始对局" : "再来一局",() => { if (start) options.started(); newMatch(); }));
      if (!start) intro.append(button("duel-secondary","回到地图",options.close));
      area.append(intro); return;
    }
    const mine = game.turn === "player", moves = mine ? legalMoves(game) : [];
    status.textContent = "浅笑的星牌";
    const turn = element("div","duel-turn");
    turn.append(element("strong","","第 " + Math.ceil(game.turnNumber / 2) + " 轮"),element("span","",duelistName(game.turn) + "的回合"));
    area.append(turn,row("qianxiao",moves),row("player",moves));
    const heading = element("div","duel-hand-heading");
    heading.append(element("strong","","你的手牌"),element("span","",mine ?
      (game.summoned ? "召唤已用" : "可召唤") + "　·　" + (game.cast ? "法术已用" : "可施法") : "浅笑正在出牌"));
    const hand = element("div","duel-hand"); hand.tabIndex = -1;
    for (const card of game.player.hand) {
      const move = moves.find(m => (m.kind === "summon" || m.kind === "spell") && m.card === card.id);
      const tile = face(card,() => {
        if (move?.kind === "summon") submit(move,"player");
        else if (move?.kind === "spell") choose({ kind:"spell",id:card.id });
      });
      tile.dataset.card = String(card.id); tile.disabled = !move;
      tile.classList.toggle("duel-selected",selection?.kind === "spell" && selection.id === card.id); hand.append(tile);
    }
    if (!hand.childElementCount) hand.append(element("p","duel-empty","手牌已用完"));
    const actions = element("div","duel-actions"), end = button("duel-primary","结束回合",() => submit({kind:"end"},"player"));
    end.dataset.endTurn = ""; end.disabled = !mine;
    const help = button("duel-secondary duel-hint",selection ? "取消选取" : "给我提示",() => {
      if (selection) { selection = undefined; render(); focusFirst(); } else tellHint();
    });
    help.disabled = !mine;
    const message = element("p","duel-message",selection ? "点亮起的目标，完成" + (selection.kind === "attack" ? "攻击。" : "施法。") :
      hint || game.log.at(-1) || "");
    message.setAttribute("role","status"); actions.append(help,end);
    area.append(heading,hand,message,actions); hand.scrollLeft = oldScroll;
  }
  if (guide) { render(); focusFirst(); } else newMatch();
  return {dispose(){ disposed = true; window.clearTimeout(timer); panel.remove(); }};
}
