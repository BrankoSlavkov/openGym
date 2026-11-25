import { describe, expect, it } from "vite-plus/test";
import { requestErrorText } from "./request-error.ts";

const LINES = { busy: "Busy line" };

describe("requestErrorText", () => {
  it("names the failure class when it has a line", () => {
    expect(
      requestErrorText(
        Object.assign(new Error("server words"), { data: { code: "busy" } }),
        LINES,
        "x",
      ),
    ).toBe("Busy line");
  });
  it("falls back to the error's own message, then to the fallback", () => {
    expect(
      requestErrorText(
        Object.assign(new Error("server words"), { data: { code: "nope" } }),
        LINES,
        "x",
      ),
    ).toBe("server words");
    expect(requestErrorText(new Error(""), LINES, "Fallback")).toBe("Fallback");
    expect(requestErrorText(null, LINES, "Fallback")).toBe("Fallback");
  });
  it("never reads a prototype member as a class line", () => {
    expect(requestErrorText({ data: { code: "constructor" } }, LINES, "Fallback")).toBe("Fallback");
  });
});
