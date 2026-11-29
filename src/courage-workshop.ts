import type { World } from "./world";
import type { CourageDiscoveryId } from "./courage-discovery-state";
import type { WorkshopGame } from "./courage-workshop-types";
import { drawWorkshopGarden, lightWorkshopAtNight } from "./courage-workshop-art";
import "./courage-workshop.css";

export function mountGardenWorkshop(root: HTMLElement, status: HTMLElement, world: World,
  id: CourageDiscoveryId, game: WorkshopGame) {
  const canvas = document.createElement("canvas");
  canvas.className = "garden-workshop-stage";
  canvas.tabIndex = 0;
  canvas.setAttribute("role", "application");
  canvas.setAttribute("aria-label",game.title);
  canvas.setAttribute("aria-describedby",status.id);
  root.append(canvas);
  const hud = root.closest<HTMLElement>(".activity-hud")!;
  const close = hud.querySelector<HTMLButtonElement>(".activity-close")!;
  const closeLabel = close.textContent;
  const closeDescription = close.ariaLabel;
  const replay = document.createElement("button");
  replay.type = "button";
  replay.className = "garden-replay";
  replay.textContent = game.replayLabel;
  replay.hidden = true;
  root.after(replay);
  const c = canvas.getContext("2d")!;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let elapsed=0, keyboard=world.cueInputMode==="keyboard", pointer: number|undefined, disposed=false;
  let pending=true, lastNight=false, lastDpr=0;
  const point = (e: PointerEvent) => {
    const r=canvas.getBoundingClientRect();
    return {x:(e.clientX-r.left)*600/r.width, y:(e.clientY-r.top)*270/r.height};
  };
  function render() {
    if(disposed)return;
    pending=true;
    if(world.suspended || document.hidden)return;
    lastDpr=devicePixelRatio; lastNight=world.currentPhase==="night";
    const width=Math.max(600,Math.min(1600,Math.round(canvas.clientWidth*lastDpr)));
    if(canvas.width!==width){canvas.width=width;canvas.height=Math.round(width*270/600);}
    c.setTransform(canvas.width/600,0,0,canvas.height/270,0,0);
    c.clearRect(0,0,600,270); c.imageSmoothingEnabled=true; c.imageSmoothingQuality="high";
    drawWorkshopGarden(c,id);
    c.save(); game.draw(c,reduced.matches ? 0 : elapsed); c.restore();
    if(lastNight)lightWorkshopAtNight(c,id);
    const hint=game.hint(keyboard);
    if(status.textContent!==hint)status.textContent=hint;
    hud.toggleAttribute("data-workshop-finished",game.finished);
    replay.hidden=!game.finished;
    const label=game.finished ? "返回花园" : closeLabel;
    if(close.textContent!==label)close.textContent=label;
    const description=game.finished ? "返回花园" : closeDescription;
    if(close.ariaLabel!==description)close.ariaLabel=description;
    pending=false;
  }
  const resize=new ResizeObserver(render);
  resize.observe(canvas);
  reduced.addEventListener("change",render);
  canvas.onpointerdown = e => {
    if(pointer!==undefined || e.button!==0 || world.suspended)return;
    e.preventDefault(); keyboard=false; pointer=e.pointerId;
    canvas.focus({preventScroll:true}); canvas.setPointerCapture(pointer);
    game.pointer("down",point(e)); render();
  };
  canvas.onpointermove = e => {
    if(pointer!==e.pointerId || world.suspended)return;
    game.pointer("move",point(e)); render();
  };
  function cancelInput() {
    const previous=pointer; pointer=undefined;
    if(previous!==undefined && canvas.hasPointerCapture(previous)) canvas.releasePointerCapture(previous);
    game.pointer("cancel",{x:0,y:0});
    render();
  }
  canvas.onpointerup = e => {
    if(pointer!==e.pointerId)return;
    pointer=undefined;
    if(!world.suspended)game.pointer("up",point(e));
    if(canvas.hasPointerCapture(e.pointerId))canvas.releasePointerCapture(e.pointerId);
    render();
  };
  canvas.onpointercancel = e => { if(pointer===e.pointerId)cancelInput(); };
  canvas.onlostpointercapture = e => { if(pointer===e.pointerId)cancelInput(); };
  canvas.onkeydown = e => {
    if(world.suspended || e.ctrlKey || e.metaKey || e.altKey ||
      !["ArrowLeft","ArrowRight","ArrowUp","ArrowDown"," ","Enter"].includes(e.key))return;
    e.preventDefault(); e.stopPropagation(); keyboard=true;
    game.key(e.key,e.repeat); render();
  };
  replay.onclick = e => {
    if(world.suspended || !game.finished)return;
    keyboard=e.detail===0;
    canvas.focus({preventScroll:true});
    game.replay();
    render();
  };
  canvas.focus({preventScroll:true}); render();
  return { cancelInput, tick(dt:number) {
    if(dt<=0)return;
    elapsed+=dt;
    const changed=game.update?.(dt,reduced.matches);
    if(changed || pending || (world.currentPhase==="night")!==lastNight || devicePixelRatio!==lastDpr)render();
  }, dispose() {
    disposed=true; resize.disconnect(); reduced.removeEventListener("change",render); cancelInput();
    replay.remove();
    hud.removeAttribute("data-workshop-finished");
    close.textContent=closeLabel;
    close.ariaLabel=closeDescription;
  } };
}
