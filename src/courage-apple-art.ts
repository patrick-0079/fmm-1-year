import { appleInBasket, applePosition, appleStart, basketFront, bellPost, bellStrike, lowerFront, upperFront, type AppleRoute } from "./courage-apple-track.ts";
import type { Point } from "./core.ts";
import type { WorkshopPropPainter } from "./courage-workshop-types.ts";

type Ink = CanvasRenderingContext2D;
const shade = (c: Ink, y: number, h: number, top: string, mid: string, bottom: string) => {
  const g=c.createLinearGradient(0,y,0,y+h);g.addColorStop(0,top);g.addColorStop(.55,mid);g.addColorStop(1,bottom);return g;
};
function fill(c:Ink,path:string,paint:string|CanvasGradient,outline?:string,width=.7) {
  const p=new Path2D(path);c.fillStyle=paint;c.fill(p);
  if(outline){c.strokeStyle=outline;c.lineWidth=width;c.stroke(p);}
}
function line(c:Ink,path:string,color:string,width=1) {
  c.lineCap="round";c.lineJoin="round";c.strokeStyle=color;c.lineWidth=width;c.stroke(new Path2D(path));
}
function oval(c:Ink,x:number,y:number,rx:number,ry:number,color:string) {
  c.fillStyle=color;c.beginPath();c.ellipse(x,y,rx,ry,0,0,2*Math.PI);c.fill();
}

export function woodenApple(c:Ink,at:Point,angle:number) {
  c.save();c.translate(at.x,at.y);c.rotate(angle);
  const d="M-.3 -5.7 C3.6 -8.6 9.8 -5.5 7.6 .1 C6.7 4.6 3.9 8 .6 6.8 C-1.8 8.1 -5.5 5.9 -7.1 1.8 C-9.5 -4.3 -5.3 -8.1 -.3 -5.7Z";
  const lacquer=c.createRadialGradient(-3.3,-3.6,.6,1.1,1.2,9.5);
  lacquer.addColorStop(0,"#f4b278");lacquer.addColorStop(.34,"#db7351");lacquer.addColorStop(.77,"#ad4937");lacquer.addColorStop(1,"#7e3e30");
  fill(c,d,lacquer,"#75412d",.65);
  line(c,"M-5.2 -2.6 Q-4.4 -4.6 -2.2 -4.9 M-5.4 -.7 l.4 1.5","#f9ca9b",.75);
  line(c,"M-2.6 4.1 q2.8 1.7 6.1 -1.2 M1.6 4.9 q1.6 -.4 2.5 -1.6","#a35937",.5);
  line(c,"M-.1 -5.2 q-.5 -3 1.9 -4.8","#65432a",1.22);
  fill(c,"M.8 -8.4 Q-4.5 -12 -6 -9.1 Q-3.3 -6.3 .8 -8.4Z","#6f8148","#576734",.38);
  c.restore();
}

function exitRails(c:Ink,route:AppleRoute,paintProp?: WorkshopPropPainter) {
  // Fixed, supported runouts extend the painted lower chute to both destinations.
  // The upper lip reaches the hanging clapper; the lower lip ends over the basket opening.
  fill(c,"M1302 518.9 L1307 516.7 L1337.7 512.9 L1337.9 515.4 L1307 521.5Z","#c89c61","#785337",.72);
  line(c,"M1307 517.1 L1337.8 513.1","#e2bf81",1.1);
  fill(c,"M1304.6 519.7 L1310.4 517.8 L1341.4 526.8 L1338.9 529.7 L1304.7 523Z","#d8b57b","#79573b",.72);
  line(c,"M1308.6 518.5 L1340.6 527.1","#f2d896",.95);
  if(paintProp){
    // Thin runouts are cut from the same oak as the large troughs.
    for(const [x,y,angle,length] of [[1306.1,519.2,-.124,31.8],[1306.9,521.4,.221,33.5]]){
      c.save();c.translate(x,y);c.rotate(angle);
      c.beginPath();c.rect(0,-1.05,length,2.3);c.clip();
      paintProp(c,"channel",-length*.21,-7.8,length*1.53,12);c.restore();
    }
    oval(c,1310.2,520.8,.6,.48,"#796145");oval(c,1337.9,527.8,.62,.45,"#806142");
  }
  line(c,"M1321.8 526.3 L1321.8 533.4 L1316.4 522.1","#9c7247",1.6);
  c.save();c.translate(1297,516.5);c.rotate(route==="bell" ? -.20 : .17);
  fill(c,"M-3.6 -1.7 Q3.2 -2 10.7 -.8 L10 .7 L-3.6 1.6Z",shade(c,-2,4,"#ead596","#b49147","#876b3a"),"#78613a",.42);
  oval(c,0,0,.95,.76,"#634e32");c.restore();
}

function frontRails(c:Ink,route:AppleRoute) {
  if(route==="bell")line(c,"M1306.6 521.2 L1337.8 515.6","#91673e",1.25);
  else line(c,"M1306.3 523.4 L1338.6 530.1","#a37547",1.4);
}

function finishedSign(c:Ink,progress:number) {
  if(progress<=0)return;
  c.save();c.translate(1231,526.5);c.scale(1,progress);
  line(c,"M0 0 l0 8","#725438",1.4);
  fill(c,"M-6.2 -9.4 Q-7.4 -10.6 -5.1 -11.1 L6.6 -11.1 Q8 -11.1 8 -9.3 L8 -1.1 Q8 .4 6.4 .4 L-5.5 .4Q-6.7 .2 -6.7 -1Z",shade(c,-11,12,"#e8c88c","#cba56b","#b18953"),"#795a38",.68);
  fill(c,"M.3 -6.8 Q3 -8.5 4.1 -6.1 Q5 -3.1 1.6 -2.2 Q-.1 -2.7 -1 -2.2 Q-4.2 -4 -3.4 -6.4 Q-2.3 -8 .3 -6.8Z","#b36542");
  line(c,"M.4 -7 Q0 -9 1.8 -9","#657747",.85);c.restore();
}

