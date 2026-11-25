import { afterEach, describe, expect, test } from "vite-plus/test";
import type { AppState } from "./domain-types.ts";

// Junk a profile may hold: only what the code under test reads.
const st = (o: unknown) => o as AppState;
import {
  PACKS,
  MOMENTS,
  STYLE_IDS,
  cueStyleOf,
  linesFor,
  pickLine,
  setOwnLines,
  startOwnFrom,
  ownLines,
  hasOwnLines,
  _resetPicks,
  LINES_MAX,
  sampleLine,
} from "./voice-styles.ts";

afterEach(() => _resetPicks());

describe("the style packs", () => {
  test("every pack has every moment, and lines with personality but no em dashes", () => {
    for (const [id, pack] of Object.entries(PACKS)) {
      expect(STYLE_IDS).toContain(id);
      for (const m of MOMENTS) {
        expect(Array.isArray(pack[m])).toBe(true);
        for (const l of pack[m]) {
          expect(l).not.toMatch(/—/);
          expect(l.length).toBeLessThan(80);
        }
        if (id !== "plain") expect(pack[m].length).toBeGreaterThanOrEqual(2);
      }
    }
  });
  test("the hype man shouts", () => {
    for (const m of MOMENTS) for (const l of PACKS.hype[m]) expect(l).toBe(l.toUpperCase());
  });
  test("an unknown style is just the facts", () => {
    expect(cueStyleOf(st({ cueStyle: "hogan" }))).toBe("plain");
    expect(linesFor({}, "restOver")).toEqual(["Rest is over"]);
    expect(sampleLine({ cueStyle: "calm" })).toBe(PACKS.calm.restOver[0]);
  });
});

describe("picking a line", () => {
  test("never the same twice in a row when there is a choice", () => {
    const S: AppState = { cueStyle: "deadpan" };
    let last = "";
    for (let k = 0; k < 20; k++) {
      const l = pickLine(S, "record", () => 0);
      expect(l).not.toBe(last);
      last = l;
    }
  });
  test("nothing to say is an empty line", () => {
    expect(pickLine({ cueStyle: "plain" }, "record")).toBe("");
    expect(pickLine({ cueStyle: "own" }, "record")).toBe("");
  });
});

describe("own lines", () => {
  test("the first edit starts from the pack on screen, every moment", () => {
    const s: AppState = { cueStyle: "hype" };
    setOwnLines(s, "restOver", ["YOU CAN DO IT, MATE!", "   ", "x".repeat(300)]);
    expect(s.cueStyle).toBe("own");
    expect(s.cueLines?.restOver?.[0]).toBe("YOU CAN DO IT, MATE!");
    expect(s.cueLines?.restOver).toHaveLength(2);
    expect(s.cueLines?.restOver?.[1]).toHaveLength(120);
    expect(s.cueLines?.record).toEqual(PACKS.hype.record);
    setOwnLines(s, "record", ["Wow"]);
    expect(s.cueLines?.restOver?.[0]).toBe("YOU CAN DO IT, MATE!");
    expect(hasOwnLines(s)).toBe(true);
  });
  test("at most LINES_MAX per moment, rubbish ignored", () => {
    expect(
      ownLines({ cueLines: { tenLeft: Array.from({ length: 20 }, (_, i) => "l" + i) } }, "tenLeft"),
    ).toHaveLength(LINES_MAX);
    expect(ownLines(st({ cueLines: "nope" }), "tenLeft")).toEqual([]);
    const s: AppState = {};
    setOwnLines(s, "kazoo", ["x"]);
    expect(s).toEqual({});
  });
  test("start over from a pack", () => {
    const s: AppState = { cueStyle: "own", cueLines: { record: ["mine"] } };
    startOwnFrom(s, "calm");
    expect(s.cueLines?.record).toEqual(PACKS.calm.record);
    expect(s.cueStyle).toBe("own");
  });
});
