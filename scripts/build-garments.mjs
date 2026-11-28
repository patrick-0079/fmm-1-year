import sharp from "sharp";
import { writeFile } from "node:fs/promises";
import { artScale, cellWidth, cellHeight, footStripHeight, footwearIds, jewelryCell, jewelryFrame, jewelryStride, outfits } from "../src/costume-frames.ts";
import { spriteFrames } from "../src/sprite-frames.ts";
import { filename, figures, master, output, raster, readSheet, transparent } from "./wardrobe-sheets.mjs";
import { shoeLayers } from "./build-shoes.mjs";

const clipMasters = {
  heartClip: { source:"heart-clip.svg", width:99, height:136, cell:9 },
  starClip: { source:"star-clip.svg", width:96, height:74, cell:7 },
};
const iconIndex = new URL("../src/wardrobe-icons.json", import.meta.url);

function clipArt(clip, width, height) {
  const source = filename(new URL("../doc/artwork/wardrobe/" + clip.source, import.meta.url));
  return sharp(source, {density:384})
    .resize(width, height, {fit:"contain", background:"#0000"}).ensureAlpha();
}

// Transparent gutters prevent the browser's smoothing filter from sampling a
// neighbouring pin at map and fitting-mirror scales.
async function buildJewelry() {
  const tiles = [];
  for (let cell = 0; cell < 10; cell++) {
    const clip = Object.values(clipMasters).find(entry => entry.cell === cell);
    const source = clip ? clipArt(clip, jewelryCell, jewelryCell)
      : sharp(filename(master("worn-jewelry"))).extract({
          left:cell % 5 * jewelryCell, top:Math.floor(cell / 5) * jewelryCell, width:jewelryCell, height:jewelryCell,
        });
    const {left, top} = jewelryFrame(cell);
    tiles.push({input:await source.png().toBuffer(), left, top});
  }
  await transparent(5*jewelryStride,2*jewelryStride).composite(tiles)
    .webp({lossless:true, effort:6}).toFile(filename(output("worn-jewelry.webp")));
}

await buildJewelry();

const designs = ["base", "rose", "mint", "cloud", "apricot", "sailor", "honey", "witch", "miko"];
if (designs.length !== outfits.length) throw new Error("Missing outfit artwork");
const bodies = [], shoes = [];
for (const [row, name] of designs.entries()) {
  const walk = figures(await readSheet(master(name+"-walk")), 3, 4);
  const rest = figures(await readSheet(master(name+"-rest")), 2, 2);
  const poses = [...walk, rest[2], rest[1], rest[3]];
  for (const [frame, f] of poses.entries()) {
    const sleeping = frame === 14;
    const cellW = sleeping ? 2*cellWidth : cellWidth;
    const maxHeight = frame < 12 ? spriteFrames[frame].h * 43 / 330 : [37,40,38][frame-12];
    const scale = Math.min(maxHeight*artScale/f.height, (cellW-4)/f.width);
    const w=Math.round(f.width*scale), h=Math.round(f.height*scale);
    const art = await raster(f).resize(w,h,{fit:"fill"}).png().toBuffer();
    const left=Math.round((cellW-w)/2), top=sleeping ? Math.round((cellHeight-h)/2) : cellHeight-h;
    bodies.push({input:art,left:frame*cellWidth+left,top:row*cellHeight+top});
    if (!sleeping) {
      const normalized = await transparent(cellWidth,cellHeight).composite([{input:art,left,top}]).raw().toBuffer();
      shoes.push(...await shoeLayers(normalized, row, frame));
    }
  }
}
await transparent(cellWidth*16, cellHeight*designs.length).composite(bodies)
  .webp({quality:93,alphaQuality:100,effort:6}).toFile(filename(output("fufu-garments.webp")));
await transparent(cellWidth*14, footStripHeight*footwearIds.length*designs.length).composite(shoes)
  .webp({quality:92,alphaQuality:100,effort:6}).toFile(filename(output("fufu-footwear.webp")));

