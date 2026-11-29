import { anniversary, collections, encouragements, type Memory } from "./content";
import { EVENT_IDS, GAME_IDS, SAVE_KEY, readProgress } from "./core";
import { resetStoredProgress, storedProgress, writeProgress } from "./progress-storage";
import { mergeCollections } from "./shared-collections";
import { mergeAchievementProgress, migrateAchievementFacts, reconcileAchievements, recordAchievementFact } from "./achievements";
import { revealGame } from "./game-viewport";
import { mountRewardNotices } from "./achievement-notice";
import { ForegroundPlayClock } from "./playtime";
import { icon } from "./icons";
import { World, scenes, type SceneId } from "./world";
import { isTownInterior } from "./town-interior-id";
import { townInteriors } from "./town-interiors";
import { TownInteriorActivities } from "./town-interior-activities";
import { collectTownKeepsake, mergeTownKeepsakes, townKeepsakeChoice } from "./town-keepsakes";
import { ResidentChats } from "./resident-chats";
import { InteractionPrompt } from "./interaction-prompt";
import { resolveCue } from "./interaction-cues";
import { Activities } from "./activities";
import { BedNote } from "./bed-note";
import { MapReader } from "./reader";
import { Inventory } from "./inventory";
import { Arcade } from "./arcade";
import { Town, TOWN_TALKED_KEY } from "./town";
import { GardenCinema } from "./cinema";
import { GardenLife } from "./garden-life";
import { Xiaoye } from "./xiaoye";
import { Suyan } from "./suyan";
import { AnniversaryVisitors } from "./anniversary-visitors";
import { ARCADES } from "./town-data";
import { debugTarget, reservedShortcut } from "./input";
import type { GameId } from "./arcade-engines";
import { Nature, NATURE_KEY } from "./nature";
import { INVENTORY_KEY } from "./items";
import { FlowerTrail } from "./flower-trail";
import { NightMeadow } from "./night-meadow";
import { EchoRuins } from "./echo-ruins";
import { Elders } from "./elders";
import { CourageDiscoveries } from "./courage-discoveries";
import { advanceCourageDiscovery, courageDiscoveries, discoveryFinished, finishedDiscoveries } from "./courage-discovery-state";
import { collectHandedLetter, grantDebugLetters, handedLetters, hasHandedLetter, mailboxLetters, markLetterRead, mergeResidentStory, mailSummary, postLetter,
  unreadLetterIds, type LetterHandoff } from "./resident-story";
import { AstrolabeQuest } from "./astrolabe-quest";
import { RoomBass } from "./room-bass";
import { bassStand, foxNook } from "./room-props";
import { RoomFox } from "./room-fox";
import { mountDebugPanel } from "./debug-panel";
import { meadowOpen, pickRainbow } from "./rainbow-flowers";
import { JOURNEY_KEY, showJourneyStatus, type Journey } from "./journey";
import { prepareGameResources } from "./texture-cache";
import { showResourceCount } from "./loading-meter";
import { openCollection } from "./media";
import { renderGameMailDesk, type LetterList } from "./game-mail-desk";
import {
  chime,
  setSound,
  setMusic,
  setVolume,
  setMusicScene,
  unlockAudio,
  sfx,
} from "./sound";

