import { describe, it, expect } from "vitest";
import { bacaLebarCookie } from "../tata-letak";

describe("bacaLebarCookie", () => {
  it("mengembalikan mode boxed atau penuh sesuai nilai cookie", () => {
    expect(bacaLebarCookie("foo=1; skp_lebar=boxed; bar=2")).toBe("boxed");
    expect(bacaLebarCookie("skp_lebar=penuh", "boxed")).toBe("penuh");
  });

  it("menggunakan fallback bawaan bila cookie tidak ada atau tidak valid", () => {
    expect(bacaLebarCookie("", "penuh")).toBe("penuh");
    expect(bacaLebarCookie("", "boxed")).toBe("boxed");
    expect(bacaLebarCookie("skp_lebar=lain", "boxed")).toBe("boxed");
  });
});
