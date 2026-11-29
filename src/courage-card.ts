import type { CourageDiscoveryId } from "./courage-discovery-state";
import "./courage-card.css";

const paperScenes: readonly [CourageDiscoveryId, string, string][] = [
  ["courage-hollyhock", "hollyhock", "系好棉绳的蜀葵"],
  ["courage-birds", "birds", "食环旁的两只山雀"],
  ["courage-theater", "theater", "放映花开的小剧场"],
  ["courage-sluice", "sluice", "溪水润过的鸢尾"],
  ["courage-apple-run", "apple-run", "果园里的木苹果滚道"],
];

export function courageCardCover(count: number) {
  return `<button type="button" class="bag-keepsake" data-courage-card data-count="${count}" data-focus="courage-card">
    <span class="courage-card-cover" aria-hidden="true"><i class="paper-cut paper-tree"></i></span>
    <span>古树花园立体卡</span><small class="bag-mail-count">${count} / 5</small></button>`;
}

export function renderCourageCard(found: readonly CourageDiscoveryId[]) {
  const unfolded = paperScenes.filter(([id]) => found.includes(id));
  const labels = unfolded.map(([, , name]) => name).join("、");
  const cuts = unfolded.map(([, key]) => `<i aria-hidden="true" class="paper-cut paper-${key}"></i>`).join("");
  return `<article class="courage-card" tabindex="-1" data-count="${unfolded.length}" aria-label="古树花园立体卡">
    <header><div><h4>古树花园立体卡</h4><p>已展开 ${unfolded.length} / 5 处纸景</p></div>
      <button type="button" data-keepsakes data-focus="courage-back">返回纪念物</button></header>
    <div class="paper-garden" role="img" aria-label="古树下已经立起了${labels}。">
      <div class="paper-leaf left"></div><div class="paper-leaf right"></div>
      <i aria-hidden="true" class="paper-cut paper-tree"></i>${cuts}
    </div>
    <p class="courage-card-note">${unfolded.length === 5 ? "把花园轻轻合上，五处风景都能带回家。" : labels + "。"} </p>
  </article>`;
}
