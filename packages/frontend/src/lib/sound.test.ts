// @vitest-environment happy-dom
// lib/sound.js keeps one AudioContext per page; each test gets a fresh module so that state
// does not leak. The fake context records what the real one would be asked to do.
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import type { RestSoundId } from "./rest-sounds.ts";

type GainEvent = [kind: "set" | "ramp", v: number, at: number];
interface FakeWave {
  real: number[];
  imag: number[];
}
interface FakeOsc {
  frequency: {
    value: number;
    ramps: [number, number][];
    setValueAtTime(this: void): void;
    linearRampToValueAtTime(v: number, at: number): void;
  };
  type: string;
  wave: FakeWave | null;
  at?: number;
  until?: number;
  connect(this: void): void;
  setPeriodicWave(this: void, w: FakeWave): void;
  start(this: void, at: number): void;
  stop(this: void, at: number): void;
}
// A partial AudioContext: what lib/sound.ts asks of one.
class FakeCtx {
  static instances: FakeCtx[] = [];
  state: string;
  currentTime: number;
  destination: object;
  tones: { freq: number; at: number }[];
  resumes: number;
  suspends: number;
  gains: GainEvent[][];
  oscs: FakeOsc[];
  waves: number;
  constructor() {
    this.state = "suspended"; // what every browser hands back outside a user gesture
    this.currentTime = 0;
    this.destination = {};
    this.tones = [];
    this.resumes = 0;
    this.suspends = 0;
    this.gains = [];
    this.oscs = [];
    this.waves = 0;
    FakeCtx.instances.push(this);
  }
  resume() {
    this.resumes++;
    this.state = "running";
    return Promise.resolve();
  }
  suspend() {
    this.suspends++;
    this.state = "suspended";
    return Promise.resolve();
  }
  // Each gain remembers what it was asked to do, so the chime's loudness can be read back.
  createGain() {
    const events: GainEvent[] = [];
    this.gains.push(events);
    return {
      connect(this: void) {},
      gain: {
        setValueAtTime(this: void, v: number, at: number) {
          events.push(["set", v, at]);
        },
        exponentialRampToValueAtTime(this: void, v: number, at: number) {
          events.push(["ramp", v, at]);
        },
      },
    };
  }
  createOscillator() {
    // oxlint-disable-next-line typescript/no-this-alias -- The oscillator fixture captures its owning audio context.
    const ctx = this;
    const o: FakeOsc = {
      frequency: {
        value: 0,
        ramps: [],
        setValueAtTime(this: void) {},
        linearRampToValueAtTime(v: number, at: number) {
          this.ramps.push([v, at]);
        },
      },
      type: "",
      wave: null,
      connect(this: void) {},
      setPeriodicWave(this: void, w: FakeWave) {
        o.wave = w;
      },
      start(this: void, at: number) {
        ctx.tones.push({ freq: o.frequency.value, at });
        ctx.oscs.push(o);
        o.at = at;
      },
      stop(this: void, at: number) {
        o.until = at;
      },
    };
    return o;
  }
  createPeriodicWave(real: Float32Array, imag: Float32Array): FakeWave {
    this.waves++;
    return { real: [...real], imag: [...imag] };
  }
}
const asAudioCtor = (c: unknown) => c as typeof AudioContext;

let sound: typeof import("./sound.ts");
let session: { type: string };
const ctx = () => {
  const c = FakeCtx.instances[0];
  if (!c) throw new Error("no audio context made");
  return c;
};
const IPHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148";

const setDevice = (userAgent: string, maxTouchPoints = 0) => {
  Object.defineProperty(navigator, "userAgent", { value: userAgent, configurable: true });
  Object.defineProperty(navigator, "maxTouchPoints", { value: maxTouchPoints, configurable: true });
};

beforeEach(async () => {
  vi.useFakeTimers();
  FakeCtx.instances = [];
  window.AudioContext = asAudioCtor(FakeCtx);
  session = { type: "auto" };
  Object.defineProperty(navigator, "audioSession", {
    value: session,
    configurable: true,
    writable: true,
  });
  setDevice(IPHONE);
  vi.resetModules();
  sound = await import("./sound.ts");
});
afterEach(() => {
  vi.useRealTimers();
});