export function mountGame(progress: ReturnType<typeof readProgress>, journey: Journey | null) {
  let started = false, transitioning = false;
  let worldReady = false, resetInProgress = false, lastPositionCheck = 0;
  let sharedResetPending = false;
  let refreshAchievements: ((announce?: boolean) => boolean) | undefined;
  let updateActiveTime: (() => void) | undefined;
  const activeClock = new ForegroundPlayClock(() => updateActiveTime?.(), undefined, "active");
  const playClock = new ForegroundPlayClock(undefined, reloadAfterSharedReset);
  function reloadAfterSharedReset() {
    if (resetInProgress) return;
    sharedResetPending = true;
    resetInProgress = true;
    location.reload();
  }
  function canSaveReceipts() {
    if (sharedResetPending) return false;
    if (!resetInProgress) {
      try {
        const raw = storedProgress(localStorage);
        if (raw !== undefined && readProgress(raw).generation !== progress.generation) {
          reloadAfterSharedReset();
          return false;
        }
      } catch {}
    }
    return true;
  }
  // The guide stays clickable during the brief gate fade. Honor its latest
  // destination as soon as the current crossing has finished.
  let afterCrossing: (() => void) | undefined;
  const chats = new ResidentChats(() => progress.residents.chats, save);
  const world = new World(document.querySelector("#world")!, chats);
  const notices = mountRewardNotices(world.canvas);
  const revealMapIfOffscreen = () => {
    const board=world.canvas.parentElement!, rect=board.getBoundingClientRect();
    if (rect.bottom<=0 || rect.top>=window.innerHeight) revealGame(world.canvas);
  };
  const reader = new MapReader(world);
  const mailboxListeners = new Set<(items: readonly Memory[], unreadIds: readonly string[]) => void>();
  const mailCard = document.querySelector<HTMLButtonElement>('[data-memory="letters"]')!;
  const albumCard = document.querySelector<HTMLButtonElement>('[data-memory="album"]')!;
  const mailCount = mailCard.querySelector("small")!;
  mailCard.disabled = true;
  albumCard.disabled = true;
  function updateMailCount() {
    const { label, unread } = mailSummary(progress.residents);
    mailCount.textContent = label;
    mailCard.classList.toggle("has-unread", unread > 0);
    inventory.refreshStoryKeepsakes();
  }
  function refreshMailboxViews() {
    updateMailCount();
    const items = mailboxLetters(progress.residents), unread = unreadLetterIds(progress.residents);
    for (const listener of mailboxListeners) listener(items, unread);
  }
  function mailbox(): LetterList {
    const story = progress.residents;
    return {
      items: mailboxLetters(story),
      unreadIds: unreadLetterIds(story),
      subscribe: listener => {
        mailboxListeners.add(listener);
        return () => mailboxListeners.delete(listener);
      },
      onRead: letterId => {
        if (markLetterRead(story, letterId)) save();
      },
    };
  }
  function readLetters(selectedId?: string) {
    reader.inGame = true;
    const { title, subtitle } = collections.letters;
    const body = reader.open(title, subtitle, "A LITTLE MEMORY · 珍藏一份心意");
    renderGameMailDesk(body, {...mailbox(), selectedId}, cleanup => reader.onCleanup(cleanup));
  }
  const enter = document.querySelector<HTMLButtonElement>(".enter-button")!;
  const saveStatus = document.querySelector<HTMLElement>(".save-status")!;
  let failedProgressRaw: string | null | undefined;
  let failedLocation = false;
  const showJourney = () => {
    if (failedProgressRaw === undefined && !failedLocation) showJourneyStatus(saveStatus, journey);
    else {
      saveStatus.textContent = "浏览器未能保存本次进度";
      saveStatus.removeAttribute("title");
    }
  };
  const saveLocation = () => {
    if (!started || !worldReady || resetInProgress || world.busy) return;
    if (failedProgressRaw !== undefined) persist(false);
    if (world.scene==="meadow" && !meadowOpen(progress.rainbowFlowers)) return;
    const {x,y} = world.restState?.exit ?? world.player;
    if (!failedLocation && journey?.scene === world.scene && journey.x === x && journey.y === y) return;
    const next = {scene: world.scene, x, y, savedAt: Date.now()};
    try {
      // pagehide can run before the other tab's reset notification is dispatched.
      const raw = storedProgress(localStorage);
      if (raw !== undefined && readProgress(raw).generation !== progress.generation) return;
      localStorage.setItem(JOURNEY_KEY, JSON.stringify(next));
      journey = next;
      failedLocation = false;
    } catch { failedLocation = true; }
    showJourney();
  };
  showJourney();
  window.addEventListener("pagehide", () => saveLocation());
  document.addEventListener("visibilitychange", () => { if (document.hidden) saveLocation(); });
  const toastElement = document.querySelector<HTMLElement>(".toast")!;
  document.querySelector(".scene-wrap")!.append(toastElement);
  let toastTimeout: ReturnType<typeof setTimeout>;
  const toast = (text: string) => {
    toastElement.textContent = text;
    toastElement.classList.add("visible");
    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(
      () => toastElement.classList.remove("visible"),
      3800,
    );
  };
  function persist(announce = true, editLatest?: () => void) {
    if (sharedResetPending) return;
    let raw: string | null = null;
    if (!resetInProgress) {
      try {
        raw = storedProgress(localStorage) ?? null;
        // After a failed write, the unchanged disk version predates the in-memory edits.
        if (raw && raw !== failedProgressRaw) {
          const other = readProgress(raw);
          if (other.generation !== progress.generation) { reloadAfterSharedReset(); return; }
          mergeLiveCollections(other);
          if (mergeResidentStory(progress.residents, other.residents)) refreshMailboxViews();
          mergeAchievementProgress(progress, other);
        }
      } catch { /* Evaluate the local actions even if storage is unavailable. */ }
      editLatest?.();
      refreshAchievements?.(announce);
    }
    try {
      writeProgress(localStorage, JSON.stringify(progress), resetInProgress);
      if (failedProgressRaw !== undefined) {
        failedProgressRaw = undefined;
        showJourney();
      }
    } catch {
      failedProgressRaw = raw;
      showJourney();
    }
  }
  // Both windows can write before they receive each other's storage event.
  // Converge permanent receipts without replacing a newer puzzle move or setting.
  function persistSharedCollections() {
    if (resetInProgress) return;
    if (failedProgressRaw !== undefined) { persist(false); return; }
    try {
      const saved = readProgress(storedProgress(localStorage) ?? null);
      if (saved.generation !== progress.generation) { reloadAfterSharedReset(); return; }
      const before = JSON.stringify(saved);
      mergeCollections(saved, progress);
      mergeResidentStory(saved.residents, progress.residents);
      mergeAchievementProgress(saved, progress);
      saved.achievements.legacyPending = progress.achievements.legacyPending;
      const next = JSON.stringify(saved);
      if (next !== before) writeProgress(localStorage, next);
    } catch { /* Source records remain playable in memory. */ }
  }
  function save() {
    updateMailCount();
    persist();
  }
  function refreshGardenTapeViews() {
    inventory.refreshGardenTape();
    cinema.refreshTapeHint();
  }
  function mergeLiveCollections(other: ReturnType<typeof readProgress>) {
    const flowers = progress.rainbowFlowers.length, visited = progress.visited.length;
    const discoveries = finishedDiscoveries(progress.courageDiscoveries).length;
    const tape = progress.gardenTape;
    const { items, radioTrack } = progress.townKeepsakes;
    const flower = townKeepsakeChoice(progress.townKeepsakes, "florist"), postcard = townKeepsakeChoice(progress.townKeepsakes, "post");
    const souvenirs = items.length;
    let useSavedPuzzle = true;
    if (failedProgressRaw !== undefined) {
      const before = readProgress(failedProgressRaw);
      // A different tab may have saved an unrelated change during a local quota failure.
      function keepLocal<K extends keyof typeof progress>(key: K) {
        if (other[key] === before[key]) other[key] = progress[key];
      }
      (["muted", "sound", "bgm", "bassSound", "volume"] as const).forEach(keepLocal);
      useSavedPuzzle = JSON.stringify(before.astrolabe) !== JSON.stringify(other.astrolabe);
    }
    mergeCollections(progress, other, useSavedPuzzle);
    if (progress.muted !== other.muted || progress.sound !== other.sound || progress.bgm !== other.bgm ||
        progress.bassSound !== other.bassSound || progress.volume !== other.volume) {
      const { muted, sound, bgm, bassSound, volume } = other;
      Object.assign(progress, { muted, sound, bgm, bassSound, volume });
      update();
    }
    if (progress.gardenTape !== tape) refreshGardenTapeViews();
    if (discoveries !== finishedDiscoveries(progress.courageDiscoveries).length) inventory.refreshStoryKeepsakes();
    if (flowers !== progress.rainbowFlowers.length) {
      flowerTrail.refresh();
      inventory.refreshStoryKeepsakes();
    }
    if (visited !== progress.visited.length) document.querySelector("#explored")!.textContent = String(progress.visited.length);
    if (souvenirs !== items.length || radioTrack !== progress.townKeepsakes.radioTrack
      || flower !== townKeepsakeChoice(progress.townKeepsakes, "florist") || postcard !== townKeepsakeChoice(progress.townKeepsakes, "post")) {
      inventory.refreshTownKeepsakes();
      interiorActivities.refreshCollection();
    }
  }
  function audio() {
    setSound(!progress.muted && progress.sound);
    setMusic(started && !progress.muted && progress.bgm);
    setVolume(progress.volume);
    bass.refreshSound();
  }
  function update() {
    world.visited = progress.visited;
    document.querySelector("#explored")!.textContent = String(
      progress.visited.length,
    );
    document.querySelector(".exploration-count")!.lastChild!.textContent =
      `/${EVENT_IDS.length} 个角落`;
    const sound = document.querySelector<HTMLButtonElement>(".sound-toggle")!;
    sound.innerHTML = icon(progress.muted ? "mute" : "sound");
    sound.title = progress.muted ? "恢复游戏声音" : "静音游戏声音";
    sound.setAttribute("aria-pressed", String(!progress.muted));
    const effects = document.querySelector<HTMLButtonElement>(".effects-toggle")!;
    effects.innerHTML = icon(progress.sound ? "effects" : "effectsOff");
    effects.title = progress.sound ? "关闭互动音效" : "开启互动音效";
    effects.setAttribute("aria-pressed", String(progress.sound));
    const music = document.querySelector<HTMLButtonElement>(".music-toggle")!;
    music.setAttribute(
      "aria-label",
      progress.bgm ? "关闭背景音乐" : "开启背景音乐",
    );
    music.setAttribute("aria-pressed", String(progress.bgm));
    music.title = progress.muted ? "背景音乐偏好（游戏已静音）" : "背景音乐";
    music.classList.toggle("muted", progress.muted || !progress.bgm);
    const volumeValue = document.querySelector<HTMLOutputElement>(".volume-value")!;
    const percent = `${Math.round(progress.volume * 100)}%`;
    if (volumeValue.value !== percent) volumeValue.value = percent;
    document.querySelector<HTMLButtonElement>(".volume-down")!.disabled =
      progress.volume <= 0;
    document.querySelector<HTMLButtonElement>(".volume-up")!.disabled =
      progress.volume >= 1;
    audio();
  }
  function complete(id: string) {
    if (!progress.completed.includes(id)) {
      progress.completed.push(id);
      save();
      update();
      chime(true);
    }
  }
  const getGardenTape = () => progress.gardenTape;
  const inventory = new Inventory(world, toast);
  inventory.onSouvenir = receipt => notices.showKeepsake(receipt);
  inventory.gardenDiscoveries = () => finishedDiscoveries(progress.courageDiscoveries);
  inventory.onKeepsakeCollected = save;
  inventory.gardenTape = getGardenTape;
  inventory.canSave = canSaveReceipts;
  inventory.townKeepsakes = () => progress.townKeepsakes;
  inventory.collectedFlowers = () => progress.rainbowFlowers;
  inventory.mailbox = mailbox;
  inventory.notebookState = () => progress.residents.guardianInvited
    ? { astrolabe: progress.astrolabe, listened: progress.echoes.listened }
    : null;
  const help = document.querySelector<HTMLDialogElement>("#game-help")!;
  const helpButton = document.querySelector<HTMLButtonElement>(".help-button")!;
  const closeHelp = (restoreFocus = true) => {
    if (!help.open) return;
    help.close();
    world.suspend("help", false);
    helpButton.setAttribute("aria-expanded", "false");
    if (restoreFocus && !world.suspended && !reader.restoreFocus()) helpButton.focus({ preventScroll: true });
  };
  const closePanels = () => {
    meadow.closeBottle();
    meadow.closeReader();
    bass.close(false);
    inventory.close(false);
    closeHelp(false);
  };
  helpButton.addEventListener("click", () => {
    if (help.open) return;
    meadow.closeBottle();
    inventory.close(false);
    world.suspend("help", true);
    helpButton.setAttribute("aria-expanded", "true");
    help.showModal();
  });
  help.querySelector(".help-close")!.addEventListener("click", () => closeHelp());
  help.addEventListener("cancel", event => { event.preventDefault(); closeHelp(); });
  help.addEventListener("click", event => {
    if (event.target !== help) return;
    const bounds = help.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) closeHelp();
  });
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && help.open && !e.defaultPrevented && !reservedShortcut(e) && !debugTarget(e.target)) {
      e.preventDefault();
      e.stopImmediatePropagation();
      closeHelp();
    }
  }, { capture: true });
  const activities = new Activities(world, {
    complete,
    isComplete: (id) => progress.completed.includes(id),
    toast,
    reward: (id) => inventory.grant(id),
  });
  const interiorActivities = new TownInteriorActivities(world, activities, () => progress.townKeepsakes, (key, choice) => {
    if (resetInProgress || sharedResetPending) return false;
    const book = progress.townKeepsakes;
    // Recheck the shared receipt before collecting. A player in another tab
    // may have finished this activity while the workbench was open.
    try {
      const raw = storedProgress(localStorage);
      if (raw) {
        const other = readProgress(raw);
        if (other.generation !== progress.generation) { reloadAfterSharedReset(); return false; }
        mergeTownKeepsakes(book, other.townKeepsakes);
        mergeAchievementProgress(progress, other);
      }
    } catch { /* The souvenir can still be collected for this session. */ }
    const first = collectTownKeepsake(book, key, choice);
    if (first || choice) save();
    else refreshAchievements?.(false);
    inventory.refreshTownKeepsakes();
    if (first) {
      sfx("match");
      notices.showKeepsake({kind:"town", id:key, choice:townKeepsakeChoice(book,key)});
    }
    return first;
  }, key => inventory.openTownKeepsakes(key));
  world.townInteriorEffect = () => interiorActivities.roomEffect;
  function receiveLetter(collect: () => Memory | undefined) {
    let letter: Memory | undefined;
    persist(true, () => { letter = collect(); });
    if (!letter) return false;
    refreshMailboxViews();
    sfx("starlight");
    notices.showKeepsake({kind:"letter", id:letter.id, name:`${letter.author}的来信`});
    return true;
  }
  const mail: LetterHandoff = {
    received: id => hasHandedLetter(progress.residents, id),
    collect: id => receiveLetter(() => collectHandedLetter(progress.residents,id)),
    read: id => {
      if (!mail.received(id)) return;
      activities.close();
      inventory.openMail(id);
    },
  };
  inventory.onEquip = () => activities.finishEquipmentChoice();
  const nature = new Nature(world, activities, toast, inventory, canSaveReceipts);
  world.isPresentingDialogue = () => activities.dialogueOpen;
  const arcade = new Arcade(world, activities, inventory, (id, score) => {
    const best = progress.arcadeBests[id] ?? 0;
    if (score <= best) return best;
    progress.arcadeBests[id] = score;
    save();
    return score;
  });
  const town = new Town(world, activities, inventory, id => visit(ARCADES[id].scene, "arcade-"+id),
    {
      canSave: canSaveReceipts,
      story: () => progress.residents, mail, save,
      deliverPost: () => receiveLetter(() => {
        if (progress.residents.postDelivered) return;
        progress.residents.postDelivered = true;
        return postLetter;
      }),
      keepsakes: () => progress.townKeepsakes,
      readPost: onReturn => {
        if (progress.residents.postDelivered) inventory.openMail(postLetter.id, onReturn);
      },
    });
  const gardenLife = new GardenLife(world, activities, inventory, () => progress, save);
  nature.onTimeJump = () => {
    if (world.scene === "garden") gardenLife.residents.syncShift(world.currentPhase,world.player);
    if (world.scene === "town" || isTownInterior(world.scene)) town.syncShift();
    world.cancelUnavailableTarget();
  };
  const xiaoye = new Xiaoye(world, activities, mail, () => world.currentPhase, () => inventory.collectFlowerMap());
  const suyan = new Suyan(world, activities, mail, gardenLife.residents);
  const flowerTrail = new FlowerTrail(world, () => progress.rainbowFlowers, id => {
    let flower: ReturnType<typeof pickRainbow>;
    persist(true, () => { flower = pickRainbow(progress.rainbowFlowers,world.scene,id); });
    if (flower) {
      inventory.refreshStoryKeepsakes();
      if (progress.rainbowFlowers.length === 1) notices.showKeepsake({kind:"keepsake", id:"flower-book"});
    }
    return flower;
  }, toast);
  const campLetterButton = document.querySelector<HTMLButtonElement>(".camp-letter")!;
  const refreshCampLetter = () => {
    campLetterButton.hidden =
      world.restState?.scene !== "meadow" || !mail.received(handedLetters.patrick);
  };
  const meadow = new NightMeadow(world, () => progress.creditStars, save, () => progress.residents,
    () => { mail.collect(handedLetters.patrick); refreshCampLetter(); }, getGardenTape, () => {
      let found = false;
      persist(true, () => {
        if (progress.gardenTape !== "missing") return;
        progress.gardenTape = "carried";
        found = true;
      });
      if (!found) return;
      refreshGardenTapeViews();
      sfx("match");
      notices.showKeepsake({kind:"keepsake", id:"garden-tape"});
      toast("带回周年花园，把录像带放进大屏前的放映机吧。");
    });
  const starQuest = new AstrolabeQuest(world, activities, inventory, () => progress.astrolabe,
    () => progress.echoes.listened, move => {
      let changed = false;
      persist(true, () => { changed = move(progress.astrolabe); });
      return changed;
    });
  const ruins = new EchoRuins(world, activities, () => progress.echoes, () => { save(); starQuest.refresh(); });
  const elders = new Elders(world, activities, () => progress, () => {
    let received = false;
    persist(true, () => {
      if (progress.residents.guardianInvited) return;
      progress.residents.guardianInvited = true;
      received = true;
    });
    if (received) {
      inventory.refreshStoryKeepsakes();
      notices.showKeepsake({kind:"keepsake", id:"notebook"});
    }
  }, () => starQuest.openNotebook());
  const anniversaryVisitors = new AnniversaryVisitors(world, activities, mail);
  const discoveries = new CourageDiscoveries(world, activities, () => progress.courageDiscoveries, (id, step) => {
    if (resetInProgress || sharedResetPending) return;
    let acquired = false;
    persist(true, () => {
      acquired = advanceCourageDiscovery(progress.courageDiscoveries, id, step) && discoveryFinished(progress.courageDiscoveries, id);
    });
    if (acquired) {
      inventory.refreshStoryKeepsakes();
      const count = finishedDiscoveries(progress.courageDiscoveries).length;
      if (count === 1) notices.showKeepsake({kind:"keepsake", id:"courage-card"});
      else toast(`古树花园立体卡 · 已完成 ${count} / ${courageDiscoveries.length} 处发现`);
      sfx("match");
    }
  });
  const bass = new RoomBass(world, () => progress.bassSongPlayed, () => {
    if (!progress.bassSongPlayed) { progress.bassSongPlayed = true; save(); }
  }, () => ({ enabled: progress.bassSound, volume: progress.volume, muted: progress.muted }), () => {
    persist(true, () => {
      if(progress.volume===0) { progress.volume=.45; progress.bassSound=true; }
      else progress.bassSound=!progress.bassSound;
    });
    update();
  });
  const cinema = new GardenCinema(world, toast, () => prepareGameResources(), getGardenTape);
  const bedNote = new BedNote(world);
  const fox = new RoomFox(world, () => progress.roomFox, save);
  const sceneWrap = world.canvas.parentElement!;
  const prompt = new InteractionPrompt(sceneWrap, id => world.activateCue(id));
  const touchAction = document.querySelector<HTMLElement>(".touch-interact span")!;
  const cuePanels = Array.from(document.querySelectorAll<HTMLElement>(".inventory-panel,.map-reader,.game-letter-reader"));
  let cueScale = world.canvas.clientWidth / 600;
  let cueOffset = {x:world.canvas.offsetLeft,y:world.canvas.offsetTop};
  new ResizeObserver(() => {
    cueScale = world.canvas.clientWidth / 600;
    cueOffset = {x:world.canvas.offsetLeft,y:world.canvas.offsetTop};
  }).observe(world.canvas);
  const cuePoint = (point: {x:number;y:number}) => {
    const p = world.project(point);
    return {x:p.x*cueScale+cueOffset.x, y:p.y*cueScale+cueOffset.y};
  };
  const cueBox = (point: {x:number;y:number}, box: {x:number;y:number;w:number;h:number}) => {
    const a = cuePoint({x:point.x+box.x,y:point.y+box.y});
    const b = cuePoint({x:point.x+box.x+box.w,y:point.y+box.y+box.h});
    return {...a,w:b.x-a.x,h:b.y-a.y};
  };
  world.retainCueHover = point => prompt.retainsHover(cuePoint(point));
  world.canShowInteractionCues = () => started && !transitioning && !resetInProgress &&
    !activities.active && !arcade.active && !cinema.active && !bass.active && !bedNote.isOpen && !meadow.readerOpen && !meadow.bottleOpen &&
    cuePanels.every(panel => panel.hidden);
  world.onInteractionCue = spot => {
    const cue = spot ? resolveCue(spot, world.scene, progress.gardenTape) : null;
    const verb = cue?.verb ?? (world.restState ? "起身" : "互动");
    if (touchAction.textContent !== verb) touchAction.textContent = verb;
    if (!spot || !cue) { prompt.update(null); return; }
    // A phone-sized label beside the south gate can cover Rabe, just as a
    // town conversation can cover a playground. Keep the neighbouring art tappable.
    const indoors = isTownInterior(world.scene);
    const nearbyTargets = indoors || world.scene === "town" || world.scene === "garden" || world.scene === "challenge"
      ? world.config.spots.filter(other => {
        if (other.id === spot.id || !world.available(other)) return false;
        if (indoors) return true;
        const close = Math.abs(other.x - spot.x) < 160 && Math.abs(other.y - spot.y) < 120;
        return close && (spot.id.startsWith("visitor-") || other.id.startsWith("visitor-") ||
          (world.scene === "town" && (cue.kind === "game" || other.id.startsWith("arcade-") ||
            isTownInterior(spot.portal ?? "") || isTownInterior(other.portal ?? ""))));
      }).map(other => cueBox(other, resolveCue(other, world.scene).objectBox))
      : [];
    if (cue.walkway) nearbyTargets.push(cueBox(spot, cue.walkway));
    const inRange = world.inInteractionRange(spot);
    prompt.update({
      id: spot.id, action: cue.action, verb: cue.verb, kind: cue.kind,
      mode: world.cueInputMode, inRange,
      note: inRange ? town.doorNote(spot) : undefined,
      anchor: cuePoint({x:spot.x+cue.anchor.x,y:spot.y+cue.anchor.y}),
      objectBox: cueBox(spot,cue.objectBox),
      playerBox: cueBox(world.player,{
        x:-16 * world.actorScale, y:-44 * world.actorScale, w:32 * world.actorScale, h:46 * world.actorScale,
      }),
      nearbyTargets,
    });
  };
  const previousTick = world.onTick;
  world.onTick = (dt, t) => {
    previousTick(dt, t);
    bedNote.refresh(progress.bedNoteUnlocked);
    fox.tick(bedNote.isOpen, started && !transitioning && !resetInProgress);
    if (t - lastPositionCheck > 2) {
      lastPositionCheck = t;
      saveLocation();
    }
  };
  function dismissRevive() {
    bedNote.close();
  }
  const sceneTransition = document.querySelector<HTMLElement>(".scene-transition")!;
  const sceneDestination = sceneTransition.querySelector(".scene-transition-destination")!;
  const sceneStatus = sceneTransition.querySelector(".scene-transition-status")!;
  const mapMeter = sceneTransition.querySelector("progress")!;
  function mapProgress(loaded: number, total: number, fallback?: boolean) {
    showResourceCount(mapMeter, loaded, total, fallback);
  }
  function showSceneTransition(scene: SceneId) {
    const title = scenes[scene].title;
    sceneDestination.textContent = title;
    sceneStatus.textContent = "正在前往" + title;
    sceneTransition.classList.add("active");
  }
  function hideSceneTransition() {
    sceneTransition.classList.remove("active");
    sceneStatus.textContent = "";
    mapMeter.removeAttribute("value");
    mapMeter.removeAttribute("aria-valuetext");
    mapMeter.nextElementSibling!.textContent = "";
  }
  world.onReturnHome = arrive => {
    transitioning = true;
    world.paused = true;
    world.clearInput();
    showSceneTransition("room");
    void world.prepareScene("room", mapProgress).then(arrive).catch(() => {
      toast("小屋未能载入，留在原地，可以通过地图导航再试。");
    }).finally(() => {
      hideSceneTransition();
      transitioning = false;
      world.paused = false;
      const next = afterCrossing;
      afterCrossing = undefined;
      next?.();
    });
  };
  function transition(scene: SceneId, entrance?: string) {
    if (world.busy || !started) return;
    if (!world.canEnter(scene)) { toast("还需要集齐七种彩虹花。"); return; }
    if (transitioning) {
      afterCrossing = () => {
        if (world.scene !== scene || entrance) transition(scene, entrance);
      };
      return;
    }
    if (scene === world.scene && !entrance) return;
    closePanels();
    cinema.close();
    arcade.close();
    activities.close();
    reader.close();
    dismissRevive();
    transitioning = true;
    const from = world.scene;
    const leavingHome = from === "room" && scene !== from;
    if (leavingHome) world.standUp();
    world.paused = true;
    world.clearInput();
    const fade = async () => {
      if (leavingHome) await fox.farewell();
      if (!transitioning || world.scene !== from) return;
      showSceneTransition(scene);
      sfx("portal");
      await new Promise<void>(done => setTimeout(done,180));
    };
    void Promise.allSettled([fade(),world.prepareScene(scene, mapProgress)]).then((results) => {
      if (results.some(result => result.status === "rejected")) throw Error("Map crossing failed");
      const opposite = scenes[scene].spots.find(s => s.id === entrance);
      const arrival = opposite?.approach;
      const dx = opposite ? opposite.approach.x-opposite.x : 0, dy = opposite ? opposite.approach.y-opposite.y : 0;
      world.switchScene(scene, arrival, Math.abs(dx)>Math.abs(dy) ? (dx>0 ? 2 : 1) : (dy<0 ? 3 : 0));
      if (leavingHome && world.scene === scene) fox.departed(true);
      else if (scene === "room" && from !== scene && world.scene === scene) fox.arrive(false);
      revealMapIfOffscreen();
    }).catch(() => {
      if (leavingHome) fox.clear();
      toast("地图暂未载入，稍后可以再试一次。");
    }).finally(() => {
      hideSceneTransition();
      world.paused = false;
      transitioning = false;
      const next = afterCrossing;
      afterCrossing = undefined;
      next?.();
    });
  }
  world.onToast = toast;
  world.onStep = () => {
    sfx("step");
    dismissRevive();
  };
  world.onRestChange = (state) => {
    meadow.setCampSeat(state);
    if (state) saveLocation();
    const tools = document.querySelector<HTMLElement>(".rest-tools")!;
    tools.hidden = !state;
    tools.querySelector<HTMLButtonElement>(".bed-sleep")!.hidden = state?.kind !== "lying";
    tools.classList.toggle("camp-rest-tools", state?.scene === "meadow");
    refreshCampLetter();
    if (state)
      tools.querySelector("span")!.textContent =
        state.kind === "lying" ? "在小屋的床上休息" : state.scene === "meadow" ? "在营火边歇脚" : "坐在长椅上";
    else {
      bedNote.close();
      activities.close();
    }
    bedNote.refresh(progress.bedNoteUnlocked);
  };
  document
    .querySelector(".stand-up")!
    .addEventListener("click", () => world.standUp());
  campLetterButton.addEventListener("click", () => {
    if (!campLetterButton.hidden && mail.received(handedLetters.patrick)) inventory.openMail(handedLetters.patrick);
  });
  document.querySelector(".bed-sleep")!.addEventListener("click", () => {
    if (world.restState?.kind === "lying") nature.waitForNextPhase("睡到").run();
  });
  let encouragementIndex = 0;
  world.onRespawn = ({ trap }) => {
    closePanels();
    cinema.close();
    arcade.close();
    activities.close();
    reader.close();
    sfx("revive");
    const first = !progress.bedNoteUnlocked;
    const entry = !first && encouragements.length ? encouragements[encouragementIndex++ % encouragements.length] : undefined;
    bedNote.open(entry?.message);
    if (first) {
      progress.bedNoteUnlocked = true;
      save();
    }
    fox.arrive(true);
    world.canvas.focus({ preventScroll: true });
    world.canvas.setAttribute(
      "aria-description",
      `在「${trap.title}」旁遇到小挫折，已回到小屋的床上休息。`,
    );
    revealMapIfOffscreen();
  };
  world.onScene = (scene) => {
    if (scene !== "challenge") discoveries.leave();
    if (worldReady) cinema.prepare();
    nature.refreshClock();
    if (scene !== "garden") gardenLife.residents.leave();
    town.enterScene(scene);
    sceneWrap.dataset.currentMap = scene;
    bass.close(false);
    saveLocation();
    if (scene !== "meadow") meadow.leave();
    if (scene !== "ruins") { ruins.clearEffect(); starQuest.clearFlash(); }
    const district = isTownInterior(scene) ? "TOWN 04"
      : ({room:"ROOM 01",garden:"GARDEN 02",challenge:"GARDEN 03",town:"TOWN 04",meadow:"SECRET 05",ruins:"RUINS 06"})[scene];
    document.querySelector("#location-name")!.textContent = `${district} · ${scenes[scene].title}`;
    document
      .querySelectorAll<HTMLButtonElement>(".scene-nav button[data-scene]")
      .forEach((button) => {
        button.setAttribute(
          "aria-pressed",
          String(button.dataset.scene === (isTownInterior(scene) ? "town" : scene)),
        );
      });
    setMusicScene(scene);
    bedNote.refresh(progress.bedNoteUnlocked);
  };
  function recordVisit(id: string) {
    if (!EVENT_IDS.includes(id) || progress.visited.includes(id)) return;
    progress.visited.push(id);
    save();
    update();
  }
  function openScreening() {
    activities.close();
    cinema.open();
    recordVisit("danmaku");
  }
  world.onInteract = (id) => {
    const spot = world.config.spots.find((s) => s.id === id);
    if (!spot || !world.available(spot)) return;
    inventory.close(false);
    cinema.close();
    if (spot?.portal) {
      transition(spot.portal, spot.portalExit);
      return;
    }
    reader.close();
    dismissRevive();
    prompt.update(null);
    if (interiorActivities.interact(spot)) return;
    if (discoveries.interact(spot)) return;
    if (flowerTrail.interact(id) || meadow.interact(id) || ruins.interact(id) || starQuest.interact(id)) return;
    if (id === foxNook.id) { activities.close(); fox.pet(); return; }
    if (id.startsWith("arcade-")) {
      const game = id.slice(7) as GameId;
      if (ARCADES[game]?.scene === world.scene) {
        ruins.discover(game);
        arcade.open(game);
      }
      return;
    }
    if (id===bassStand.spot.id) { activities.close(); bass.open(); return; }
    if (id === "bed") {
      activities.close();
      world.lieDown();
      activities.menu("在自己的小床上躺好啦 · 休息好了再出发", [
        { title: "起床继续冒险", run: () => world.standUp() },
        nature.waitForNextPhase("睡到"),
      ]);
      return;
    }
    if (anniversaryVisitors.interact(id) || suyan.interact(id) || xiaoye.interact(id) || gardenLife.interact(id) || elders.interact(id)) return;
    if (town.interact(id)) {
      if (refreshAchievements?.()) persist();
      return;
    }
    if (nature.interact(id)) return;
    if (id === "danmaku") {
      sfx("interact");
      if (progress.gardenTape === "inserted") openScreening();
      else {
        const leave = { title: "先去逛逛", run: () => activities.close() };
        if (progress.gardenTape === "missing") {
          activities.menu("放映机的带仓还空着。去问问花园里的小叶子，他知道周年录像带在哪儿。", [leave], spot, 2.4);
        } else {
          activities.menu("放映机的带仓开着。把从花海带回来的周年录像带放进去吧。", [
            { title: "放入录像带", run: () => {
              if (!canSaveReceipts() || progress.gardenTape === "missing" || world.scene !== "garden") return;
              progress.gardenTape = "inserted";
              save();
              refreshGardenTapeViews();
              openScreening();
            } },
            leave,
          ], spot, 2.4);
        }
      }
      return;
    }
    recordVisit(id);
    prompt.update(null);
    sfx("interact");
    if (id === "cake") activities.cake();
    else if (id === "gifts") activities.gifts();
    else if (id === "balloons") activities.balloons(spot);
    else if (id === "fireworks") activities.fireworks(spot);
    else if (id === "courage") {
      complete("courage");
      activities.note(
        "走过小挫折，摘到了勇气之花 · 愿芙芙一路有光，向阳生长 ♡",
      );
    } else if (id === "bili")
      activities.menu("小电视打卡成功 · 芙芙，直播一周年快乐！", [
        {
          title: "看花园周年放映",
          run: () => {
            activities.close();
            world.visit("danmaku");
          },
        },
        {
          title: "去 B 站见芙芙",
          run: () =>
            activities.note("下一个晚安，也一起 ♡", anniversary.bilibili),
        },
      ]);
    else if (id === "letters" || id === "album") {
      activities.close();
      if (id === "letters") readLetters();
      else {
        reader.inGame = true;
        openCollection(reader, id, () => world.onAchievementEvent("photo-opened"));
      }
    }
  };
  function begin() {
    if (!worldReady || enter.disabled || started) return;
    started = true;
    playClock.start();
    activeClock.start();
    saveLocation();
    document.querySelector(".intro-screen")!.classList.add("dismissed");
    world.paused = false;
    if (world.scene === "room" && progress.roomFox.waitingForNote) {
      world.lieDown();
      bedNote.open();
    }
    audio();
    if (!progress.muted) {
      try {
        unlockAudio();
        chime(true);
      } catch {
        toast("声音暂未能开启，仍可继续小冒险。");
      }
    }
    world.canvas.focus({ preventScroll: true });
    revealGame(world.canvas);
  }
  enter.addEventListener("click", begin);
  const loadStart = () => {
    enter.disabled = true;
    void world.load(journey?.scene ?? "room", journey ?? undefined).then(() => {
      world.paused = !started;
      worldReady = true;
      document.querySelector<HTMLProgressElement>(".entry-progress")!.hidden = true;
      enter.disabled = false;
      mailCard.disabled = false;
      albumCard.disabled = false;
      enter.innerHTML = `${journey ? "继续上次的冒险" : "开始小冒险"} ${icon("arrow")}`;
      document.querySelector(".intro-screen small")!.textContent = journey ?
        `本机存档 · ${scenes[world.scene].title} · 点击继续` : "可随时开关背景音乐、调节游戏音量 ♡";
      cinema.prepare();
    })
    .catch(() => {
      enter.disabled = false;
      enter.textContent = "地图画面未能载入，点击重试";
      enter.addEventListener("click", loadStart, { once: true });
    });
  };
  loadStart();
  for (const [selector, key] of [
    [".sound-toggle", "muted"],
    [".effects-toggle", "sound"],
    [".music-toggle", "bgm"],
  ] as const)
    document.querySelector(selector)!.addEventListener("click", () => {
      persist(true, () => { progress[key] = !progress[key]; });
      update();
      if (progress.muted) return;
      try {
        unlockAudio();
        chime();
      } catch {
        toast("当前浏览器暂时无法播放声音。");
      }
    });
  for (const [selector, delta] of [
    [".volume-down", -0.1],
    [".volume-up", 0.1],
  ] as const)
    document.querySelector(selector)!.addEventListener("click", () => {
      persist(true, () => {
        progress.volume = Math.max(0, Math.min(1, Math.round((progress.volume + delta) * 100) / 100));
      });
      update();
    });
  document
    .querySelectorAll<HTMLButtonElement>(".scene-nav button[data-scene]")
    .forEach((button) =>
      button.addEventListener("click", () => {
        begin();
        revealGame(world.canvas);
        const destination = button.dataset.scene as SceneId;
        const door = destination === "town" && isTownInterior(world.scene) ? townInteriors[world.scene].exterior.id : undefined;
        transition(destination, door);
      }),
    );
  const visit = (scene: SceneId, id: string) => {
    if (world.busy || !world.canEnter(scene)) return;
    if (transitioning) {
      afterCrossing = () => visit(scene, id);
      return;
    }
    closePanels();
    begin();
    if (!started) return;
    cinema.close();
    arcade.close();
    activities.close();
    reader.close();
    dismissRevive();
    if (world.scene !== scene) {
      transition(scene);
      afterCrossing = () => { if (world.scene === scene) visit(scene, id); };
      return;
    }
    world.visit(id);
    world.canvas.focus({ preventScroll: true });
    revealMapIfOffscreen();
  };
  const achievementContext = () => ({
    townTalked: town.talkedIds,
    owned: inventory.collectedItems,
    wearingWreath: inventory.wearingWreath,
    hasBouquet: inventory.hasBouquet(),
    hasFlowerMap: inventory.hasFlowerMap(),
    pickedEggs: nature.pickedEggs,
    elapsedWorldSeconds: nature.elapsed,
  });
  refreshAchievements = (announce = true) => {
    const {entries, fresh} = reconcileAchievements(progress, achievementContext());
    inventory.achievementBook.update(entries, progress.achievements.earned.at(-1));
    if (announce && fresh.length) notices.showAchievements(entries.filter(entry => fresh.includes(entry.id)));
    return fresh.length > 0;
  };
  nature.onElapsedDaysChange = () => {
    if (!resetInProgress && refreshAchievements?.()) persistSharedCollections();
  };
  world.onAchievementEvent = event => {
    if (!resetInProgress && recordAchievementFact(progress, event)) save();
  };
  const migratedBook = migrateAchievementFacts(progress, achievementContext());
  if (refreshAchievements(false) || migratedBook) persist(false);
  window.addEventListener("storage", event => {
    if (!event.newValue || resetInProgress ||
        (event.key !== SAVE_KEY && event.key !== INVENTORY_KEY && event.key !== TOWN_TALKED_KEY)) return;
    // Events can arrive after another write or a reset. Only merge the current save.
    try { if (localStorage.getItem(event.key) !== event.newValue) return; } catch { return; }
    if (event.key !== SAVE_KEY) {
      if (!canSaveReceipts()) return;
      if (event.key === INVENTORY_KEY) inventory.syncSavedInventory(event.newValue);
      else town.mergeVisits(event.newValue, true);
      if (refreshAchievements?.(false)) persistSharedCollections();
      return;
    }
    const raw = storedProgress(localStorage);
    if (raw === undefined || raw !== event.newValue) { persist(false); return; }
    const other = readProgress(raw);
    if (other.generation !== progress.generation) { reloadAfterSharedReset(); return; }
    mergeLiveCollections(other);
    if (mergeResidentStory(progress.residents, other.residents)) {
      refreshMailboxViews();
      refreshCampLetter();
    }
    mergeAchievementProgress(progress, other);
    refreshAchievements?.(false);
    persistSharedCollections();
  });
  document
    .querySelector(".cinema-shortcut")!
    .addEventListener("click", () => {
      visit("garden", "danmaku");
      revealGame(world.canvas);
    });
  for (const card of [mailCard, albumCard]) {
    card.addEventListener("click", () => {
      visit("room", card.dataset.memory!);
      revealGame(world.canvas);
    });
  }
  for (const region of document.querySelectorAll<HTMLElement>("[data-page-ui]")) {
    region.addEventListener("pointerdown", () => world.clearInput());
    region.addEventListener("focusin", () => world.clearInput());
  }
  document
    .querySelectorAll<HTMLButtonElement>("[data-direction]")
    .forEach((button) => {
      const [x, y] = button.dataset.direction!.split(",").map(Number);
      button.addEventListener("pointerdown", (e) => {
        if (!started) return;
        e.preventDefault();
        button.setPointerCapture(e.pointerId);
        button.classList.add("pressed");
        world.setTouch(x, y);
      });
      for (const event of ["pointerup", "pointercancel", "lostpointercapture"])
        button.addEventListener(event, () => {
          button.classList.remove("pressed");
          world.setTouch(0, 0);
        });
    });
  document
    .querySelector(".touch-interact")!
    .addEventListener("click", () => { world.setCueInput("touch"); world.interact(); });
  document.querySelector(".reset-button")!.addEventListener("click", () => {
    document.querySelector<HTMLElement>(".reset-confirmation")!.hidden = false;
  });
  document.querySelector(".reset-cancel")!.addEventListener("click", () => {
    document.querySelector<HTMLElement>(".reset-confirmation")!.hidden = true;
  });
  async function resetAdventure(freshStart = false) {
    if (!worldReady || world.busy || transitioning) {
      toast("正在回到安全的位置，请稍等一下再重新开始。");
      return false;
    }
    if (world.scene !== "room") {
      transitioning = true;
      world.paused = true;
      world.clearInput();
      showSceneTransition("room");
      try { await world.prepareScene("room", mapProgress); }
      catch { toast("小屋未能载入，原存档没有更改。"); return false; }
      finally { hideSceneTransition(); transitioning = false; world.paused = !started; afterCrossing = undefined; }
    }
    const { muted, sound, bgm, bassSound, volume } = progress;
    const next = { ...readProgress(null), generation: crypto.randomUUID?.() ?? String(Date.now()), muted, sound, bgm, bassSound, volume };
    let storage: Storage | undefined;
    try { storage = window.localStorage; } catch { /* A storage-disabled game can restart in memory. */ }
    resetInProgress = true;
    if (storage) {
      try { resetStoredProgress(storage, next); }
      catch {
        resetInProgress = false;
        try {
          const raw = storage.getItem(SAVE_KEY);
          if (raw && readProgress(raw).generation === next.generation) {
            reloadAfterSharedReset();
            return false;
          }
        } catch { /* The old in-memory adventure stays open if the reset could not start. */ }
        toast("浏览器未能完成清档，请恢复存储空间后重试。");
        return false;
      }
    }
    closePanels();
    if (freshStart) {
      started = false;
      document.querySelector(".intro-screen")!.classList.remove("dismissed");
    }
    journey = null;
    inventory.achievementBook.reset();
    notices.clear();
    progress = next;
    elders.reset();
    discoveries.leave();
    xiaoye.reset();
    cinema.reset();
    activities.reset();
    nature.reset();
    inventory.reset();
    starQuest.reset();
    flowerTrail.reset();
    town.reset();
    arcade.close();
    reader.close();
    dismissRevive();
    meadow.leave();
    fox.clear();
    if (freshStart) {
      inventory.setFitting(false);
      // Nature.reset has already started a fresh day; keep that new clock across reloads.
      for (const key of [NATURE_KEY, TOWN_TALKED_KEY, INVENTORY_KEY]) {
        try { localStorage.removeItem(key); } catch { /* Storage can be unavailable. */ }
      }
    }
    save();
    playClock.reset(started);
    activeClock.reset(started);
    update();
    world.switchScene("room");
    resetInProgress = false;
    refreshAchievements?.(false);
    if (started) saveLocation();
    else {
      showJourney();
      enter.innerHTML = `开始小冒险 ${icon("arrow")}`;
      document.querySelector(".intro-screen small")!.textContent = "可随时开关背景音乐、调节游戏音量 ♡";
    }
    world.paused = !started;
    document.querySelector<HTMLElement>(".reset-confirmation")!.hidden = true;
    if (freshStart) revealMapIfOffscreen();
    toast(freshStart ? "本机游戏存档已清空。" : "新的一场小冒险开始啦。");
    return true;
  }
  document.querySelector(".reset-confirm")!.addEventListener("click", () => resetAdventure());
  update();
  updateMailCount();
  updateActiveTime = mountDebugPanel(world,inventory,nature,flowerTrail,activeClock,async(scene,id,mode,encounter)=>{
    if(!worldReady || world.busy || transitioning) return false;
    if (encounter && !world.canEnter("meadow")) flowerTrail.setPreviewOpen(true);
    if (!world.canEnter(scene)) return false;
    begin();
    closePanels(); cinema.close(); arcade.close(); activities.close(); reader.close(); dismissRevive();
    if (encounter && world.scene === "meadow") {
      meadow.previewCampEncounter(encounter);
      world.canvas.focus({preventScroll:true});
      revealMapIfOffscreen();
      return true;
    }
    // Debug travel shares the normal crossing lock: a slow image must not move
    // the player after a reset or overwrite a newer navigation request.
    transitioning = true;
    world.paused = true;
    world.clearInput();
    showSceneTransition(scene);
    const spot = scenes[scene].spots.find(s => s.id === id);
    let arrived = false;
    try {
      await world.prepareScene(scene, mapProgress);
      if(world.busy || !world.canEnter(scene)) return false;
      const arrival = mode === "trap" ? scenes.challenge.hazards[0] : spot?.approach;
      if (world.scene === "room" && scene !== "room") fox.departed(false);
      world.switchScene(scene,arrival);
      arrived = true;
      return true;
    } finally {
      hideSceneTransition();
      world.paused = false;
      transitioning = false;
      const next = afterCrossing;
      afterCrossing = undefined;
      if (next) next();
      else if (arrived) {
        world.canvas.focus({preventScroll:true});
        if (encounter) meadow.previewCampEncounter(encounter);
        else if(mode === "open" && spot) world.onInteract(spot.id);
        revealMapIfOffscreen();
      }
    }
  }, toast, () => resetAdventure(true), {
    restoreReadingFocus: () => reader.inGame && reader.restoreFocus(),
    received: () => new Set(mailboxLetters(progress.residents).map(letter => letter.id)),
    receive: id => {
      const story = progress.residents;
      if (!grantDebugLetters(story, id)) return;
      save();
      refreshCampLetter();
      refreshMailboxViews();
    },
  });
  for (const id of GAME_IDS)
    if (!Object.values(scenes).some((s) => s.spots.some((p) => p.id === id)))
      throw new Error(`Missing activity: ${id}`);
}
