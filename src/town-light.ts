import { applyFixtureLighting, drawLightTransition } from "./light-field.ts";
import type { Phase } from "./day.ts";
import { sceneLights } from "./lights.ts";
import { daylightMix } from "./daylight-mix.ts";
import { drawFirefly, fireflyDrift } from "./firefly-art.ts";
export { daylightMix as townLightMix } from "./daylight-mix.ts";
const palettes: Record<Phase, [string, string, string, number]> = {
  dawn: ["#ffe3a286", "#ffd6b032", "#a1c8c039", 0.14],
  day: ["#fff8da0b", "#fff4c208", "#e6f6ff08", 0],
  dusk: ["#db99aa63", "#bd9bbe48", "#7e82b477", 0.38],
  night: ["#4372a691", "#515f9689", "#705f9992", 1],
};
const skies = new Map<Phase, HTMLCanvasElement>();
function sky(phase: Phase) {
  const cached = skies.get(phase);
  if (cached) return cached;
  const image = document.createElement("canvas");
  image.width = 768;
  image.height = 512;
  const c = image.getContext("2d")!;
  c.scale(0.5, 0.5);
  const [west, mid, east, power] = palettes[phase];
  const field = c.createLinearGradient(
    phase === "dawn" ? 1536 : 0,
    30,
    phase === "dawn" ? 0 : 1536,
    830,
  );
  field.addColorStop(0, west);
  field.addColorStop(0.55, mid);
  field.addColorStop(1, east);
  c.fillStyle = field;
  c.fillRect(0, 0, 1536, 1024);
  applyFixtureLighting(c, 1536, 1024, sceneLights.town, power);
  skies.set(phase, image);
  return image;
}

export function prepareTownLight() {
  for (const phase of Object.keys(palettes) as Phase[]) sky(phase);
}

export function drawTownLight(
  c: CanvasRenderingContext2D,
  hour: number,
  time: number,
  still: boolean,
) {
  const { from, to, mix } = daylightMix(hour);
  c.save();
  c.imageSmoothingEnabled = true;
  const first = sky(from);
  drawLightTransition(c, first, mix > 0 ? sky(to) : first, mix, 1536, 1024);
  const night = (from === "night" ? 1 - mix : 0) + (to === "night" ? mix : 0);
  if (night > 0.05) {
    // Quiet fireflies over the water and hedges, not across the whole street.
    const t = still ? 0 : time;
    for (const [bx, by] of [
      [289, 612],
      [558, 509],
      [782, 440],
      [1056, 693],
      [1321, 814],
    ])
      for (let i = 0; i < 3; i++) {
        const phase = bx / 35 + i * 2.7;
        const drift = fireflyDrift(t, phase, 1.3);
        c.globalAlpha = night;
        drawFirefly(c, bx + (i - 1) * 16 + drift.x, by + Math.cos(phase) * 7 + drift.y, t, phase, .64, .86);
      }
  }
  c.restore();
}