describe("sounds off", () => {
  it("creates no audio context and leaves the audio session alone", () => {
    sound.beep(false, 880, 0.15);
    sound.unlock(false);
    expect(FakeCtx.instances).toHaveLength(0);
    expect(session.type).toBe("auto");
  });
});

describe("iOS: silent switch and interruptions (#152)", () => {
  it("the first tone gets the context running and leaves the audio session type alone", () => {
    sound.beep(true, 880, 0.15);
    expect(ctx().resumes).toBe(1);
    expect(ctx().state).toBe("running");
    expect(ctx().tones).toEqual([{ freq: 880, at: 0 }]);
    expect(session.type).toBe("auto"); // the silent-switch override is the setting's job
  });

  it("resumes a context that a lock or app switch left suspended before scheduling the tone", () => {
    sound.beep(true, 880, 0.15);
    ctx().state = "interrupted"; // what iOS does on screen lock / app switch
    sound.beep(true, 660, 0.1);
    expect(ctx().resumes).toBe(2);
    expect(ctx().state).toBe("running");
    expect(ctx().tones).toHaveLength(2);
  });

  // A real context reports 'suspended' until its resume() settles, so a burst can issue one
  // resume() per tone in a browser — harmless. What this pins is the guard itself.
  it("skips resume when the context already reports running", () => {
    sound.beep(true, 880, 0.15);
    sound.beep(true, 880, 0.15, 0.25);
    expect(ctx().resumes).toBe(1);
  });

  it("replaces a context the browser has closed", () => {
    sound.beep(true, 880, 0.15);
    ctx().state = "closed";
    sound.beep(true, 880, 0.15);
    expect(FakeCtx.instances).toHaveLength(2);
    expect(FakeCtx.instances[1].tones).toHaveLength(1);
  });

  it("works in a browser without navigator.audioSession", () => {
    Object.defineProperty(navigator, "audioSession", {
      value: undefined,
      configurable: true,
      writable: true,
    });
    sound.beep(true, 880, 0.15);
    expect(ctx().tones).toHaveLength(1);
  });
});

describe("the context sleeps between beeps", () => {
  it("suspends about a second after the last tone of a burst has ended", () => {
    sound.beep(true, 880, 0.25, 0);
    sound.beep(true, 1320, 0.5, 0.35); // last tone ends at 0.35 + 0.5 + 0.05 = 0.9s
    vi.advanceTimersByTime(1500);
    expect(ctx().state).toBe("running");
    vi.advanceTimersByTime(500);
    expect(ctx().state).toBe("suspended");
    expect(ctx().suspends).toBe(1);
  });

  it("a later tone pushes the sleep out instead of cutting itself short", () => {
    sound.beep(true, 660, 0.1); // 3
    vi.advanceTimersByTime(1000);
    sound.beep(true, 660, 0.1); // 2
    vi.advanceTimersByTime(1000);
    sound.beep(true, 660, 0.1); // 1
    vi.advanceTimersByTime(1000);
    sound.beep(true, 880, 0.15, 0);
    sound.beep(true, 880, 0.15, 0.25); // 0: last tone ends at 0.25 + 0.15 + 0.05 = 0.45s
    expect(ctx().suspends).toBe(0);
    vi.advanceTimersByTime(1400);
    expect(ctx().state).toBe("running");
    vi.advanceTimersByTime(100);
    expect(ctx().state).toBe("suspended");
    expect(ctx().suspends).toBe(1);
  });

  it("a short tone scheduled during a longer one does not shorten the longer one's sleep", () => {
    sound.beep(true, 880, 0.5); // ends 0.55s → sleep at 1.55s
    sound.beep(true, 660, 0.1); // ends 0.15s → must not pull the sleep to 1.15s
    vi.advanceTimersByTime(1200);
    expect(ctx().state).toBe("running");
    vi.advanceTimersByTime(400);
    expect(ctx().state).toBe("suspended");
  });
});

