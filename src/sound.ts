// Scene music and synthesized effects, including the badge chime, share the mixer.
import type { BaseSceneId, SceneId } from "./maps";
import { isTownInterior } from "./town-interior-id";
import type { FoxCall } from "./fox-memory";
import { createLullaby, eighthLength, lullabyPulses } from "./lullaby";
import type { RadioTrack } from "./town-keepsakes";
let context: AudioContext | undefined;
let master: GainNode | undefined;
let music: GainNode | undefined;
let effects: GainNode | undefined;
let enabled = true,
  bgm = true,
  volume = 0.45;
let cinemaMuted = false;
const quietFor = new Set<"cinema" | "bass" | "town-radio">();
let scene: BaseSceneId = "room",
  nextNote = 0,
  step = 0;
let scheduler: ReturnType<typeof setInterval> | undefined;
const midi = (note: number) => 440 * 2 ** ((note - 69) / 12);
function tone(
  note: number,
  time: number,
  duration: number,
  level: number,
  bus: GainNode,
  type: OscillatorType = "sine",
) {
  if (!context) return;
  const oscillator = context.createOscillator(),
    gain = context.createGain();
  oscillator.type = type;
  oscillator.frequency.value = midi(note);
  gain.gain.setValueAtTime(0, time);
  gain.gain.linearRampToValueAtTime(level, time + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);
  oscillator.connect(gain).connect(bus);
  oscillator.start(time);
  oscillator.stop(time + duration + 0.03);
  oscillator.onended = () => {
    oscillator.disconnect();
    gain.disconnect();
  };
  return oscillator;
}
// A soft rising bell flourish, voiced directly on the interaction-effects bus.
export function playAchievementSound() {
  if (!context || !effects || !canPlayEffects() || !volume || context.state !== "running") return;
  const at = context.currentTime + .015;
  tone(74, at, .23, .15, effects, "triangle");
  tone(78, at + .075, .28, .13, effects);
  tone(81, at + .15, .34, .15, effects);
  tone(86, at + .24, .50, .17, effects);
  tone(93, at + .24, .23, .035, effects);
}
function canPlayEffects() {
  return enabled && !cinemaMuted && !document.hidden;
}
function levels() {
  if (!context || !master || !music || !effects) return;
  if (cinemaMuted) master.gain.setValueAtTime(0, context.currentTime);
  else master.gain.setTargetAtTime(volume, context.currentTime, 0.06);
  music.gain.setTargetAtTime(
    bgm && !document.hidden ? (quietFor.size ? 0.04 : 0.28) : 0,
    context.currentTime,
    0.15,
  );
  effects.gain.setTargetAtTime(enabled ? 0.42 : 0, context.currentTime, 0.03);
}
export function unlockAudio() {
  context ??= new AudioContext();
  if (!master) {
    master = context.createGain();
    music = context.createGain();
    effects = context.createGain();
    master.gain.value = music.gain.value = effects.gain.value = 0;
    music.connect(master);
    effects.connect(master);
    master.connect(context.destination);
    const playPulse = createLullaby(context, music);
    nextNote = context.currentTime + 0.05;
    scheduler = setInterval(() => {
      if (
        !context ||
        !music ||
        cinemaMuted ||
        document.hidden ||
        context.state !== "running" ||
        !bgm
      ) {
        nextNote = (context?.currentTime ?? 0) + 0.05;
        return;
      }
      if (nextNote < context.currentTime) nextNote = context.currentTime + 0.02;
      while (nextNote < context.currentTime + 0.15) {
        playPulse(step, nextNote, scene);
        step = (step + 1) % lullabyPulses;
        nextNote += eighthLength(scene);
      }
    }, 60);
  }
  levels();
  void context.resume().catch(() => {});
}
export function setSound(value: boolean) {
  enabled = value;
  levels();
}
export function setMusic(value: boolean) {
  bgm = value;
  levels();
}
export function setVolume(value: number) {
  volume = Math.max(0, Math.min(1, value));
  levels();
}
export function setCinemaMuted(value: boolean) {
  if (cinemaMuted === value) return;
  cinemaMuted = value;
  levels();
}
export function setMusicScene(value: SceneId) {
  scene = isTownInterior(value) ? "room" : value;
}
export function duckMusic(value: boolean, source: "cinema" | "bass" | "town-radio" = "cinema") {
  if (value) quietFor.add(source); else quietFor.delete(source);
  levels();
}

