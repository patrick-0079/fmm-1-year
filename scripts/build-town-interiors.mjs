import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import sharp from "sharp";
import { lightEnergyAt, lightExposure } from "../src/light-falloff.ts";
import silhouettes from "../doc/artwork/town-interiors/masks/props.json" with { type: "json" };
import windows from "../doc/artwork/town-interiors/masks/windows.json" with { type: "json" };

const places = Object.keys(silhouettes);
const phases = ["dawn", "day", "dusk", "night"];
const gutter = 2;
const sourceFolder = new URL("../doc/artwork/town-interiors/", import.meta.url);
const assetFolder = new URL("../src/assets/town-interiors/", import.meta.url);
const conversation = (await readFile(new URL("../doc/artwork/ARTWORK-town-interiors.md", import.meta.url), "utf8")).replaceAll("\r", "");
const phaseNames = { dawn: "清晨", day: "白昼", dusk: "黄昏", night: "星夜" };
const matchingFoot = { 温室花架: "温室花架脚", 温室木玻隔断: "温室隔断", 砖炉和炉膛: "砖炉炉基", 手绘白板脚: "白板两只木脚", 隔音玻璃与底轨: "隔音玻璃底轨" };
// Empty velvet compartments in logical coordinates, four above and three below.
const caseCells = [
  ["florist", 204, 118, 45, 23], ["baker", 253, 118, 44, 23], ["hall", 301, 118, 43, 23], ["maker", 348, 118, 43, 23],
  ["post", 203, 142, 65, 23], ["books", 271, 142, 58, 23], ["radio", 331, 142, 60, 23],
];

function svg(body, scale = 2) {
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${600 * scale}" height="${400 * scale}" viewBox="0 0 600 400">${body}</svg>`);
}

function blind(phase, raised) {
  const slats = raised ? 1 : { dawn: 6, day: 3, dusk: 8, night: 13 }[phase];
  let wood = '';
  for (let i = 0; i < slats; i++) {
    const y = 55.5 + i * 1.65;
    wood += `<path d="M404 ${y}Q438 ${y + .6} 479 ${y - .2}" fill="none" stroke="#805834" stroke-width="1.65"/><path d="M405 ${y - .4}Q437 ${y + .25} 478 ${y - .65}" fill="none" stroke="#d7b378" stroke-width=".65"/>`;
  }
  const edge = 55.5 + slats * 1.65;
  return wood + `<path d="M416 55V${edge}m48 -${edge - 55}V${edge}M477 55v${raised ? 9 : 24}" fill="none" stroke="#765536" stroke-width=".8"/><circle cx="477" cy="${raised ? 65 : 80}" r="1.4" fill="#d9ac61" stroke="#815832" stroke-width=".7"/>`;
}

async function sky(rgb, alpha, rect, phase) {
  const { width, height } = rect;
  const pixels = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < alpha.length; i++) {
    const r = rgb[i * 3], g = rgb[i * 3 + 1], b = rgb[i * 3 + 2];
    const light = (.26 * r + .54 * g + .2 * b) / 255;
    const horizon = (rect.top + Math.floor(i / width)) / 205;
    let red = r, green = g, blue = b;
    if (phase === "dawn") {
      red = r * .76 + 64 * light; green = g * .82 + 36 * light; blue = b * .81 + 39 * light;
    } else if (phase === "dusk") {
      red = r * .48 + light * (85 + 55 * horizon); green = g * .49 + light * (42 + 39 * horizon);
      blue = b * .48 + light * (51 - 14 * horizon);
    } else if (phase === "night") {
      red = r * .16 + 13 * light; green = g * .20 + 18 * light; blue = b * .30 + 33 * light;
    }
    pixels[i * 4] = Math.round(red); pixels[i * 4 + 1] = Math.round(green);
    pixels[i * 4 + 2] = Math.round(blue); pixels[i * 4 + 3] = alpha[i];
  }
  return sharp(pixels, { raw: { width, height, channels: 4 } }).png().toBuffer();
}

