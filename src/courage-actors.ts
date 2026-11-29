// The two garden paintings are both 1536 × 1024. Their world widths are 1440 and 900.
export const courageActorScale = 1440 / 900;

// Space around the feet for the complete dressed sprite, even while leaning or stumbling.
export const courageActorBounds = {
  x: -40 * courageActorScale, y: -60 * courageActorScale,
  w: 80 * courageActorScale, h: 76 * courageActorScale,
};
