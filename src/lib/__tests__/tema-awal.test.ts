import { describe, expect, it } from "vitest";
import { SKRIP_TEMA_AWAL } from "@/lib/tema-awal";

describe("SKRIP_TEMA_AWAL", () => {
  it("berupa string statis yang memeriksa cookie skp_tema tanpa interpolasi template", () => {
    expect(typeof SKRIP_TEMA_AWAL).toBe("string");
    expect(SKRIP_TEMA_AWAL).toContain("skp_tema");
    expect(SKRIP_TEMA_AWAL).not.toContain("${");
  });
});