// Logical map coordinates. Each pool falls from a visible fixture onto its own work surface.
const roomLamps = {
  florist: [{ x: 190, y: 72, rx: 142, ry: 123, glass: "sconce", trim: "#536a53" }],
  baker: [{ x: 76, y: 122, rx: 155, ry: 99, glass: "embers" }],
  maker: [{ x: 320, y: 166, rx: 146, ry: 94, glass: "task" }],
  post: [{ x: 163, y: 73, rx: 144, ry: 117, glass: "sconce", trim: "#876247" }],
  books: [{ x: 378, y: 76, rx: 154, ry: 119, glass: "sconce", trim: "#716448" }],
  radio: [{ x: 70, y: 122, rx: 139, ry: 97, glass: "shade" }],
  hall: [
    { x: 173, y: 66, rx: 100, ry: 102, glass: "lantern" },
    { x: 380, y: 73, rx: 74, ry: 87, glass: "shade" },
    { x: 399, y: 66, rx: 98, ry: 102, glass: "lantern" },
    { x: 413, y: 74, rx: 74, ry: 87, glass: "shade" },
  ],
};

function wallSconce({ x, y, trim }) {
  // Spun metal cap, wall shoe and a fluted milk-glass globe.
  return `<g transform="translate(${x} ${y})" stroke-linejoin="round">
    <path d="M-2 -17Q0 -20 2 -17V-6H-2Z" fill="${trim}" stroke="#554c45"/>
    <path d="M0 -15L-5 -12V-8" stroke="#a98853" stroke-width="2" fill="none"/>
    <path d="M-8 -4Q-7 -8 -4 -9H0Q4 -7 6 -4Z" fill="${trim}" stroke="#554c45"/>
    <path d="M-7 -3Q-8 2 -5 6L-2 8 2 7Q6 3 5 -3Z" fill="#deca91" stroke="#806e51"/>
    <path d="M-5 -2Q-6 3 -3 5M2 -2Q3 2 1 5" stroke="#f7edc6" stroke-width="1.3" fill="none"/>
    <path d="M-3 7H2L1 9H-2Z" fill="#826744"/>
  </g>`;
}

const litGlass = {
  sconce: '<path d="M-6 -3H4Q5 3 1 6L-2 7Q-7 3 -6 -3Z"/>',
  embers: '<path d="M-12 1L-9 -1 -6 0 -5 -4 -2 -1 1 -2 3 -6 5 -2 9 -3 8 0 13 1 9 3 -8 3Z" fill="#ffac52"/>',
  task: '<ellipse rx="4.6" ry="1.4" transform="rotate(24)"/>',
  shade: '<ellipse rx="5" ry="1.7"/>',
  lantern: '<path d="M-2.9 -4H2.7L2 3.6H-2Z"/>',
};
async function light(phase, place) {
  const settings = { dawn: ["#fff0bd", .13, "#bb8993", .11], day: ["#ffffff", 0, "#ffffff", 0],
    dusk: ["#c498ac", .15, "#736583", .27], night: ["#343d67", .53, "#252b51", .59] };
  const [a, ao, b, bo] = settings[phase];
  const power = phase === "night" ? 1 : phase === "dusk" ? .38 : 0;
  const wash = svg(`<defs><linearGradient id="wash" x2=".75" y2="1"><stop stop-color="${a}" stop-opacity="${ao}"/><stop offset="1" stop-color="${b}" stop-opacity="${bo}"/></linearGradient></defs>
    <rect width="600" height="400" fill="url(#wash)"/>`, 1);
  if (!power) return wash;

  const lamps = roomLamps[place];
  const {data, info} = await sharp(wash).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  const warmth = [255, 210, 141];
  for (let y = 0; y < info.height; y++) for (let x = 0; x < info.width; x++) {
    let energy = 0;
    for (const lamp of lamps) {
      const dx = (x + .5 - lamp.x) / lamp.rx;
      const dy = (y + .5 - lamp.y) / (y < lamp.y ? lamp.ry * .75 : lamp.ry);
      energy += lightEnergyAt(dx * dx + dy * dy);
    }
    if (!energy) continue;
    const exposure = power * lightExposure(energy);
    // Place one warm spill over the remaining cool shade; the glass core is drawn separately.
    const i = 4 * (y * info.width + x), warmAlpha = .47 * exposure;
    const shade = data[i + 3] / 255 * (1 - exposure) * (1 - warmAlpha);
    const alpha = warmAlpha + shade;
    for (let ch = 0; ch < 3; ch++) data[i + ch] = Math.round((warmth[ch] * warmAlpha + data[i + ch] * shade) / alpha);
    data[i + 3] = Math.round(alpha * 255);
  }
  const glass = lamps.map(l => `<g transform="translate(${l.x} ${l.y})" fill="#fff5c7">${litGlass[l.glass]}</g>`).join("");
  return sharp(data, {raw:info}).composite([{input:svg(`<g opacity="${power}">${glass}</g>`, 1)}]).png().toBuffer();
}

