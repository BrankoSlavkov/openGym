import { describe, expect, it } from "vite-plus/test";
import { REMOVED_KEYS, clearRemovedKeys } from "./removed-keys.ts";

describe("clearRemovedKeys", () => {
  it("removes the keys of removed features and keeps the rest", () => {
    const items = new Map([
      ["gym_sister_nutrition_token", "secret"],
      ["gym_watch_v1", "{}"],
      ["gym_state_v1", '{"workouts":[]}'],
    ]);
    clearRemovedKeys({ removeItem: (key: string) => void items.delete(key) });
    expect([...items.keys()]).toEqual(["gym_state_v1"]);
  });

  it("never lists a key the app still uses", () => {
    expect(REMOVED_KEYS).not.toContain("gym_state_v1");
    expect(new Set(REMOVED_KEYS).size).toBe(REMOVED_KEYS.length);
  });

  it("does nothing when storage throws or is missing", () => {
    const throwing = {
      removeItem: () => {
        throw new Error("blocked");
      },
    };
    expect(() => clearRemovedKeys(throwing)).not.toThrow();
    expect(() => clearRemovedKeys(null)).not.toThrow();
  });
});
