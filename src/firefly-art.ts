/** A lantern beetle in flight, with smoke-blue hindwings and a glowing tail. */
let lanternHalo: HTMLCanvasElement | undefined;
function halo() {
  if (lanternHalo) return lanternHalo;
  const tile = document.createElement("canvas");
  tile.width = tile.height = 64;
  const g = tile.getContext("2d")!;
  const light = g.createRadialGradient(32, 32, 1, 32, 32, 32);
  light.addColorStop(0, "#fff9b9ef");
  light.addColorStop(.2, "#e8ff8bb0");
  light.addColorStop(.5, "#beef7055");
  light.addColorStop(1, "#a2db5e00");
  g.fillStyle = light;
  g.fillRect(0, 0, 64, 64);
  return lanternHalo = tile;
}

export function drawFirefly(
  c: CanvasRenderingContext2D, x: number, y: number, time: number, phase: number, scale = 1, opacity = 1,
) {
  const breath = .5 + .5 * Math.sin(time * (1.6 + phase % 3 * .1) + phase * 2.17);
  const pulse = .32 + .68 * breath * breath;
  const radius = 6 + 5 * pulse;
  const tilt = Math.sin(time * .57 + phase) * .7 + (Math.cos(phase) > 0 ? .55 : -.55);
  c.save();
  c.globalAlpha *= opacity;
  c.translate(x, y);
  c.scale(scale, scale);
  c.rotate(tilt);
  c.save();
  c.globalCompositeOperation = "screen";
  c.globalAlpha *= pulse;
  c.drawImage(halo(), -radius, 2 - radius, radius * 2, radius * 2);
  c.restore();

  // The wings hinge at the thorax. The two amber wing covers stay close to the body.
  c.globalCompositeOperation = "source-over";
  c.save();
  c.scale(.7 + .3 * Math.cos(time * 15 + phase), 1);
  c.fillStyle = "#c3e5dccc";
  c.strokeStyle = "#57797ac7";
  c.lineWidth = .45;
  for (const side of [-1, 1]) {
    c.beginPath();
    c.moveTo(side * .6, -1.3);
    c.bezierCurveTo(side * 2.1, -2.4, side * 4.7, -1.8, side * 4.8, -.4);
    c.bezierCurveTo(side * 4.6, .9, side * 2.3, .7, side * .6, -.55);
    c.fill(); c.stroke();
  }
  c.restore();
  c.fillStyle = "#354943";
  c.beginPath(); c.ellipse(0, -.2, 1.3, 2.6, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = "#bd8156";
  c.fillRect(-.95, -1.4, 1.9, 1);
  c.fillStyle = "#343c31";
  c.beginPath(); c.arc(0, -2.25, .88, 0, Math.PI * 2); c.fill();
  c.fillStyle = "#dbed7f";
  c.beginPath(); c.ellipse(0, 1.95, 1.18, 1.53, 0, 0, Math.PI * 2); c.fill();
  c.globalAlpha *= .45 + .55 * pulse;
  c.fillStyle = "#ffffc8";
  c.beginPath(); c.ellipse(-.18, 2.05, .72, .97, 0, 0, Math.PI * 2); c.fill();
  c.restore();
}

/** Each insect crosses its patch on a different rising and falling curve. */
export function fireflyDrift(time: number, phase: number, spread = 1) {
  return {
    x: (Math.sin(time * .48 + phase * 1.9) * 7 + Math.sin(time * 1.07 + phase) * 2) * spread,
    y: (Math.sin(time * .63 + phase * 2.3) * 4.1 + Math.cos(time * .28 + phase) * 2) * spread,
  };
}
