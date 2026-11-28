import type { RestState } from "./rest.ts";

export const campEncounterIds = ["bird", "butterfly", "jelly", "marshmallow", "starFawn", "moonBoat", "cloudWhale"] as const;
export type CampEncounterId = typeof campEncounterIds[number];
const phases = {
  arrival: { seconds: 1.6, first: 0, count: 4, still: 3 },
  waiting: { seconds: 6, first: 3, count: 1, still: 3 },
  passive: { seconds: 2, first: 4, count: 4, still: 5 },
  active: { seconds: 3.2, first: 8, count: 8, still: 12 },
} as const;
export type CampEncounterPhase = keyof typeof phases;
export interface CampEncounter {
  id: CampEncounterId;
  phase: CampEncounterPhase;
  elapsed: number;
}

const encounterChance = .79;

export class CampEncounters {
  private seat: RestState | null = null;
  private event: CampEncounter | null = null;
  private previewing = false;
  private delay: number | null = null;
  private reserved = false;
  private weights = campEncounterIds.map(() => 1);
  private random: () => number;

  constructor(random: () => number = Math.random) {
    this.random = random;
  }

  get current(): Readonly<CampEncounter> | null { return this.reserved ? null : this.event; }

  preview(id: CampEncounterId, seat: RestState, reservedForStory: boolean) {
    this.tick(0, seat, reservedForStory);
    this.event = { id, phase: "arrival", elapsed: 0 };
    this.previewing = true;
    this.delay = null;
  }

  reset() {
    this.seat = null;
    this.event = null;
    this.previewing = false;
    this.delay = null;
    this.reserved = false;
  }

  private drawVisitor(): CampEncounterId {
    const total = this.weights.reduce((sum, weight) => sum + weight, 0);
    let ticket = this.random() * total;
    let chosen = 0;
    while (chosen < this.weights.length - 1 && ticket >= this.weights[chosen]) {
      ticket -= this.weights[chosen];
      chosen++;
    }
    // Share the chosen visitor's chance equally among everyone who missed.
    // The total stays fixed, so each missed visitor's actual probability rises.
    const share = this.weights[chosen] / (this.weights.length - 1);
    this.weights = this.weights.map((weight, index) => index === chosen ? 0 : weight + share);
    return campEncounterIds[chosen];
  }

  tick(seconds: number, seat: RestState | null, reservedForStory: boolean) {
    if (seat !== this.seat) {
      this.reset();
      this.seat = seat;
    }
    if (!seat) return;
    const wasReserved = this.reserved;
    this.reserved = reservedForStory;
    // The tick which finishes the letter belongs to Patrick's presentation.
    if (reservedForStory || wasReserved) return;
    while (seconds > 0) {
      if (!this.event) {
        this.delay ??= 3 + 4 * this.random();
        if (seconds < this.delay) { this.delay -= seconds; return; }
        seconds -= this.delay;
        this.delay = null;
        if (this.random() < encounterChance) {
          this.event = { id: this.drawVisitor(), phase: "arrival", elapsed: 0 };
          this.previewing = false;
        }
      } else {
        const remaining = phases[this.event.phase].seconds - this.event.elapsed;
        if (seconds < remaining) { this.event.elapsed += seconds; return; }
        seconds -= remaining;
        if (this.event.phase === "arrival" || this.event.phase === "waiting") {
          this.event.phase = this.event.phase === "arrival" ? "waiting" : "passive";
          this.event.elapsed = 0;
        } else this.event = null;
      }
    }
  }

  respond(onNaturalResponse?: (id: CampEncounterId) => void) {
    if (this.reserved || this.event?.phase !== "waiting") return false;
    this.event.phase = "active";
    this.event.elapsed = 0;
    if (!this.previewing) onNaturalResponse?.(this.event.id);
    return true;
  }

  frame(reduced: boolean) {
    if (!this.event) return 0;
    const phase = phases[this.event.phase];
    if (reduced) return phase.still;
    return phase.first + Math.min(phase.count - 1, Math.floor(this.event.elapsed * phase.count / phase.seconds));
  }
}
