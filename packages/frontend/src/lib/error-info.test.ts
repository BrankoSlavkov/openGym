import { describe, expect, it } from "vite-plus/test";
import { errorInfo } from "./error-info.ts";

describe("errorInfo", () => {
  it("reads an api error: status, code and the answer", () => {
    const e = Object.assign(new Error("nope"), {
      status: 429,
      data: { code: "locked", retryAfter: 30, extra: 1 },
    });
    const info = errorInfo(e);
    expect(info).toMatchObject({ name: "Error", message: "nope", status: 429 });
    expect(info.data).toEqual({ code: "locked", retryAfter: 30, extra: 1 });
  });
  it("reads a DOMException name from a passkey prompt", () => {
    expect(errorInfo(new DOMException("closed", "NotAllowedError")).name).toBe("NotAllowedError");
  });
  it("drops fields of the wrong type, and anything that is not an object", () => {
    expect(errorInfo({ status: "500", data: { code: 7 } })).toMatchObject({
      status: undefined,
      data: { code: undefined },
    });
    expect(errorInfo(null)).toEqual({});
    expect(errorInfo("boom")).toEqual({});
  });
});