async function compile(place) {
  const source = await readFile(new URL(place + ".svg", sourceFolder), "utf8");
  const plan = JSON.parse(source.match(/<metadata id="review-geometry">([^<]+)<\/metadata>/)[1]);
  const walls = Array.from(source.matchAll(/<polygon points="([^"]+)" data-name="([^"]+)"/g),
    ([, points, label]) => ({ label, points: points.split(" ").map(pair => pair.split(",").map(Number)) }));
  const title = source.match(/<title id="title">([^<]+) ·/)[1];
  const roomText = conversation.split(/^## /m).find(section => section.startsWith(title + "\n"));
  const lines = Object.fromEntries(Array.from(roomText.matchAll(/^\| ([^|\r\n]+) \| ([^|\r\n]+) \|\r?$/gm),
    ([, heading, line]) => [heading, line.replace(/^“|”$/g, "")]));
  const chat = {
    phases: Object.fromEntries(Object.keys(plan.shifts).map(phase => [phase, lines[phaseNames[phase] + "开场"]])),
    familiar: [lines.熟客话题一, lines.熟客话题二],
  };
  if ([...Object.values(chat.phases), ...chat.familiar].some(line => !line)) throw Error("Missing dialogue " + place);
  const original = await readFile(new URL("daylight-concepts/" + place + ".png", sourceFolder));
  const meta = await sharp(original).metadata();
  if (meta.width !== 1200 || meta.height !== 800) throw Error("Unexpected painting size: " + place);
  const sprites = new Map();
  async function register(buffer, left = 0, top = 0) {
    const { width, height } = await sharp(buffer).metadata();
    const hash = createHash("sha256").update(buffer).digest("hex");
    if (!sprites.has(hash)) sprites.set(hash, { buffer, width, height });
    return () => { const p = sprites.get(hash); return [p.x, p.y, width, height, left, top]; };
  }

  async function trimmed(buffer, scale = 2) {
    const { data, info } = await sharp(buffer).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    let l = info.width, t = info.height, r = -1, b = -1;
    for (let y = 0; y < info.height; y++) for (let x = 0; x < info.width; x++) {
      if (!data[(y * info.width + x) * 4 + 3]) continue;
      l = Math.min(l, x); t = Math.min(t, y); r = Math.max(r, x); b = Math.max(b, y);
    }
    if (r < l) return register(await sharp({ create: { width: 1, height: 1, channels: 4, background: "#00000000" } }).png().toBuffer());
    const crop = await sharp(data, { raw: info }).extract({ left: l, top: t, width: r - l + 1, height: b - t + 1 }).png().toBuffer();
    return register(crop, l / scale, t / scale);
  }

  const frames = { scale: 2, backgrounds: {}, skies: {}, lights: {}, props: [] };
  let base = original;
  if (place === "hall") {
    const empty = await readFile(new URL("empty-case.webp", sourceFolder));
    const inserts = [[59, 163, 180, 84], [255, 163, 177, 84], [446, 163, 174, 84], [634, 163, 171, 84], [59, 259, 254, 89], [329, 259, 227, 89], [571, 259, 234, 89]];
    const layers = [];
    frames.collection = {};
    for (const [i, [key, x, y, w, h]] of caseCells.entries()) {
      const rect = { left: x * 2, top: y * 2, width: w * 2, height: h * 2 };
      frames.collection[key] = [x, y, w, h];
      const [left, top, width, height] = inserts[i];
      const input = await sharp(empty).extract({ left, top, width, height }).resize(rect.width, rect.height, { fit: "fill" }).png().toBuffer();
      layers.push({ input, left: rect.left, top: rect.top });
    }
    base = await sharp(original).composite(layers).png().toBuffer();
  }
  const sconces = roomLamps[place].filter(lamp => lamp.glass === "sconce");
  if (sconces.length) base = await sharp(base).composite([{ input: svg(sconces.map(wallSconce).join("")) }]).png().toBuffer();
  const backdrop = await register(base);
  const [left, top, width, height, maskTop] = windows[place];
  const glass = { left, top, width, height };
  const glassRGB = await sharp(base).extract(glass).removeAlpha().raw().toBuffer();
  const glassAlpha = await sharp(await readFile(new URL("masks/windows.png", sourceFolder)))
    .extract({ left: 0, top: maskTop, width, height }).extractChannel(0).raw().toBuffer();
  if (place === "books") frames.blind = { lowered: {}, raised: {} };
  for (const phase of phases) {
    frames.backgrounds[phase] = backdrop;
    frames.lights[phase] = await trimmed(await light(phase, place), 1);
    const exterior = await sky(glassRGB, glassAlpha, glass, phase);
    frames.skies[phase] = await register(exterior, left / 2, top / 2);
    if (frames.blind) {
      const rect = { left: 802, top: 104, width: 164, height: 101 };
      for (const state of ["lowered", "raised"]) {
        const slats = await sharp(svg(blind(phase, state === "raised"))).extract(rect).png().toBuffer();
        const patch = await sharp(base).extract(rect).composite([
          { input: exterior, left: left - rect.left, top: top - rect.top }, { input: slats },
        ]).png().toBuffer();
        frames.blind[state][phase] = await register(patch, rect.left / 2, rect.top / 2);
      }
    }
  }
  const maskSheet = await readFile(new URL("masks/" + place + ".png", sourceFolder));
  if (walls.length !== silhouettes[place].length) throw Error("Missing prop silhouette for " + place);
  let maskY = 0;
  for (const [i, [name, left, top, width, height]] of silhouettes[place].entries()) {
    if ((matchingFoot[name] ?? name) !== walls[i].label) throw Error("Mismatched footprint: " + name);
    // The boom is bolted to the mixing desk. Its narrow base still blocks feet independently.
    const support = place === "radio" && name === "话筒底座" ? walls.find(wall => wall.label === "调音台") : walls[i];
    const depth = Math.max(...support.points.map(p => p[1]));
    const rgb = await sharp(base).extract({ left, top, width, height }).removeAlpha().png().toBuffer();
    const alpha = await sharp(maskSheet).extract({ left: 0, top: maskY, width, height }).extractChannel(0).raw().toBuffer();
    const sprite = await sharp(rgb).joinChannel(alpha, { raw: { width, height, channels: 1 } }).png().toBuffer();
    const frame = await register(sprite, left / 2, top / 2);
    maskY += height;
    frames.props.push({ name, depth, variants: Object.fromEntries(phases.map(p => [p, frame])) });
  }

  if ((await sharp(maskSheet).metadata()).height !== maskY) throw Error("Unused silhouette rows in " + place);
  const atlasWidth = 1720;
  let x = 0, y = 0, shelf = 0;
  const layers = [];
  for (const sprite of [...sprites.values()].sort((a, b) => b.height - a.height)) {
    const cellWidth = sprite.width + 2 * gutter;
    if (x + cellWidth > atlasWidth) { x = 0; y += shelf; shelf = 0; }
    sprite.x = x + gutter; sprite.y = y + gutter;
    layers.push({ input: sprite.buffer, left: sprite.x, top: sprite.y });
    x += cellWidth;
    shelf = Math.max(shelf, sprite.height + 2 * gutter);
  }
  const pixels = await sharp({ create: { width: atlasWidth, height: y + shelf, channels: 4, background: "#00000000" } })
    .composite(layers).webp({ quality: 91, alphaQuality: 100, smartSubsample: true, effort: 5 }).toBuffer();
  await writeFile(new URL(place + ".webp", assetFolder), pixels);
  console.log(place, atlasWidth + "×" + (y + shelf), Math.round(pixels.length / 1024) + " KiB");
  return { title, plan, walls, chat, art: JSON.parse(JSON.stringify(frames, (_, v) => typeof v === "function" ? v() : v)) };
}

await mkdir(assetFolder, { recursive: true });
const data = {};
for (const place of places) data[place] = await compile(place);
await writeFile(new URL("../src/town-interiors.generated.json", import.meta.url),
  "{\n" + places.map(place => "  " + JSON.stringify(place) + ": " + JSON.stringify(data[place])).join(",\n") + "\n}\n");
