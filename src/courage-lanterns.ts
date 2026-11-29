// Glass, iron stem and socket are one fixture. Each socket sits on the cap of
// the illustrated post. Both the sorting depth and collision come from its base.
export const courageLanterns = [
  {x:607, y:826, mount:845, foot:919, halfWidth:9},
  {x:742, y:826, mount:845, foot:919, halfWidth:9},
  {x:839, y:482, mount:500, foot:517, halfWidth:7},
  {x:993, y:482, mount:500, foot:517, halfWidth:7},
  {x:1110, y:149, mount:166, foot:188, halfWidth:4},
  {x:1157, y:149, mount:166, foot:188, halfWidth:4},
];

export const courageLampFootprints = courageLanterns.map(({x, foot, halfWidth}) => ({
  label:"园灯柱脚", x:x-halfWidth, y:foot-4, w:halfWidth*2, h:4,
}));

export const courageLanternLayers = courageLanterns.map(({x, y, mount, foot}) => ({
  y: foot + .75,
  outline: typeof Path2D === "undefined" ? undefined : new Path2D(
    `M${x-1} ${y-9}h2v2h2v2h2v2h-1v9h-1v2h-1V${mount-2}h2v3h-8v-3h2V${y+8}h-1v-2h-1v-9h-1v-2h2v-2h2Z`
  ),
  draw(c: CanvasRenderingContext2D) {
    c.fillStyle = "#4c422f";
    c.fillRect(x-2, y+6, 4, mount-y-6);
    c.fillRect(x-4, mount-2, 8, 3);
    c.fillStyle = "#aa8554";
    c.fillRect(x-1, y+8, 1, mount-y-10);
    c.fillRect(x-3, mount-2, 6, 1);
    c.fillStyle = "#4c422f";
    c.fillRect(x-1, y-9, 2, 3);
    c.fillRect(x-3, y-7, 6, 3);
    c.fillRect(x-5, y-5, 10, 2);
    c.fillRect(x-4, y-3, 8, 9);
    c.fillRect(x-3, y+6, 6, 2);
    c.fillStyle = "#ba965b";
    c.fillRect(x-3, y-6, 5, 1);
    c.fillRect(x-3, y+5, 6, 1);
    c.fillStyle = "#f2c480";
    c.fillRect(x-3, y-3, 6, 8);
    c.fillStyle = "#fff2c4";
    c.fillRect(x-2, y-2, 2, 5);
    c.fillStyle = "#9d7649";
    c.fillRect(x+1, y-3, 1, 8);
  },
}));