describe("unlock from a tap", () => {
  it("gets the context created and running, without a tone", () => {
    sound.unlock(true);
    expect(FakeCtx.instances).toHaveLength(1);
    expect(ctx().state).toBe("running");
    expect(ctx().tones).toHaveLength(0);
  });

  it("lets the context sleep again on its own", () => {
    sound.unlock(true);
    vi.advanceTimersByTime(1000);
    expect(ctx().state).toBe("suspended");
  });

  it("a tick after the tap finds a context it can resume rather than one it must create", () => {
    sound.unlock(true);
    vi.advanceTimersByTime(1000);
    sound.beep(true, 660, 0.1);
    expect(FakeCtx.instances).toHaveLength(1);
    expect(ctx().state).toBe("running");
  });
});

// Discord, "Rest Timer Sound Notification too Quiet": the end of a rest has to carry over music.
describe("the chime at the end of a rest or a hold", () => {
  const peakOf = (events: GainEvent[]) => Math.max(...events.map(([, v]) => v));

  it("makes no sound and no context with sounds off", () => {
    sound.chime(false);
    expect(FakeCtx.instances).toHaveLength(0);
  });

  it("is high, low, high: none of the pitches of the countdown, a set tick or the finish fanfare", () => {
    sound.chime(true);
    const freqs = ctx().tones.map((tn) => tn.freq);
    expect(freqs).toHaveLength(3);
    expect(freqs[0]).toBeGreaterThan(freqs[1]);
    expect(freqs[2]).toBe(freqs[0]);
    for (const other of [660, 1040, 880, 1100, 1320]) expect(freqs).not.toContain(other);
  });

  it("peaks well above a beep and below the point where the output clips", () => {
    sound.beep(true, 660, 0.1);
    const beepPeak = peakOf(ctx().gains[0]);
    sound.chime(true);
    const chimePeaks = ctx().gains.slice(1).map(peakOf);
    expect(beepPeak).toBe(0.35);
    for (const p of chimePeaks) {
      expect(p).toBe(sound.CHIME_PEAK);
      expect(p).toBeGreaterThan(beepPeak * 2);
      expect(p).toBeLessThanOrEqual(1);
    }
  });

  it("never has two notes sounding at once, so they cannot add up past the peak", () => {
    sound.chime(true);
    const notes = ctx().oscs;
    for (let i = 1; i < notes.length; i++)
      expect(notes[i].at).toBeGreaterThanOrEqual(notes[i - 1].until ?? NaN);
  });

  it("holds its peak for most of each note instead of fading from the start", () => {
    sound.chime(true);
    const first = ctx().gains[0];
    const held = first.find(
      ([kind, v, at]) => kind === "set" && v === sound.CHIME_PEAK && at > 0.05,
    );
    expect(held).toBeTruthy();
  });

  it("uses one brighter periodic wave for all its notes", () => {
    sound.chime(true);
    expect(ctx().waves).toBe(1);
    expect(ctx().oscs.every((o) => o.wave && o.wave.imag.filter(Boolean).length > 1)).toBe(true);
  });

  it("falls back to a triangle wave without createPeriodicWave", async () => {
    class NoWaveCtx extends FakeCtx {}
    Object.defineProperty(NoWaveCtx.prototype, "createPeriodicWave", { value: undefined });
    window.AudioContext = asAudioCtor(NoWaveCtx);
    vi.resetModules();
    sound = await import("./sound.ts");
    sound.chime(true);
    expect(ctx().oscs.map((o) => o.type)).toEqual(["triangle", "triangle", "triangle"]);
  });

  it("leaves the plain beeps a sine at their old level", () => {
    sound.beep(true, 1040, 0.12);
    expect(ctx().oscs[0].type).toBe("sine");
    expect(ctx().oscs[0].wave).toBeNull();
  });

  it("lets the context sleep once its last note is over", () => {
    sound.chime(true); // the last note ends at 0.44 + 0.5 + 0.05 = 0.99s
    vi.advanceTimersByTime(1900);
    expect(ctx().state).toBe("running");
    vi.advanceTimersByTime(200);
    expect(ctx().state).toBe("suspended");
  });
});

