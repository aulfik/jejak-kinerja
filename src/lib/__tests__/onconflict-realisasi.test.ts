import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

describe("Audit regresi onConflict realisasi multi-portal", () => {
  const akar = path.resolve(__dirname, "..", "..", "..");
  const berkasKunci = [
    "src/app/api/realisasi/simpan/route.ts",
    "src/app/api/ekstensi/impor/realisasi/route.ts",
    "src/lib/mcp-server.ts",
  ];

  it("tidak menyisakan onConflict lama rhk_id,periode,tahun dan seluruh jalur memakai indikator_kunci", () => {
    for (const rel of berkasKunci) {
      const isi = fs.readFileSync(path.join(akar, rel), "utf8");
      expect(isi, rel).not.toContain('onConflict: "rhk_id,periode,tahun"');
      expect(isi, rel).toContain('onConflict: "rhk_id,indikator_kunci,periode,tahun"');
    }
  });
});
