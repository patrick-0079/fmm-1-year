import { rainbowFlowers } from "./rainbow-flowers";
import "./flower-book.css";

export function renderFlowerBook(found: readonly string[], preferred: string | null) {
  const collected = rainbowFlowers.filter(f => found.includes(f.id));
  const flower = collected.find(f => f.id === preferred) ?? collected[0];
  const art = (index: number) => `<i class="specimen-art" aria-hidden="true" style="background-position:${index % 4 / 3 * 100}% ${Math.floor(index / 4) * 100}%"></i>`;
  const number = rainbowFlowers.indexOf(flower);
  const [map, location] = flower.place.split(" · ");
  const tabs = rainbowFlowers.map((entry, i) => {
    const known = found.includes(entry.id);
    return known
      ? `<button type="button" data-specimen="${entry.id}" data-focus="specimen-${i}" aria-pressed="${entry.id === flower.id}" aria-label="${entry.name}" style="--ink-color:${entry.color}">${art(i)}<span>${entry.shortName}</span></button>`
      : `<button type="button" data-specimen="" disabled aria-label="第 ${i+1} 页，尚未采集"><i class="empty-specimen" aria-hidden="true"></i><span>待采</span></button>`;
  }).join("");
  return `<section class="bag-flowers" aria-label="七色花谱" data-count="${collected.length}" tabindex="-1">
    <header class="flower-book-heading"><button type="button" data-keepsakes data-focus="keepsakes-back" aria-label="返回纪念物">‹ 纪念物</button><h3>七色花谱</h3><small>已采 ${collected.length} / ${rainbowFlowers.length}</small></header>
    <div class="specimen-spread" style="--ink-color:${flower.color}">
      <figure class="specimen-plate" aria-label="${flower.name}的花朵图鉴"><div class="specimen-sheet">${art(number)}</div><figcaption>第 ${number+1} 页 · ${map}</figcaption></figure>
      <article class="specimen-reading" aria-live="polite" aria-atomic="true" tabindex="0" data-focus="flower-reading">
        <h4 class="specimen-name">${flower.name}</h4><p class="specimen-meaning">花语<span>${flower.meaning}</span></p>
        <p class="specimen-verse">${flower.verse}</p><p class="specimen-place"><span>采集地</span>${location}</p>
      </article>
    </div>
    <nav class="flower-book-tabs" aria-label="选读花页">${tabs}</nav>
  </section>`;
}
