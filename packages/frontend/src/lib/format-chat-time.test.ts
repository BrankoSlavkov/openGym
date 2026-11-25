import { describe, expect, it } from "vite-plus/test";
import { fmtChatTimestamp } from "./format.ts";

describe("fmtChatTimestamp", () => {
  it("formats the date and time in en-GB", () => {
    const at = new Date(2026, 9, 9, 13, 5);
    const now = new Date(2026, 9, 10, 10, 0);
    const expected = `${at.toLocaleDateString("en-GB", { day: "numeric", month: "short" })} · ${at.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}`;
    expect(fmtChatTimestamp(at.getTime(), now.getTime())).toBe(expected);
  });

  it("keeps same-day timestamps time-only in the local time zone", () => {
    const at = new Date(2026, 9, 10, 0, 5);
    const now = new Date(2026, 9, 10, 23, 55);
    expect(fmtChatTimestamp(at.getTime(), now.getTime())).toBe(
      at.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }),
    );
  });
});
