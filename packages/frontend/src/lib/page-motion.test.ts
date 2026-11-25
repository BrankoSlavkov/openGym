import { expect, it } from "vite-plus/test";
import { pageMotion } from "./page-motion.ts";

it("slides a settings page in from the right and its parent back in from the left", () => {
  expect(pageMotion("/settings", "/settings/workout", "PUSH")).toBe("push");
  expect(pageMotion("/settings/workout", "/settings", "POP")).toBe("pop");
});

it("keeps the fade for tabs, fresh loads, siblings and back into a deeper page", () => {
  expect(pageMotion(null, "/settings", "POP")).toBe("fade");
  expect(pageMotion("/", "/settings", "PUSH")).toBe("fade");
  expect(pageMotion("/settings/workout", "/settings/data", "PUSH")).toBe("fade");
  expect(pageMotion("/settings", "/settings/workout", "POP")).toBe("fade");
  expect(pageMotion("/settings/account", "/settings", "PUSH")).toBe("fade");
  expect(pageMotion("/settingsx", "/settings", "POP")).toBe("fade");
});

// Settings → Reminders on Android in the light theme (Discord, 1.4.3): the page that slid in kept
// its slide's background and edge shadow for as long as it stayed open, a shadowed box inset by
// #app's padding and only as tall as its rows. The page itself keeps its class (`vpush`) after
// the slide, so whatever only belongs to the slide lives in the keyframes, which end with it.
it("a page that slid in keeps no background or shadow once the slide is over", async () => {
  const { readFileSync } = await import("node:fs");
  const { resolve } = await import("node:path");
  const source = readFileSync(resolve(process.cwd(), "src/App.styles.ts"), "utf8");
  for (const name of ["push", "pushRtl", "pop", "popRtl"]) {
    const frames =
      source.match(
        new RegExp("const " + name + " = stylex.keyframes\\(\\{([\\s\\S]*?)\\}\\)"),
      )?.[1] || "";
    expect(frames, name).toMatch(/transform/);
    expect(frames, name).not.toMatch(/boxShadow|background/);
  }
  for (const name of ["push", "pop"]) {
    const style = source.match(new RegExp("  " + name + ": \\{([\\s\\S]*?)\\n  \\},"))?.[1] || "";
    expect(style, name).toMatch(/animationName/);
    expect(style, name).not.toMatch(/boxShadow|background/);
  }
});
