import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vite-plus/test";
import { compileSelectorStyles } from "../scripts/compile-selector-styles.ts";
import appCss from "virtual:opengym-selector-css";

describe("component selector styles", () => {
  it("keeps component rules out of the global stylesheet", () => {
    const globals = readFileSync(new URL("./index.css", import.meta.url), "utf8");
    for (const selector of [".hdr", "#timer", ".setrow", ".lrow", ".plan-order"]) {
      const escaped = selector.replace(/[.#]/g, "\\$&");
      const rule = new RegExp(`(?:^|[ }\\n])${escaped}(?:[ .:{]|$)`);
      const css = globals.replace(/\/\*[\s\S]*?\*\//g, "");
      expect(css).not.toMatch(rule);
      expect(appCss).toMatch(rule);
    }
  });

  it("preserves selector order, fallbacks, shorthand order and importance", () => {
    const dir = mkdtempSync(join(tmpdir(), "opengym-stylex-"));
    try {
      const file = join(dir, "fixture.selectors.styles.ts");
      writeFileSync(
        file,
        `
        import * as stylex from '@stylexjs/stylex'
        export const selectorStyles = stylex.create({
          base: {
            paddingInlineStart: '1px',
            padding: '0 !important',
            inlineSize: '20px',
            background: stylex.firstThatWorks('color-mix(in srgb,red,blue)', 'red'),
          },
          narrow: { paddingInlineStart: '2px' },
        })
        export const selectors = [
          [4, ['@media (max-width:400px)', [['.row + .row::before', selectorStyles.narrow]]]],
          [2, ['.row:has(button)', selectorStyles.base]],
        ]
      `,
      );
      const css = compileSelectorStyles(
        "/* stylex-selectors: 2 */\n:root{--token:1}\n/* stylex-selectors: 4 */",
        [file],
      );
      expect(css).toBe(
        [
          ".row:has(button){padding-inline-start:1px;padding:0!important;inline-size:20px;background:red;background:color-mix(in srgb,red,blue)}",
          ":root{--token:1}",
          "@media (max-width:400px){.row + .row::before{padding-inline-start:2px}}",
        ].join("\n"),
      );
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
