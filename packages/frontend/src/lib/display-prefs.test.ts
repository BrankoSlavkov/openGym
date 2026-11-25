// @vitest-environment happy-dom
// Settings → Look & Home → Motion and Text size (lib/display-prefs.ts).
import { afterEach, describe, expect, it } from "vite-plus/test";
import {
  readDisplay,
  applyDisplay,
  _resetDisplay,
  textScaleFor,
  TEXT_SIZES,
} from "./display-prefs.ts";

afterEach(() => {
  applyDisplay({ motion: "system", text: "default" }, { save: true });
  localStorage.clear();
});

describe("display prefs", () => {
  it("starts like the phone at the default size", () => {
    localStorage.clear();
    expect(readDisplay()).toEqual({ motion: "system", text: "default" });
  });

  it('less motion makes the whole app hear "reduce motion"', () => {
    _resetDisplay();
    const real: MediaQueryList = {
      matches: false,
      media: "",
      onchange: null,
      addListener(this: void) {},
      removeListener(this: void) {},
      addEventListener(this: void) {},
      removeEventListener(this: void) {},
      dispatchEvent: () => true,
    };
    const win = { matchMedia: (_query: string) => real, document };
    applyDisplay({ motion: "less", text: "large" }, { save: true, win });
    expect(win.matchMedia("(prefers-reduced-motion: reduce)").matches).toBe(true);
    expect(typeof win.matchMedia("(prefers-reduced-motion: reduce)").addEventListener).toBe(
      "function",
    );
    expect(win.matchMedia("(min-width: 600px)").matches).toBe(false);
    expect(document.documentElement.classList.contains("reduce-motion")).toBe(true);
    expect(document.documentElement.style.fontSize).toBe("112%");
    expect(readDisplay()).toEqual({ motion: "less", text: "large" });
    applyDisplay({ motion: "system", text: "default" }, { win });
    expect(win.matchMedia("(prefers-reduced-motion: reduce)").matches).toBe(false);
    expect(document.documentElement.classList.contains("reduce-motion")).toBe(false);
    expect(document.documentElement.style.fontSize).toBe("");
  });

  it("ignores what it does not know", () => {
    localStorage.setItem("gym_display", JSON.stringify({ motion: "wild", text: "huge" }));
    expect(readDisplay()).toEqual({ motion: "system", text: "default" });
  });

  it("has six sizes, Smallest to Largest, in order", () => {
    const k = Object.values(TEXT_SIZES);
    expect(Object.keys(TEXT_SIZES)).toEqual([
      "smallest",
      "small",
      "default",
      "large",
      "larger",
      "largest",
    ]);
    expect([...k].sort((a, b) => a - b)).toEqual(k);
    expect(TEXT_SIZES.smallest).toBeCloseTo(0.82);
    expect(TEXT_SIZES.largest).toBeCloseTo(1.4);
    localStorage.setItem("gym_display", JSON.stringify({ motion: "system", text: "largest" }));
    expect(readDisplay().text).toBe("largest");
  });

  it("Default is the browser's own size; a pick is a fixed factor", () => {
    expect(textScaleFor("default")).toBe(1);
    expect(textScaleFor("nonsense")).toBe(1);
    expect(textScaleFor("larger")).toBe(1.25);
    _resetDisplay();
    applyDisplay({ motion: "system", text: "largest" }, { win: { document } });
    expect(document.documentElement.style.fontSize).toBe("140%");
    applyDisplay({ motion: "system", text: "default" }, { win: { document } });
    expect(document.documentElement.style.fontSize).toBe("");
  });
});
