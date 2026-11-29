import { courageStampNames, type CourageDiscoveryId } from "./courage-discovery-state";
import "./courage-card.css";

const paperScenes: readonly [CourageDiscoveryId, string, string][] = [
  ["courage-hollyhock", "hollyhock", "扶起蜀葵"],
  ["courage-birds", "birds", "山雀来吃饭"],
  ["courage-theater", "theater", "花影小剧场"],
  ["courage-sluice", "sluice", "鸢尾水闸"],
  ["courage-apple-run", "apple-run", "木苹果滚道"],
];

export function courageCardCover(count: number) {
  return `<button type="button" class="bag-keepsake" data-courage-card data-count="${count}" data-focus="courage-card">
    <span class="courage-card-cover" aria-hidden="true"><i class="paper-cut paper-tree"></i></span>
    <span>古树花园立体卡</span><small class="bag-mail-count">${count} / ${paperScenes.length}</small></button>`;
}

export function renderCourageCard(found: readonly CourageDiscoveryId[]) {
  const unfolded = paperScenes.filter(([id]) => found.includes(id));
  const labels = unfolded.map(([, , name]) => name).join("、");
  const cuts = unfolded.map(([, key]) => `<i aria-hidden="true" class="paper-cut paper-${key}"></i>`).join("");
  const checklist = paperScenes.map(([id]) => {
    const earned = found.includes(id);
    return `<li class="${earned ? "garden-stamped" : "garden-pending"}"><strong>${courageStampNames[id]}</strong>
      <span><i aria-hidden="true"></i>${earned ? "已盖章" : "待完成"}</span></li>`;
  }).join("");
  return `<article class="courage-card" tabindex="-1" data-count="${unfolded.length}" aria-label="古树花园立体卡">
    <header><div><h4>古树花园立体卡</h4><p>已完成 <strong>${unfolded.length} / ${paperScenes.length}</strong> 处发现</p></div>
      <button type="button" data-keepsakes data-focus="courage-back">返回纪念物</button></header>
    <div class="paper-garden" role="img" aria-label="古树底景${labels ? "。已展开的纸景有" + labels : ""}。">
      <i aria-hidden="true" class="paper-cut paper-tree"></i>${cuts}
    </div>
    <p class="garden-tree-note">古树底景</p>
    <ul class="garden-discovery-list" aria-label="五处发现的勋章">${checklist}</ul>
  </article>`;
}
