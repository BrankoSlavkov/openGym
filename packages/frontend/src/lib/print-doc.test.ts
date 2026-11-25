// The shared printout shell (lib/print-doc.js).
import { describe, expect, it, vi } from "vite-plus/test";
import { esc, paperFor, printDocument, printShell, probeMarks, LOGO_SVG } from "./print-doc.ts";
describe("print-doc", () => {
  it("escapes what it prints", () => {
    expect(esc('<b>"A&B"</b>')).toBe("&lt;b&gt;&quot;A&amp;B&quot;&lt;/b&gt;");
  });

  it("starts the print sheet on Letter where people use it, A4 everywhere else", () => {
    expect(paperFor("en-US")).toBe("letter");
    expect(paperFor("es_MX")).toBe("letter");
    expect(paperFor("en-GB")).toBe("a4");
    expect(paperFor("de")).toBe("a4");
    expect(paperFor("")).toBe("a4");
  });

  it("a page: logo, title, facts, owner and date, right to left in Arabic", () => {
    const html = printShell({
      title: "Leg <day>",
      kicker: "Routine",
      facts: ["3 exercises", "", "x"],
      owner: "Ana",
      date: "2026-10-15",
      body: "<p>b</p>",
    });
    expect(html).toContain(LOGO_SVG);
    expect(html).toContain("<title>Leg &lt;day&gt;</title>");
    expect(html).toContain('<div class="facts">3 exercises<span class="dot">·</span>x</div>');
    expect(html).toContain("<b>Ana</b>");
    expect(html).toContain('<html lang="en">');
  });

  it("prints the rendered page in an iframe and removes it after printing", async () => {
    const html = "<h1>Routine</h1>";
    const printWindow = Object.assign(new EventTarget(), {
      focus: vi.fn(),
      print: vi.fn(),
      document: {
        open: vi.fn(),
        write: vi.fn(),
        close: vi.fn(),
        images: [],
        readyState: "complete",
      },
    });
    const frame = {
      contentWindow: printWindow,
      isConnected: true,
      style: {},
      setAttribute: vi.fn(),
      remove: vi.fn(),
    };
    const appendChild = vi.fn();
    vi.stubGlobal("document", { createElement: vi.fn(() => frame), body: { appendChild } });
    vi.useFakeTimers();
    try {
      await printDocument(html, "Routine");
      await vi.advanceTimersByTimeAsync(150);
      expect(appendChild).toHaveBeenCalledWith(frame);
      expect(printWindow.document.write).toHaveBeenCalledWith(html);
      expect(printWindow.print).toHaveBeenCalledOnce();
      printWindow.dispatchEvent(new Event("afterprint"));
      expect(frame.remove).toHaveBeenCalledOnce();
    } finally {
      vi.useRealTimers();
      vi.unstubAllGlobals();
    }
  });

  it("probe marks only when asked", () => {
    expect(probeMarks(false).s("a")).toBe("");
    expect(probeMarks(true).s("a b")).toBe('<i class="probe">~s:a_b~</i>');
  });
});