// Settings → "Classic timer sound": the exact three beeps this replaced, picked back with a
// second argument rather than reviving the old inline beep() calls at the call sites.
describe("chime(enabled, classic) — the original three beeps", () => {
  it("makes no sound with sounds off, classic or not", () => {
    sound.chime(false, true);
    expect(FakeCtx.instances).toHaveLength(0);
  });

  it("is the same three tones and timing as the original beep() calls: 880, 880, 1320 Hz", () => {
    sound.chime(true, true);
    const tones = ctx().tones;
    expect(tones.map((tn) => tn.freq)).toEqual([880, 880, 1320]);
    expect(tones.map((tn) => tn.at)).toEqual([0, 0.25, 0.5]);
  });

  it("peaks at a plain beep's level, not the louder chime's", () => {
    sound.chime(true, true);
    const peakOf = (events: GainEvent[]) => Math.max(...events.map(([, v]) => v));
    for (const gain of ctx().gains) expect(peakOf(gain)).toBe(0.35);
  });

  it("fades from the start instead of holding its peak", () => {
    sound.chime(true, true);
    const first = ctx().gains[0];
    const held = first.find(([kind, v, at]) => kind === "set" && v === 0.35 && at > 0.05);
    expect(held).toBeFalsy();
  });

  it("is a plain sine, not the brighter periodic wave", () => {
    sound.chime(true, true);
    expect(ctx().waves).toBe(0);
    expect(ctx().oscs.every((o) => o.type === "sine" && o.wave === null)).toBe(true);
  });
});

// #306: a few more end-of-rest sounds to pick from, each its own shape, none of them clipping.
describe("the end-of-rest sounds (Settings → Sound)", () => {
  const peakOf = (events: GainEvent[]) => Math.max(...events.map(([, v]) => v));
  // The module keeps its context between sounds: start each one's record over.
  const fresh = () => {
    const c = FakeCtx.instances[0];
    if (c) {
      c.tones = [];
      c.gains = [];
      c.oscs = [];
    }
  };
  // The loudest the notes of a sound can add up to, sampling each one's gain curve as Web Audio
  // would run it: up from 0.001 in 20 ms, held, then down to 0.001 by the note's end.
  const loudest = (name: RestSoundId) => {
    const { notes, peak = 0.35, hold = 0 } = sound.REST_SOUNDS[name];
    const gain = (t: number, dur: number) => {
      const end = Math.max(0.02, dur * hold);
      if (t < 0 || t > dur) return 0;
      if (t < 0.02) return 0.001 * Math.pow(peak / 0.001, t / 0.02);
      if (t < end) return peak;
      return peak * Math.pow(0.001 / peak, (t - end) / (dur - end));
    };
    let max = 0;
    for (let t = 0; t < 3; t += 0.001)
      max = Math.max(
        max,
        notes.reduce((a, [, dur, when]) => a + gain(t - when, dur), 0),
      );
    return max;
  };

  it("offers the chime, the classic beeps and four more, each sounding different", () => {
    expect(sound.REST_SOUND_IDS).toEqual(["chime", "classic", "bell", "beep", "whistle", "soft"]);
    const shapes = new Set();
    for (const id of sound.REST_SOUND_IDS) {
      fresh();
      sound.chime(true, id);
      shapes.add(JSON.stringify(ctx().tones));
    }
    expect(shapes.size).toBe(sound.REST_SOUND_IDS.length);
  });

  it("never adds up past the point where the output clips", () => {
    for (const id of sound.REST_SOUND_IDS) expect(loudest(id), id).toBeLessThanOrEqual(1);
  });

  it("plays each note at its own peak, in its own timbre", () => {
    sound.chime(true, "bell");
    expect(ctx().gains.map(peakOf)).toEqual([0.55, 0.55]);
    expect(ctx().oscs.every((o) => o.wave && o.wave.imag[3] === 0.5)).toBe(true); // the bell's strong 3rd
    fresh();
    sound.chime(true, "soft");
    expect(ctx().oscs.every((o) => o.type === "sine")).toBe(true);
    expect(Math.max(...ctx().gains.map(peakOf))).toBeLessThan(sound.CHIME_PEAK / 2);
  });

  it("glides the whistle upwards, and nothing else", () => {
    sound.chime(true, "whistle");
    expect(ctx().oscs.map((o) => o.frequency.ramps.map(([v]) => v))).toEqual([[2100], [2500]]);
    fresh();
    sound.chime(true, "bell");
    expect(ctx().oscs.every((o) => !o.frequency.ramps.length)).toBe(true);
  });

  it("falls back to the chime for a name it does not know, and true still means classic", () => {
    sound.chime(true, "kazoo");
    expect(ctx().tones.map((tn) => tn.freq)).toEqual([1319, 988, 1319]);
    fresh();
    sound.chime(true, true);
    expect(ctx().tones.map((tn) => tn.freq)).toEqual([880, 880, 1320]);
  });

  it("reads the profile's pick, with the old classic switch and an older app's later choice", () => {
    expect(sound.restSoundOf({})).toBe("chime");
    expect(sound.restSoundOf(undefined)).toBe("chime");
    expect(sound.restSoundOf({ restSound: "bell" })).toBe("bell");
    expect(sound.restSoundOf({ restSound: "kazoo" })).toBe("chime");
    expect(sound.restSoundOf({ classicChime: true })).toBe("classic");
    // an older app switched to Classic after this one picked the bell: classic it is
    expect(sound.restSoundOf({ restSound: "bell", classicChime: true })).toBe("classic");
    // an older app switched Classic off again: back to the chime, not classic
    expect(sound.restSoundOf({ restSound: "classic", classicChime: false })).toBe("chime");
  });
});