export interface ApplePlayback { route:AppleRoute; fraction:number }
export function struckBellAngle(play:ApplePlayback|undefined, reduced:boolean) {
  if(reduced || play?.route!=="bell" || play.fraction<bellStrike)return 0;
  const t=Math.min(1,(play.fraction-bellStrike)/(1-bellStrike));
  return -.18*Math.sin(t*Math.PI*3)*(1-t)*(1-t);
}
interface RollView {
  loaded:boolean;
  completed:boolean;
  route:AppleRoute;
  play?:ApplePlayback;
  dragging?:Point;
  reduced:boolean;
  paintProp?: WorkshopPropPainter;
}

export function drawAppleRun(c:Ink,view:RollView,repaint:(c:Ink)=>void) {
  const {play,route}=view;
  const progress=play?.fraction??0;
  const at=view.dragging ?? (play ? applePosition(play.route,progress) : view.loaded ? appleStart : appleInBasket);
  exitRails(c,route,view.paintProp);
  if(!view.dragging && (view.loaded || play && progress<.83)) oval(c,at.x,at.y+6.2,6.4,1.9,"#613e2b33");
  // The ring of the basket rises in front of the apple, and the painted near
  // boards conceal its contact edge as it crosses each section of the run.
  const spin=-.08+(play && !view.reduced ? Math.PI*4*Math.min(1,progress/.935) : 0);
  if (view.paintProp) {
    c.save();c.translate(at.x,at.y);c.rotate(spin);
    view.paintProp(c,"apple",-7.75,-11.2,15.5);c.restore();
  } else woodenApple(c,at,spin);
  if(!view.dragging) {
    c.save();
    // The close-up's wicker rim is wider than the map's woven basket.
    const illustratedRim="M1320.3 531 Q1323.2 537.25 1341.5 538.25 Q1357.2 537.9 1362.7 531.2 L1363 554 L1319.5 554Z";
    const illustratedUpper="M1178.6 486.1 l80.5 17.85 v8.2 l-80.5 -17.85Z";
    const illustratedLower="M1222 513.1 l93 14.32 v8.4 l-93 -14.32Z";
    const faces=view.paintProp ? [illustratedUpper,illustratedLower,illustratedRim] : [upperFront,lowerFront,basketFront];
    const mask=new Path2D([...faces,bellPost].join(" "));
    c.clip(mask);repaint(c);c.restore();
    frontRails(c,route);
  }
  if(play?.route==="bell" && progress>=bellStrike && progress<=.965) {
    const impact=(progress-bellStrike)/(.965-bellStrike);
    c.save();c.globalAlpha*=1-impact;
    // The clapper itself swings at contact; the painted bell stays on its hook.
    const dx=view.reduced?0:Math.sin(impact*Math.PI*3)*(1-impact)*2.1;
    if(!view.paintProp)line(c,`M1338.6 502.2 q${dx*.6} 1.8 ${dx} 4.8`,"#967338",1.35);
    if(!view.reduced)line(c,`M1349 ${494-impact*2} q2.5 2.7 1.3 5.3`,"#eec364",1);
    c.restore();
  }
  finishedSign(c,view.completed?1:play ? Math.min(1,Math.max(0,(progress-.941)/.055)):0);
}

// A larger drawing of the same apparatus is used by the directly playable
// close-up. The track centres, moving apple and occlusion paths are shared.
export function closeupAppleFurniture(c:Ink,paintProp:WorkshopPropPainter,bellAngle:number) {
  oval(c,1266,552.3,89,7.4,"#51472c22");
  for(const [x,y,h] of [[1184,487,50],[1191,485,48],[1244,499,39],[1227,518,32],[1301,524,30],[1311,517,31]]) {
    c.save();
    const leg=new Path2D(`M${x-2} ${y} l4 -.8 .3 ${h} -3.2 1.1Z`);c.clip(leg);
    // Use the painted oak face for the grain of the upright timber as well.
    c.translate(x+2,y);c.rotate(Math.PI/2);
    paintProp(c,"channel",-h*.09,-h*.22,h*1.19,h*.32);c.restore();
    line(c,`M${x+1.7} ${y+2} l.3 ${h-3}`,"#6e513e",.62);
  }
  function openChute(x:number,y:number,width:number,height:number,slope:number) {
    c.save();c.translate(x,y);c.transform(1,slope,0,1,0,0);
    const crop=new Path2D();crop.rect(0,0,width,height);c.clip(crop);
    // Cropping off the end board leaves a real outlet above the lower trough.
    paintProp(c,"channel",0,0,width/.925,height);
    c.restore();
  }
  openChute(1222,497.5,93,24,.154);
  openChute(1178.6,470.7,80.5,23.6,.222);
  line(c,"M1320.6 545.8 L1320.4 483.7 Q1320 477.2 1326.2 476.5 Q1338.1 476.2 1338.2 482.5","#6c5036",3.5);
  line(c,"M1320.3 543.4 L1320.1 483.8 Q1320 477.4 1326.2 477.2 Q1336.1 477.5 1337.3 482.1","#c79861",1.3);
  line(c,"M1338.2 481.7 L1338.6 486","#775b38",1.2);
  c.save();c.translate(1338.6,484);c.rotate(bellAngle);
  paintProp(c,"bell",-8.8,0,17.6);c.restore();
  paintProp(c,"basket",1320.1,521.85,43);
}
