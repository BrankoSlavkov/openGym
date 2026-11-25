// Pages off a tab put the round back button beside a 34 px title, and the title sits the same
// 12 px from it on every one of them (#704, #764). Each page lays its header out inline, so this
// reads the source: the block right after the chevron is the title, at marginInlineStart 12,
// with no font size of its own.
import { describe, expect, it } from "vite-plus/test";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const PAGES = [
  "Admin",
  "History",
  "Measurements",
  "Muscles",
  "ProgressPhotos",
  "StructuralBalance",
];

// A screen converted to Solid is `<Name>.solid.tsx`, with Solid's style keys ('margin-inline-start').
const fileOf = (name: string) => {
  const solid = fileURLToPath(new URL(`./${name}.solid.tsx`, import.meta.url));
  return existsSync(solid) ? solid : fileURLToPath(new URL(`./${name}.tsx`, import.meta.url));
};

const titleAfterBack = (name: string) => {
  const src = readFileSync(fileOf(name), "utf8");
  const at = src.search(/<Icon name="chevronLeft"\s*\/>\s*<\/button>/);
  expect(at, `${name} has a back chevron`).toBeGreaterThan(-1);
  return src.slice(at, src.indexOf("</h1>", at));
};

describe("the title beside a page back button", () => {
  for (const name of PAGES) {
    it(`${name}: 12 px from the button, at the shared title size`, () => {
      const head = titleAfterBack(name);
      expect(head).toMatch(
        /<div style=\{\{ flex: 1, (?:marginInlineStart: 12|'margin-inline-start': '12px') \}\}>/,
      );
      expect(head).not.toMatch(/marginLeft|margin-left/);
      expect(head).not.toMatch(/<h1 style=\{\{[^}]*(?:fontSize|font-size)/);
    });
  }
});