// Discord (asierlama): vibration on or off on its own, the way sound is.
describe("vibrate switch", () => {
  let calls: VibratePattern[];
  beforeEach(() => {
    calls = [];
    Object.defineProperty(navigator, "vibrate", {
      value: (p: VibratePattern) => {
        calls.push(p);
        return true;
      },
      configurable: true,
      writable: true,
    });
  });
  afterEach(() => {
    Reflect.deleteProperty(navigator, "vibrate");
  });

  it("buzzes by default", () => {
    sound.vibrate([200, 100, 200]);
    expect(calls).toEqual([[200, 100, 200]]);
  });

  it("stays still once switched off, and buzzes again once switched back on", () => {
    sound.setVibrate(false);
    sound.vibrate(30);
    expect(calls).toEqual([]);
    sound.setVibrate(true);
    sound.vibrate(30);
    expect(calls).toEqual([30]);
  });

  it("reads a profile that never chose as on", () => {
    sound.setVibrate(false);
    sound.setVibrate(undefined);
    sound.vibrate(30);
    expect(calls).toEqual([30]);
  });

  it("is offered only where the browser can vibrate", () => {
    expect(sound.vibrateSupported()).toBe(true);
    Reflect.deleteProperty(navigator, "vibrate");
    Object.defineProperty(navigator, "vibrate", {
      value: undefined,
      configurable: true,
      writable: true,
    });
    expect(sound.vibrateSupported()).toBe(false);
    expect(() => sound.vibrate(30)).not.toThrow();
  });
});

// The end of a rest or a hold is an ordinary buzz.
describe("alertBuzz", () => {
  let calls: VibratePattern[];
  beforeEach(() => {
    calls = [];
    Object.defineProperty(navigator, "vibrate", {
      value: (p: VibratePattern) => {
        calls.push(p);
        return true;
      },
      configurable: true,
      writable: true,
    });
  });
  afterEach(() => {
    Reflect.deleteProperty(navigator, "vibrate");
    sound.setVibrate(true);
  });

  it("buzzes the ordinary way", () => {
    sound.alertBuzz([200, 100, 200]);
    expect(calls).toEqual([[200, 100, 200]]);
  });

  it("Vibrate off is off for it too", () => {
    sound.setVibrate(false);
    sound.alertBuzz([200, 100, 200]);
    expect(calls).toEqual([]);
  });
});
