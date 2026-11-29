import { sceneImage } from "./texture-cache";
import gardensUrl from "./assets/courage-workshop-gardens.webp";
import toolsUrl from "./assets/courage-workshop-tools.webp";
import fittingsUrl from "./assets/courage-workshop-fittings.webp";
import frames from "./courage-workshop-frames.json";
import fittings from "./courage-workshop-fittings.json";
import type { CourageDiscoveryId } from "./courage-discovery-state";
import type { WorkshopProp, WorkshopPropPainter } from "./courage-workshop-types";

const gardens = sceneImage(gardensUrl), tools = sceneImage(toolsUrl);
const gardenFittings = sceneImage(fittingsUrl);
function isFitting(id: WorkshopProp): id is keyof typeof fittings {
  return Object.hasOwn(fittings,id);
}
const panels: Record<CourageDiscoveryId,number> = {
  "courage-hollyhock":0, "courage-birds":1, "courage-theater":2, "courage-sluice":3, "courage-apple-run":4,
};
export const drawWorkshopProp: WorkshopPropPainter = (c,id,x,y,width,height) => {
  const [sheet,frame] = isFitting(id) ? [gardenFittings,fittings[id]] : [tools,frames[id]];
  const [sx,sy,w,h] = frame;
  if(sheet.naturalWidth)c.drawImage(sheet,sx,sy,w,h,x,y,width,height ?? width*h/w);
};
export function drawWorkshopGarden(c: CanvasRenderingContext2D, id:CourageDiscoveryId) {
  const i=panels[id];
  if(gardens.naturalWidth)c.drawImage(gardens,i%2*768,Math.floor(i/2)*344,768,344,0,0,600,270);
}
export function lightWorkshopAtNight(c:CanvasRenderingContext2D,id:CourageDiscoveryId) {
  // The lantern behind the linen lights the stage, while the garden outside
  // it shares the same twilight wash as the posts and moving pieces.
  if(id==="courage-theater"){
    const lamplight=c.createRadialGradient(251,151,53,251,151,277);
    lamplight.addColorStop(0,"#f9c36c0c");lamplight.addColorStop(.57,"#36314b36");
    lamplight.addColorStop(1,"#28294181");c.fillStyle=lamplight;
  } else {
    const dusk=c.createLinearGradient(0,0,0,270);
    dusk.addColorStop(0,"#32385270");dusk.addColorStop(.67,"#38405c54");dusk.addColorStop(1,"#37365361");
    c.fillStyle=dusk;
  }
  c.fillRect(0,0,600,270);
}