const catalogueRows = [
  {sheet:"icons", columns:4, rows:4, names:["wreath","candyClip","headphones","starWings","roseDress","mintCape","ribbonShoes","starShoes",
   "moonBag","berryBag","rabbitSatchel","anniversaryPin","echoBrooch","petBunny","petCat"]},
  {sheet:"starter-icons", columns:4, rows:2, names:["cloudPajamas","apricotNightgown","sailorSet","honeyOveralls","heartClip","fishClip","starClip"]},
  {sheet:"witch-icons", columns:2, rows:2, names:["witchDress","witchHat"]},
  {sheet:"miko-icon", columns:1, rows:1, names:["mikoOutfit"]},
  {sheet:"worn-hat", columns:2, rows:2, names:["hatFront","hatLeft","hatRight","hatRear"]},
  {sheet:"worn-bags", columns:3, rows:2, names:["moonPackRear","berryPackRear","satchelFace","moonPackSide","berryPackSide","satchelEdge"]},
  {sheet:"worn-wreath", columns:2, rows:2, names:["wreathFront","wreathLeft","wreathRight","wreathRear"]},
  {sheet:"starter-headwear", columns:3, rows:3, names:["blueBeret","beretSide","beretRear","ginghamBand","ginghamSide","ginghamRear","strawHat","strawSide","strawRear"]},
  {sheet:"starter-bags-pins", columns:3, rows:3, names:["letterPack","bearPack","compassPack","letterPackSide","bearPackSide","compassPackSide","leafPin","tulipPin","shellPin"]},
  {sheet:"starter-footwear", columns:4, rows:3, names:[null,null,null,"mintSneakers",null,null,null,"honeyRainboots",null,null,null,"pennyLoafers"]},
];
const icons = [], bounds = {}, cell = 144, cols = 6;
for (const {sheet, columns, rows, names} of catalogueRows) {
  const isolated = figures(await readSheet(master(sheet)),columns,rows);
  for (const [index, id] of names.entries()) {
    if (!id) continue;
    const clip = clipMasters[id];
    const f = clip ?? isolated[index];
    const factor=(cell-8)/Math.max(f.width,f.height);
    const w=Math.round(f.width*factor), h=Math.round(f.height*factor);
    const left=(icons.length%cols)*cell+4, top=Math.floor(icons.length/cols)*cell+4;
    const input = clip ? await clipArt(clip,w,h).png().toBuffer()
      : await raster(f).resize(w,h,{fit:"fill"}).png().toBuffer();
    icons.push({input,left,top}); bounds[id]=[left,top,w,h];
  }
}
await transparent(cell*cols,cell*Math.ceil(icons.length/cols)).composite(icons)
  .webp({quality:94,alphaQuality:100,effort:6}).toFile(filename(output("wardrobe-icons.webp")));
await writeFile(iconIndex, "{\n"+Object.entries(bounds).map(([id,box])=>`  "${id}": [${box.join(", ")}]`).join(",\n")+"\n}\n");

// Keep a fixed grid and a shared sole baseline for the companion's stride.
const cat = figures(await readSheet(master("peach")),4,3);
const catLayers = [], catCell = 128;
for (let row=0; row<3; row++) {
  const stride = cat.slice(row*4,row*4+4);
  const scale = Math.min(122/Math.max(...stride.map(f=>f.width)),117/Math.max(...stride.map(f=>f.height)));
  for (const [column,f] of stride.entries()) {
    const w=Math.round(f.width*scale), h=Math.round(f.height*scale);
    catLayers.push({input:await raster(f).resize(w,h,{fit:"fill"}).png().toBuffer(),
      left:column*catCell+Math.round((catCell-w)/2),top:row*catCell+125-h});
  }
}
await transparent(catCell*4,catCell*3).composite(catLayers)
  .webp({quality:93,alphaQuality:100,effort:6}).toFile(filename(output("peach-walk.webp")));
