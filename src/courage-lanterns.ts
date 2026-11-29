// The glass is mounted on a fence or bridge post; the post owns the collision.
export const courageLanterns = [
  {x: 607, y: 858, foot: 920}, {x: 742, y: 859, foot: 920},
  {x: 839, y: 496, foot: 525}, {x: 993, y: 496, foot: 525},
  {x: 1110, y: 165, foot: 186}, {x: 1156, y: 165, foot: 186},
];

export const courageLanternLayers = courageLanterns.map(({x, y, foot}) => ({
  y: foot,
  draw(c: CanvasRenderingContext2D) {
    c.fillStyle = "#63472e";
    c.fillRect(x - 3, y - 6, 6, 2);
    c.fillRect(x - 5, y - 4, 10, 2);
    c.fillRect(x - 4, y - 2, 8, 8);
    c.fillRect(x - 3, y + 6, 6, 2);
    c.fillStyle = "#efbd79";
    c.fillRect(x - 3, y - 2, 6, 6);
    c.fillStyle = "#fff1bd";
    c.fillRect(x - 2, y - 1, 2, 4);
    c.fillStyle = "#987149";
    c.fillRect(x, y - 2, 1, 7);
  },
}));
