// A cardio row with the incline at 320px: three steppers pushed the tick past the card's edge
// (found while adding the effort chip, QOL Q5). Below 360px the incline drops its −/+ and keeps
// the typed number, like the effort column; wider screens keep the buttons.
import appCss from "virtual:opengym-selector-css";
import { describe, expect, it } from "vite-plus/test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const css = appCss.replace(/\/\*[\s\S]*?\*\//g, "");
// The set rows and their column heads live in views/workout/ since the screen was split (S6), in
// Solid since E3b (migration-plan.md).
const jsx = ["PlainSetRow.solid.tsx", "SetsCard.solid.tsx"]
  .map((f) => readFileSync(resolve(process.cwd(), "src/views/workout", f), "utf8"))
  .join("\n");

describe("the incline column on a narrow phone", () => {
  it("loses its buttons below 360px only, and its header narrows with it", () => {
    const narrow = [...css.matchAll(/@media \(max-width:(\d+)px\)\{([\s\S]*?)\n\}/g)].filter((m) =>
      /\.setrow \.stp\.inc:not\(\.plain\)>button\{display:none\}/.test(m[2]),
    );
    expect(narrow).toHaveLength(1);
    expect(+narrow[0][1]).toBe(359);
    expect(narrow[0][2]).toMatch(/\.setrow \.stp\.inc,\.sethead \.inc-sp\{--btn-floor:0px\}/);
    expect(css.replace(narrow[0][0], "")).not.toMatch(/\.stp\.inc[^{]*>button\{display:none/);
    expect(jsx).toContain("'r-sp inc-sp'");
    expect(jsx).toContain('cls="r inc"');
  });
});

// Full QA 146: a cardio row with the incline is an eff3 row, which sized its middle column for a
// reps count; at 360 and 375 px the speed "10.5" read "10.!". A decimal middle column is wider.
describe("the speed column of a cardio row with the incline", () => {
  it("is marked decimal on the row and the header, and gets the wider number width", () => {
    expect(jsx).toContain("cls={col2().dec ? 'r dec' : 'r'}");
    expect(jsx).toContain("class={col2().dec ? 'r-sp dec' : 'r-sp'}");
    expect(css).toMatch(
      /\.setrow\.eff3 \.stp\.r\.dec,\.sethead\.eff3 \.r-sp\.dec\{--num:calc\(36px \* var\(--num-k\)\)\}/,
    );
  });
});
