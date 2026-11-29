import { sceneImage } from "./texture-cache";
import gardensUrl from "./assets/courage-workshop-gardens.webp";
import toolsUrl from "./assets/courage-workshop-tools.webp";
import frames from "./courage-workshop-frames.json";
import type { CourageDiscoveryId } from "./courage-discovery-state";
import type { WorkshopPropPainter } from "./courage-workshop-types";

const gardens = sceneImage(gardensUrl), tools = sceneImage(toolsUrl);
const panels: Record<CourageDiscoveryId,number> = {
  "courage-hollyhock":0, "courage-birds":1, "courage-theater":2, "courage-sluice":3, "courage-apple-run":4,
};
export const drawWorkshopProp: WorkshopPropPainter = (c,id,x,y,width,height) => {
  const [sx,sy,w,h] = frames[id];
  if(tools.naturalWidth)c.drawImage(tools,sx,sy,w,h,x,y,width,height ?? width*h/w);
};
export function drawWorkshopGarden(c: CanvasRenderingContext2D, id:CourageDiscoveryId, night:boolean) {
  const i=panels[id];
  if(gardens.naturalWidth)c.drawImage(gardens,i%2*768,Math.floor(i/2)*344,768,344,0,0,600,270);
  if(night) {
    c.fillStyle=id==="courage-theater" ? "#37314545" : "#383e604f"; c.fillRect(0,0,600,270);
  }
}
