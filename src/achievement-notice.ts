import type { AchievementEntry } from "./achievements";
import { paintAchievementArt } from "./achievement-art";
import { achievementStampMarkup } from "./achievement-book";
import type { SouvenirReceipt } from "./souvenir-receipt";
import { keepsakeNoticeName, renderKeepsakeNotice } from "./keepsake-notice";
import { playAchievementSound } from "./sound";
import "./achievement-flash.css";

type Reward = { achievement: AchievementEntry } | { keepsake: SouvenirReceipt };

export function mountRewardNotices(canvas: HTMLCanvasElement) {
  const scene = canvas.parentElement!;
  const flash = document.createElement("div");
  flash.className = "achievement-flash";
  flash.hidden = true;
  if (typeof flash.showPopover === "function") flash.popover = "manual";
  flash.setAttribute("role", "status");
  flash.setAttribute("aria-live", "polite");
  flash.setAttribute("aria-atomic", "true");
  scene.append(flash);
  const queue: Reward[] = [];
  let timer: number | undefined;
  let frame = 0;

  function followPicture() {
    const controls = scene.querySelectorAll<HTMLElement>(".time-pill, .activity-close, .cinema-leave, .ruin-stamp-flash");
    const player = document.querySelector<HTMLElement>(".cinema-player");
    const playerControls = player?.querySelectorAll<HTMLElement>(".cinema-player-tools");

    function place() {
      const movie = player && !player.hidden ? player : null;
      const host = movie ?? scene;
      if (flash.parentElement !== host) host.append(flash);
      if (flash.popover && !flash.matches(":popover-open")) flash.showPopover();

      const picture = (movie ?? canvas).getBoundingClientRect();
      const gap = Math.min(14, Math.max(6, Math.round(picture.width * .017)));
      flash.style.maxWidth = `min(22em, ${Math.max(0, picture.width - 2 * gap)}px)`;
      const size = flash.getBoundingClientRect();
      const right = picture.right - gap;
      const left = right - size.width;
      if (!movie) scene.style.setProperty("--achievement-free-width", `${left - picture.left}px`);
      let top = picture.top + gap;
      const tools = movie && playerControls ? playerControls : controls;
      for (const control of tools) {
        const box = control.getBoundingClientRect();
        if (box.width && box.left < right && box.right > left && box.top < top + size.height && box.bottom > top &&
            getComputedStyle(control).visibility === "visible") top = box.bottom + 4;
      }
      top = Math.min(top, picture.bottom - gap - size.height);
      // Popovers use viewport coordinates. Older browsers use the local game overlay.
      const origin = flash.popover ? {left:0, top:0} : host.getBoundingClientRect();
      flash.style.left = `${left - origin.left}px`;
      flash.style.top = `${top - origin.top}px`;
      // Follow scrolling, movable game controls and fullscreen transitions only while the stamp is visible.
      frame = requestAnimationFrame(place);
    }
    place();
  }

  function hide() {
    cancelAnimationFrame(frame);
    if (flash.popover) flash.hidePopover();
    flash.hidden = true;
    window.clearTimeout(timer);
    timer = undefined;
  }
  function next() {
    if (timer !== undefined || document.hidden || !queue.length) return;
    const reward = queue.shift()!;
    if ("achievement" in reward) {
      flash.dataset.reward = "achievement";
      flash.innerHTML = achievementStampMarkup(reward.achievement) + "<span><small>成就已解锁</small><strong></strong></span>";
      flash.querySelector("strong")!.textContent = reward.achievement.name;
      paintAchievementArt(flash);
      playAchievementSound();
    } else {
      flash.dataset.reward = "keepsake";
      flash.innerHTML = '<span class="keepsake-notice-art" aria-hidden="true"></span><span><small>获得纪念物</small><strong></strong></span>';
      flash.querySelector("strong")!.textContent = keepsakeNoticeName(reward.keepsake);
      renderKeepsakeNotice(flash.querySelector<HTMLElement>(".keepsake-notice-art")!, reward.keepsake);
    }
    flash.hidden = false;
    followPicture();
    timer = window.setTimeout(() => { hide(); next(); }, 3000);
  }
  document.addEventListener("visibilitychange", next);
  return {
    showAchievements(entries: AchievementEntry[]) { queue.push(...entries.map(achievement => ({achievement}))); next(); },
    showKeepsake(keepsake: SouvenirReceipt) { queue.push({keepsake}); next(); },
    clear() { queue.length = 0; hide(); },
  };
}
