import cakeUrl from "./assets/anniversary-cake.webp";
import fufuUrl from "./assets/fufu-garments.webp";
import { gardenScreen } from "./cinema-config";
import { costumeFrame } from "./costume-frames";
import { sceneImage } from "./texture-cache";

const fufu = sceneImage(fufuUrl), cake = sceneImage(cakeUrl);
let poster: HTMLCanvasElement | undefined;
for (const image of [fufu, cake])
  image.addEventListener("load", () => { poster = undefined; }, { once: true });

/** A printed poster at four times the map resolution, still crisp in the tilted TV. */
export function anniversaryPoster() {
  if (poster) return poster;
  const { w, h } = gardenScreen;
  const canvas = document.createElement("canvas");
  canvas.width = w * 4;
  canvas.height = h * 4;
  const c = canvas.getContext("2d")!;
  c.scale(4, 4);

  const paper = c.createLinearGradient(0, h, w, 0);
  paper.addColorStop(0, "#f9bcca");
  paper.addColorStop(.55, "#ffded2");
  paper.addColorStop(1, "#fff0d5");
  c.fillStyle = paper;
  c.fillRect(0, 0, w, h);
  c.fillStyle = "#fff0da";
  c.beginPath();
  c.ellipse(27, 36, 22, 28, -.18, 0, Math.PI * 2);
  c.fill();

  // Two rows of gingham make a little tablecloth for the cake.
  c.fillStyle = "#ef9dae";
  const table = h - 14;
  c.fillRect(0, table, w, 14);
  c.fillStyle = "#ffdcdc";
  for (let x = 0; x < w; x += 8) {
    c.fillRect(x, table, 4, 7);
    c.fillRect(x + 4, table + 7, 4, 7);
  }
  if (fufu.naturalWidth) {
    const front = costumeFrame(0, 0);
    c.drawImage(fufu, front.x, front.y, front.w, front.h, 2, 10, 44.5, 56.9);
  }
  if (cake.naturalWidth) c.drawImage(cake, 59, 45, 27, 25);

  c.fillStyle = "#b84c70";
  c.textAlign = "center";
  c.font = 'bold 10px "Microsoft YaHei", "PingFang SC", sans-serif';
  c.fillText("芙芙", 72, 23);
  c.fillStyle = "#73314d";
  c.font = 'bold 11.5px "Microsoft YaHei", "PingFang SC", sans-serif';
  c.fillText("一周年快乐", 72, 40);
  c.fillStyle = "#c88047";
  for (const [x, y] of [[52, 16], [92, 15], [41, 10], [93, 55]]) {
    c.beginPath();
    c.moveTo(x, y - 2.8);
    c.lineTo(x + .7, y - .65);
    c.lineTo(x + 2.4, y);
    c.lineTo(x + .7, y + .65);
    c.lineTo(x, y + 2.8);
    c.lineTo(x - .7, y + .65);
    c.lineTo(x - 2.4, y);
    c.lineTo(x - .7, y - .65);
    c.fill();
  }
  poster = canvas;
  return poster;
}
