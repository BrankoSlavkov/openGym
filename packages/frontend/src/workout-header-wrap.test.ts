// The workout header's clock and set count ("0:02 · 0/19 подходов") sits next to the Finish pill.
// In ru/uk at phone width a one-line ellipsis cut exactly the 0/19; the line may wrap to two now.
import appCss from "virtual:opengym-selector-css";
import { describe, expect, it } from "vite-plus/test";

const css = appCss.replace(/\/\*[\s\S]*?\*\//g, "");

describe("the workout header subtitle", () => {
  it("wraps to a second line instead of cutting the set count", () => {
    const rule = css.match(/\.whdr-mid \.sub\{([^}]*)\}/)?.[1] || "";
    expect(rule).not.toBe("");
    expect(rule).not.toMatch(/nowrap/);
    expect(rule).not.toMatch(/text-overflow:ellipsis/);
    expect(rule).toMatch(/line-clamp:2/);
  });
});
