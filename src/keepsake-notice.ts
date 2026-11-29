import { paintAchievementArt } from "./achievement-art";
import bouquetUrl from "./assets/qingya-bouquet.webp";
import envelopeUrl from "./assets/stationery-sealed.webp";
import { drawItem, whenWardrobeReady } from "./item-art";
import { ITEMS } from "./items";
import { journalCoverMarkup } from "./ruin-journal";
import type { SouvenirReceipt } from "./souvenir-receipt";
import { drawTownKeepsake, prepareTownKeepsakeArt, townKeepsakeArtReady } from "./town-keepsake-art";
import { townKeepsakeInfo } from "./town-keepsakes";
import { xiaoyeMapCover } from "./xiaoye-map";
import "./keepsake-notice.css";

const names = {
  "flower-book": "七色花谱", "courage-card": "古树花园立体卡", "flower-map": "小叶子的手绘地图",
  notebook: "遗迹手记", bouquet: "青芽的洋桔梗", "garden-tape": "周年录像带",
};

export function keepsakeNoticeName(receipt: SouvenirReceipt): string {
  switch (receipt.kind) {
    case "item": return ITEMS[receipt.id].name;
    case "town": return townKeepsakeInfo[receipt.id].name;
    case "letter": return receipt.name;
    case "keepsake": return names[receipt.id];
  }
}

export function renderKeepsakeNotice(root: HTMLElement, receipt: SouvenirReceipt) {
  root.replaceChildren();
  if (receipt.kind === "item" || receipt.kind === "town") {
    const canvas = document.createElement("canvas");
    canvas.width = receipt.kind === "town" ? 48 : 80;
    canvas.height = receipt.kind === "town" ? 52 : 80;
    root.append(canvas);
    const c = canvas.getContext("2d");
    if (!c) return;
    if (receipt.kind === "item") {
      whenWardrobeReady(() => drawItem(c, receipt.id, 2, 2, 76, 76));
    } else {
      const draw = () => drawTownKeepsake(c, receipt.id, receipt.choice);
      if (townKeepsakeArtReady()) draw();
      else void prepareTownKeepsakeArt().then(ready => { if (ready) draw(); });
    }
    return;
  }
  if (receipt.kind === "letter" || receipt.id === "bouquet") {
    const image = document.createElement("img");
    image.alt = "";
    image.src = receipt.kind === "letter" ? envelopeUrl : bouquetUrl;
    root.append(image);
    return;
  }
  switch (receipt.id) {
    case "courage-card":
      root.innerHTML = '<span class="courage-card-cover"><i class="paper-cut paper-tree"></i></span>';
      break;
    case "flower-book":
      root.innerHTML = '<span class="bag-flower-cover"><i></i></span>';
      break;
    case "flower-map":
      root.innerHTML = xiaoyeMapCover();
      break;
    case "notebook":
      root.innerHTML = journalCoverMarkup;
      break;
    case "garden-tape":
      root.innerHTML = '<canvas data-stamp-art="garden-tape" width="32" height="32"></canvas>';
      paintAchievementArt(root);
      break;
  }
}
