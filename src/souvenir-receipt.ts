import type { ItemId } from "./items.ts";
import type { TownInteriorKey } from "./town-interior-id.ts";

export type SouvenirReceipt =
  | { kind: "item"; id: ItemId }
  | { kind: "town"; id: TownInteriorKey; choice?: string }
  | { kind: "letter"; id: string; name: string }
  | { kind: "keepsake"; id: "flower-book" | "courage-card" | "flower-map" | "notebook" | "bouquet" | "garden-tape" };
