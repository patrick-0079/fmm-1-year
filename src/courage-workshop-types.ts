import type { Point } from "./core.ts";

export type WorkshopProp = "flower" | "ring" | "theater" | "bird" | "spool" | "crank"
  | "apple" | "basket" | "bell" | "channel" | "gate" | "irises"
  | "appleSign" | "bamboo" | "gateFrame" | "oakPost" | "restingRing" | "socket" | "cottonKnot" | "puppet";
export type WorkshopPropPainter = (c: CanvasRenderingContext2D, prop: WorkshopProp, x: number,
  y: number, width: number, height?: number) => void;

// Logical coordinates are shared by art, pointer input and keyboard controls.
export interface WorkshopGame {
  readonly title: string;
  readonly finished: boolean;
  readonly replayLabel: string;
  replay(): void;
  hint(keyboard: boolean): string;
  draw(c: CanvasRenderingContext2D, elapsed: number): void;
  pointer(kind: "down" | "move" | "up" | "cancel", at: Point): void;
  key(key: string, repeat: boolean): void;
  /** Advance the scene and return whether the next frame will look different. */
  update?(dt: number, reducedMotion?: boolean): boolean;
}
