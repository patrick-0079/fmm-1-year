import type { Point } from "./core.ts";
export interface GardenTree extends Point {
  scale: number;
  species: "apple" | "oak" | "birch" | "crabapple";
}
export const challengeTrees: GardenTree[] = [
  { x: 153, y: 159, scale: 1.2, species: "oak" },
  { x: 300, y: 150, scale: 1, species: "birch" },
  { x: 665, y: 150, scale: 1.2, species: "crabapple" },
  { x: 278, y: 435, scale: 1.1, species: "crabapple" },
  { x: 639, y: 429, scale: 1.1, species: "birch" },
  { x: 745, y: 230, scale: 0.9, species: "oak" },
  { x: 143, y: 363, scale: 0.95, species: "birch" },
  { x: 550, y: 370, scale: 1, species: "oak" },
];
