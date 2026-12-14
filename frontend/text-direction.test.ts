import { describe, expect, it } from "vitest";
import { textDirection } from "./text-direction";

describe("textDirection", () => {
  it("reads right-to-left scripts right to left", () => {
    expect(textDirection("دلم برای تو تنگ شده")).toBe("rtl");
    expect(textDirection("قلبي معك")).toBe("rtl");
    expect(textDirection("دل میرا ٹوٹ گیا")).toBe("rtl");
    expect(textDirection("אני אוהב אותך")).toBe("rtl");
  });
  it("keeps a Persian line right to left when it opens on English", () => {
    expect(textDirection("Baby دلم برات تنگ شده")).toBe("rtl");
  });
  it("keeps other scripts and empty text left to right", () => {
    expect(textDirection("Hello there")).toBe("ltr");
    expect(textDirection("こんにちは")).toBe("ltr");
    expect(textDirection("I said سلام to everyone here")).toBe("ltr");
    expect(textDirection("")).toBe("ltr");
    expect(textDirection("123 !")).toBe("ltr");
  });
});