export const townRadioDuration = 2.2;
export function playTownRadio(track?: RadioTrack) {
  if (!context || !effects || !canPlayEffects() || !volume || context.state !== "running") return;
  const bus = context.createGain();
  bus.connect(effects);
  const start = context.currentTime + .035;
  duckMusic(true, "town-radio");
  if (track === "creek") {
    const buffer = context.createBuffer(1, Math.ceil(context.sampleRate * townRadioDuration), context.sampleRate);
    const samples = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < samples.length; i++) {
      const t = i / context.sampleRate;
      last = last * .94 + (Math.random() * 2 - 1) * .06;
      samples[i] = last * (.33 + .1 * Math.sin(29 * t)) * Math.sin(Math.PI * i / samples.length);
    }
    const water = context.createBufferSource();
    water.buffer = buffer;
    water.connect(bus);
    water.start(start);
    water.onended = () => water.disconnect();
  } else if (track === "bells") {
    [88, 83, 91].forEach((pitch, i) => tone(pitch, start + .23 * i, .64, .075, bus));
  }
  [64, 67, 71, 74, 72].forEach((pitch, i) => tone(pitch, start + .12 + .29 * i, .7, .15, bus));
  let active = true;
  const stop = () => {
    if (!active) return;
    active = false;
    clearTimeout(end);
    bus.disconnect();
    duckMusic(false, "town-radio");
    document.removeEventListener("visibilitychange", onVisibility);
  };
  const onVisibility = () => { if (document.hidden) stop(); };
  const end = setTimeout(stop, (townRadioDuration + .1) * 1000);
  document.addEventListener("visibilitychange", onVisibility);
  return stop;
}
const echoNotes: Record<string, number[]> = {
  "echo-leaf": [64], "echo-bell": [67], "echo-star": [71],
  "echo-broadcast": [64,67,71,74,71,67,64],
};
// A small voiced glide with a rounded vowel, on the same effects bus as footsteps.
const foxPhrases: Record<FoxCall, number[][]> = {
  welcome: [[0,.20,490,740,570],[.19,.26,560,655,405]],
  farewell: [[0,.28,450,535,335],[.40,.16,410,475,365],[.56,.23,425,495,305]],
  content: [[0,.30,420,560,435],[.30,.25,445,590,365]],
  cross: [[0,.16,590,810,490],[.22,.18,565,735,455]],
};
export function foxCry(call: FoxCall) {
  if (!context || !effects || !canPlayEffects() || !volume || context.state !== "running") return;
  for (const [delay, duration, start, peak, end] of foxPhrases[call]) {
    const at = context.currentTime + delay, voice = context.createOscillator();
    const throat = context.createBiquadFilter(), envelope = context.createGain();
    voice.type = "triangle";
    voice.frequency.setValueAtTime(start, at);
    voice.frequency.exponentialRampToValueAtTime(peak, at + duration * .36);
    voice.frequency.exponentialRampToValueAtTime(end, at + duration);
    throat.type = "lowpass"; throat.frequency.value = 1450; throat.Q.value = .8;
    envelope.gain.setValueAtTime(.0001, at);
    envelope.gain.exponentialRampToValueAtTime(.13, at + .035);
    envelope.gain.exponentialRampToValueAtTime(.0001, at + duration);
    voice.connect(throat); throat.connect(envelope); envelope.connect(effects);
    voice.start(at); voice.stop(at + duration + .01);
    voice.onended = () => { voice.disconnect(); throat.disconnect(); envelope.disconnect(); };
  }
}
export function sfx(name: string) {
  if (!context || !effects || !canPlayEffects()) return;
  if (name === "camp-bird") {
    for (const [delay, pitch] of [[0, 92], [.12, 94]]) {
      const at = context.currentTime + delay;
      const chirp = tone(pitch, at, .095, .052, effects);
      chirp?.frequency.setValueAtTime(midi(pitch), at);
      chirp?.frequency.exponentialRampToValueAtTime(midi(pitch + 6), at + .045);
      chirp?.frequency.exponentialRampToValueAtTime(midi(pitch + 2), at + .09);
    }
    return;
  }
  if (Object.hasOwn(echoNotes, name)) {
    echoNotes[name].forEach((pitch, i) => tone(pitch, context!.currentTime + i * .32, .82, .085, effects!, "sine"));
    return;
  }
  if (name === "starlight") {
    tone(76, context.currentTime, .58, .065, effects, "sine");
    tone(83, context.currentTime + .14, .88, .046, effects, "sine");
    return;
  }
  const notes: Record<string, number[]> = {
    step: [41],
    interact: [79],
    complete: [72, 76, 79, 84],
    checkpoint: [76, 79, 84],
    stumble: [62, 58, 53],
    revive: [67, 72, 76],
    portal: [72, 79],
    blow: [83, 79, 74],
    slice: [88, 81],
    flip: [76],
    match: [76, 83],
    inflate: [72, 74],
    release: [76, 81, 88],
    launch: [60, 72, 84],
    burst: [84, 79, 88, 91],
  };
  (notes[name] ?? notes.interact).forEach((note, i) =>
    tone(
      note,
      context!.currentTime + i * 0.065,
      name === "step" ? 0.045 : 0.28,
      name === "step" ? 0.04 : 0.12,
      effects!,
      "triangle",
    ),
  );
  if (["burst", "blow", "slice"].includes(name)) {
    const buffer = context.createBuffer(
      1,
      context.sampleRate * 0.3,
      context.sampleRate,
    );
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++)
      data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 3;
    const source = context.createBufferSource(),
      gain = context.createGain(),
      filter = context.createBiquadFilter();
    source.buffer = buffer;
    filter.type = "lowpass";
    filter.frequency.value = name === "blow" ? 700 : 1800;
    gain.gain.value = 0.07;
    source.connect(filter).connect(gain).connect(effects);
    source.start();
    source.onended = () => {
      source.disconnect();
      filter.disconnect();
      gain.disconnect();
    };
  }
}
export function chime(success = false) {
  sfx(success ? "complete" : "interact");
}
document.addEventListener("visibilitychange", () => {
  // Edge can deliver the final visibilitychange after a non-cached pagehide.
  if (!context || context.state === "closed") return;
  levels();
  if (document.hidden) void context.suspend().catch(() => {});
  else {
    nextNote = context.currentTime + 0.05;
    void context.resume().catch(() => {});
  }
});
window.addEventListener("pagehide", (event) => {
  if (event.persisted) {
    void context?.suspend().catch(() => {});
    return;
  }
  clearInterval(scheduler);
  if (context && context.state !== "closed") void context.close().catch(() => {});
});
window.addEventListener("pageshow", (event) => {
  if (event.persisted && context && !document.hidden) {
    nextNote = context.currentTime + 0.05;
    void context.resume().catch(() => {});
  }
});
