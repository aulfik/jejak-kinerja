import { describe, expect, it } from "vitest";
import { amankanSelCsv } from "@/lib/csv-log";

describe("amankanSelCsv", () => {
  it("menetralkan karakter formula termasuk yang diawali spasi", () => {
    expect(amankanSelCsv("=CMD('calc')")).toBe(`"'=CMD('calc')"`);
    expect(amankanSelCsv("  =1+1")).toBe(`"'  =1+1"`);
    expect(amankanSelCsv("\t+10")).toBe(`"'\t+10"`);
    expect(amankanSelCsv("Rapat Prodi \"TW1\"")).toBe(`"Rapat Prodi ""TW1"""`);
  });
});
