import type { BaseSceneId } from "./maps";

// Small signposts remain legible on the narrow landscape rail.
const destinations: Record<BaseSceneId, [name: string, activity: string, art: string]> = {
  room: ["晚安小屋", "读来信 · 翻相册", `<path fill="#f7d6ac" d="M4 11h16v10H4z"/><path fill="#c98186" d="m2 11 10-9 10 9-2 2-8-6-8 6z"/><path fill="#ffd476" d="M7 13h4v4H7z"/><path fill="#ae7967" d="M14 14h3v7h-3z"/>`],
  garden: ["周年花园", "放气球 · 看放映", `<g fill="none"><path d="M8 13q-2 5 4 9m5-10q2 5-5 10"/></g><ellipse fill="#ecadbd" cx="8" cy="8" rx="5" ry="6"/><ellipse fill="#f3ce80" cx="17" cy="7" rx="4" ry="5"/><path fill="#fff4db" stroke="none" d="m5 6 2-2 1 1-2 2zm10-1 2-1v2h-2z"/>`],
  challenge: ["勇气花园", "绕古树 · 玩花影戏", `<path fill="#c7a17d" d="m10.5 13 .1 4.4q0 2-3 3.6h9q-2.8-1.6-3-3.6l-.1-4.4z"/><path fill="#adbf8d" d="M6.4 14.8a3.9 3.9 0 0 1-1.2-7.6A4.3 4.3 0 0 1 10.9 4a4.1 4.1 0 0 1 6.7 2.5 4.2 4.2 0 0 1 2 7.9 5.1 5.1 0 0 1-5.6.3 5.3 5.3 0 0 1-7.6.1z"/><path d="m8.1 11.9 3.8 3.1 3.5-4" stroke-width="1.2"/>`],
  town: ["周年小镇", "逛商铺 · 做手作", `<path fill="#f3dfb5" d="M4 10h16v11H4z"/><path fill="#83aba8" d="M5 4h14l3 7-2 2-3-2-3 2-3-2-3 2-3-2-3 1z"/><path fill="#f2cfaa" d="m9 4-1 6m6-6 1 6"/><path fill="#8aa2a5" d="M7 15h4v4H7zm7 0h3v6h-3z"/>`],
  meadow: ["花海", "拾落星 · 看星空", `<path fill="#e8cb88" d="M11 2a7 7 0 1 0 9 9c-7 2-11-2-9-9z"/><path fill="#a2b48a" d="m3 21 2-5 4 3 3-5 3 5 4-4 2 6z"/><path fill="#edbbce" d="m4 11 2 2-2 2-2-2zm13-8 1.5 2L17 7l-2-2z"/>`],
  ruins: ["回声遗迹", "解机关 · 点星盘", `<path fill="#a3acba" d="m3 3 18 1-1 4-16-1zM5 8h4v11H5zm10 0h4v11h-4z"/><path fill="#d6c7e2" d="m12 10 2 3-2 3-2-3z"/><path fill="#c4b7ad" d="M3 19h8v2H3zm10 0h8v2h-8z"/><path fill="none" d="m8 4 3 1-1 2m6 4 2 2-2 2"/>`],
};

const mapButtons = Object.entries(destinations).map(([scene, [name, activity, art]]) => `
  <button type="button" data-scene="${scene}" aria-labelledby="map-name-${scene}" aria-describedby="map-note-${scene}"${scene === "meadow" ? " hidden" : ""}>
    <span class="map-stamp-frame" aria-hidden="true"><svg class="map-stamp" viewBox="0 0 24 24" fill="none" stroke="#695660" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round">${art}</svg></span>
    <span class="map-copy"><span class="map-name" id="map-name-${scene}">${name}</span><small class="map-note" id="map-note-${scene}">${activity}</small></span>
  </button>`).join("");

export const gameControlMenuMarkup = `
  <div class="game-control-menu">
    <div id="maps-panel">
      <nav class="scene-nav" aria-label="地图导航">${mapButtons}</nav>
    </div>
  </div>`;
