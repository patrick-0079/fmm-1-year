export const gardenFilm = {
  title: "芙芙的周年放映",
  src: "https://cdn.xn--nemu-k77ja176r.space/1-year/video/fmm-1-year-video-compressed.mp4",
};
// Local display coordinates. The painted TV is tilted, so its world placement
// comes from all four inner corners, rather than an axis-aligned rectangle.
const screenWidth = 105;
export const gardenScreen = { x: 0, y: 0, w: screenWidth, h: screenWidth * 3 / 4 };
const artScale = 900 / 1536;
const mapPoints = (points: number[][]) => points.map(([x, y]) => ({ x: x * artScale, y: y * artScale }));
export const gardenScreenCorners = mapPoints([
  [1130, 285.75], // top left, measured on anniversary-garden-tree-free.webp
  [1309, 296.75], // top right
  [1309, 431], // bottom right
  [1130, 420], // bottom left
]);

// Source-pixel contours on the garden map. The base still meets the ground at the old depth.
export const televisionSilhouette = mapPoints([
  [1094,437],[1094,352],[1089,350],[1086,345],[1089,324],[1101,324],
  [1101,274],[1105,269],[1112,270],[1116,274],[1120,271],[1127,269],
  [1204,274],[1204,267],[1210,262],[1217,261],[1213,255],[1211,252],
  [1214,250],[1216,251],[1217,253],[1216,255],[1219,261],[1222,262],
  [1225,254],[1224,253],[1225,251],[1227,250.5],[1229,251],[1230,254],
  [1228,255],[1225,261],[1234,261],[1238,264],[1238,276],
  [1318,281],[1324,284],[1328,285],[1332,280],[1338,283],[1340,288],
  [1341,344],[1342,437],[1352,451],[1338,478],[1311,476],[1113,464],[1094,457],
]);

// The thin cable and star tips occlude actors without pulling in the grass between them.
const cable = [
  [1109,271],[1121,268],[1135,262],[1149,257],[1163,254],[1177,254],
  [1191,258],[1205,259],[1219,256],[1232,256],[1245,259],[1257,264],
  [1269,267],[1286,267],[1302,270],[1318,275],[1335,283],
];
const stars = [[1135,266,7],[1164,254,8.2],[1188,258,5],[1254,265,5.8],[1278,268,8.4],[1309,271,6.8]];
export const televisionFragments = [
  televisionSilhouette,
  mapPoints([
    ...cable.map(([x, y]) => [x, y - 1.3]),
    ...cable.slice().reverse().map(([x, y]) => [x, y + 1.3]),
  ]),
  ...stars.map(([x, y, radius]) => mapPoints(Array.from({ length: 10 }, (_, i) => {
    const angle = (i / 5 - .5) * Math.PI;
    const distance = radius * (i % 2 ? .49 : 1) + .65;
    return [x + Math.cos(angle) * distance, y + Math.sin(angle) * distance];
  }))),
];

export const gardenCinemaDepth = 273;
const outline = televisionFragments.flat();
const silhouetteX = outline.map(p => p.x);
const silhouetteY = outline.map(p => p.y);
export const televisionBounds = {
  left: Math.min(...silhouetteX),
  right: Math.max(...silhouetteX),
  top: Math.min(...silhouetteY),
  bottom: Math.max(...silhouetteY),
};

export function gardenCinemaFocus(canvasWidth: number, canvasHeight: number, clearHeight: number, maxZoom: number) {
  const { left, right, top, bottom } = televisionBounds;
  const frameHeight = 400 * clearHeight / canvasHeight;
  const marginX = Math.min(12, canvasWidth / 8) * 600 / canvasWidth;
  const marginY = Math.min(12, clearHeight / 8) * 400 / canvasHeight;
  const zoom = Math.min(maxZoom, (600 - 2 * marginX) / (right - left), (frameHeight - 2 * marginY) / (bottom - top));
  return {
    point: { x: (left + right) / 2, y: (top + bottom) / 2 + (400 - frameHeight) / (2 * zoom) },
    zoom,
  };
}
