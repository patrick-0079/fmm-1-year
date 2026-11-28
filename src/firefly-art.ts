let glowTexture: HTMLCanvasElement | undefined;

function fireflyGlow() {
  if (glowTexture) return glowTexture;
  const tile = document.createElement("canvas");
  tile.width = tile.height = 64;
  const c = tile.getContext("2d")!;
  const light = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  light.addColorStop(0, "#fffbd8");
  light.addColorStop(.14, "#fff7c2f5");
  light.addColorStop(.31, "#fff0aeb8");
  light.addColorStop(.56, "#ffeba144");
  light.addColorStop(1, "#ffeba100");
  c.fillStyle = light;
  c.fillRect(0, 0, 64, 64);
  glowTexture = tile;
  return tile;
}

export function drawFirefly(
  c: CanvasRenderingContext2D, x: number, y: number, time: number, phase: number, scale = 1, opacity = 1,
) {
  const size = .5 + .5 * Math.sin(phase * 13.19);
  const breath = .5 + .5 * Math.sin(time * (1.6 + phase % 3 * .1) + phase * 2.17);
  const radius = (4.3 + 4.8 * size) * scale * (.9 + .1 * breath);
  c.save();
  c.globalCompositeOperation = "screen";
  c.globalAlpha *= opacity * (.56 + .44 * breath);
  c.imageSmoothingEnabled = true;
  c.drawImage(fireflyGlow(), x - radius, y - radius, radius * 2, radius * 2);
  c.restore();
}

/** Drift follows a different curve at each location. */
export function fireflyDrift(time: number, phase: number, spread = 1) {
  return {
    x: (Math.sin(time * .48 + phase * 1.9) * 7 + Math.sin(time * 1.07 + phase) * 2) * spread,
    y: (Math.sin(time * .63 + phase * 2.3) * 4.1 + Math.cos(time * .28 + phase) * 2) * spread,
  };
}
