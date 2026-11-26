import appCss from "virtual:opengym-selector-css";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vite-plus/test";

// Full QA 146: with the Community button (LIBRARY=on) the Library header held three buttons in a row
// that could not wrap: at 360 px "By muscle" broke in two and Ladders ran off the screen.
describe("the Library header buttons", () => {
  const css = appCss;
  const jsx = readFileSync(resolve(process.cwd(), "src/views/Library.solid.tsx"), "utf8");
  it("wrap as a row and keep each label on one line", () => {
    expect(jsx).toContain('class="row lib-hdr-btns"');
    expect(css).toMatch(/\.hdr\.lib-hdr \.lib-hdr-btns\{flex-wrap:wrap;row-gap:6px;min-width:0\}/);
    expect(css).toMatch(/\.hdr\.lib-hdr \.lib-hdr-btns \.btn\{white-space:nowrap\}/);
  });
});
