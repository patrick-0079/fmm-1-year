import { xiaoyeFrames } from "./xiaoye-data";

type PlushFrameSet = { frames: Map<string, HTMLCanvasElement>; prepared: boolean };
const frameSets = new WeakMap<HTMLImageElement, PlushFrameSet>();
function frameSet(image: HTMLImageElement) {
  let set = frameSets.get(image);
  if (!set) {
    set = { frames: new Map(), prepared: false };
    frameSets.set(image, set);
  }
  return set;
}
const eyes=[[.546,.345,.062,.052],[.820,.312,.052,.049]];
const lidColor=[99,60,45];
const clamp=(v:number)=>Math.max(0,Math.min(1,v));
const smooth=(v:number)=>{const x=clamp(v);return x*x*(3-2*x);};

/** Warp only the raised arm of the greeting sprite. The opposite paw still holds its lantern. */
export function plushWaveFrame(image:HTMLImageElement, night:boolean, step:number) {
  if (!step) return;
  const key="wave/"+night+"/"+step;
  const { frames } = frameSet(image);
  const cached=frames.get(key);
  if(cached)return cached;
  const f=xiaoyeFrames[night?3:1], h=174, scale=h/f.h, w=Math.round(f.w*scale);
  const canvas=document.createElement("canvas");canvas.width=w;canvas.height=h;
  const c=canvas.getContext("2d",{willReadFrequently:true})!;
  c.drawImage(image,f.x,f.y,f.w,f.h,0,0,w,h);
  const src=c.getImageData(0,0,w,h),out=c.createImageData(w,h);
  const jointX=(f.paw.x-f.x-25)*scale, jointY=(f.paw.y-f.y+f.paw.h*.86)*scale;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const dx=x-jointX,dy=y-jointY;
    const weight=smooth((dx+4)/16)*(1-smooth((Math.abs(dy)-24)/15));
    const angle=step*.09*weight, cos=Math.cos(angle),sin=Math.sin(angle);
    const sx=Math.round(jointX+dx*cos-dy*sin), sy=Math.round(jointY+dx*sin+dy*cos);
    if(sx<0 || sx>=w || sy<0 || sy>=h)continue;
    const source=(sy*w+sx)*4, target=(y*w+x)*4;
    for(let channel=0;channel<4;channel++)out.data[target+channel]=src.data[source+channel];
  }
  c.putImageData(out,0,0);frames.set(key,canvas);return canvas;
}
export function plushIdleMotion(time:number,night:boolean,quiet:boolean) {
  if(quiet)return {ear:0,blink:0,up:0,swing:0};
  const t=(time+(night?5.25:8.6))%(night?15.6:11.8);
  if(night) {
    const up=t<.7?smooth(t/.7):t<1.45?1:t<2.15?1-smooth((t-1.45)/.7):0;
    const swing=t<1.45 || t>2.7?0:Math.sin((t-1.45)*Math.PI*2/1.25)*(1-(t-1.45)/1.25);
    return {ear:0,blink:0,up:Math.round(up*5),swing:Math.round(swing*3)};
  }
  const ear=t>.24 && t<1.15?Math.sin((t-.24)*Math.PI/.91):0;
  const blink=t>1.18 && t<1.55?Math.sin((t-1.18)*Math.PI/.37):0;
  return {ear:Math.round(ear*4),blink:Math.round(blink*3),up:0,swing:0};
}
export const lampLift=(p:ReturnType<typeof plushIdleMotion>,height:number,mirror:boolean)=>({
  x:(p.up/5*.016 + p.swing/3*.022)*height*(mirror?-1:1),y:-p.up/5*.07*height,
});

/** Pose the original plush, including its actual lantern and yarn stitches, in one pass. */
export function plushIdleFrame(image:HTMLImageElement,night:boolean,pose:ReturnType<typeof plushIdleMotion>) {
  if(!(pose.ear || pose.blink || pose.up || pose.swing))return;
  const key=[night,pose.ear,pose.blink,pose.up,pose.swing].join("/");
  const { frames } = frameSet(image);
  const cached=frames.get(key);
  if(cached)return cached;
  const f=xiaoyeFrames[night?2:0], h=174,w=Math.round(f.w/f.h*h);
  const canvas=document.createElement("canvas");canvas.width=w;canvas.height=h;
  const c=canvas.getContext("2d",{willReadFrequently:true})!;
  c.drawImage(image,f.x,f.y,f.w,f.h,0,0,w,h);
  const src=c.getImageData(0,0,w,h),out=c.createImageData(w,h);
  const pixel=(x:number,y:number)=>(Math.max(0,Math.min(h-1,Math.round(y)))*w+Math.max(0,Math.min(w-1,Math.round(x))))*4;
  const blink=pose.blink/3,shine=lampLift(pose,h,false);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const u=x/w,v=y/h;
    let dx=0,dy=0;
    if(night){
      const lift=(1-smooth((u-.23)/.18))*smooth((v-.37)/.12);
      dx=shine.x*lift;dy=shine.y*lift;
    } else {
      const ear=(1-smooth((u-.33)/.13))*(1-smooth((v-.09)/.15))*smooth((u-.1)/.12);
      dx=ear*pose.ear*.8;dy=ear*pose.ear*.47;
    }
    const s=pixel(x-dx,y-dy),dest=(y*w+x)*4;
    for(let ch=0;ch<4;ch++)out.data[dest+ch]=src.data[s+ch];
    if(!blink)continue;
    for(const [ex,ey,rx,ry] of eyes){
      const nx=(u-ex)/rx,ny=(v-ey)/ry;
      if(nx*nx+ny*ny>1.13)continue;
      const edge=smooth((1.13-nx*nx-ny*ny)/.17);
      const top=pixel(x,(ey-ry*1.15)*h),bottom=pixel(x,(ey+ry*1.18)*h);
      const opening=1-blink*.95,curve=.08-.20*nx*nx;
      const inside=(ny-curve)/opening;
      const useEye=nx*nx+inside*inside<1 && blink<1;
      const sample=pixel(x,(ey+(inside+curve)*ry)*h);
      for(let ch=0;ch<3;ch++){
        const skin=src.data[top+ch]*(.5-ny*.35)+src.data[bottom+ch]*(.5+ny*.35);
        const ink=blink>.99 && Math.abs(ny-curve)<.1 && Math.abs(nx)<.83;
        const value=useEye ? src.data[sample+ch] : ink ? lidColor[ch] : skin;
        out.data[dest+ch]=src.data[s+ch]*(1-edge)+value*edge;
      }
    }
  }
  c.putImageData(out,0,0);frames.set(key,canvas);return canvas;
}

export function preparePlushFrames(image: HTMLImageElement) {
  if (!image.naturalWidth) return;
  const set = frameSet(image);
  if (set.prepared) return;

  const still = { ear: 0, blink: 0, up: 0, swing: 0 };
  for (let ear = 1; ear <= 4; ear++) plushIdleFrame(image, false, { ...still, ear });
  for (let blink = 1; blink <= 3; blink++) plushIdleFrame(image, false, { ...still, blink });
  for (let up = 1; up <= 5; up++) plushIdleFrame(image, true, { ...still, up });
  // The swing follows the lift. Include the brief poses between adjacent lift steps.
  for (const [up, swing] of [[5, 1], [5, 2], [4, 2], [3, 2], [2, 2], [1, 2], [1, 1], [0, 1], [0, -1]]) {
    plushIdleFrame(image, true, { ...still, up, swing });
  }
  for (let step = 1; step <= 6; step++) {
    plushWaveFrame(image, false, step);
    plushWaveFrame(image, true, step);
  }
  set.prepared = true;
}
