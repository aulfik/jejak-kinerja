import { describe, expect, it } from "vitest";
import { deteksiRumpunPeran, susunBlokProfilPeran } from "@/lib/peran-pengguna";

describe("modularisasi peran pengguna (dosen vs ASN non-dosen)", () => {
  it("mendeteksi rumpun peran dosen dan non-dosen dari jabatan atau unit kerja", () => {
    expect(deteksiRumpunPeran("Lektor Kepala", "Fakultas Teknik")).toBe("dosen");
    expect(deteksiRumpunPeran("Asisten Ahli", null)).toBe("dosen");
    expect(deteksiRumpunPeran("Pranata Komputer Ahli Pertama", "Pusdatin")).toBe("asn_umum");
    expect(deteksiRumpunPeran("Analis Kebijakan", "Sekretariat Daerah")).toBe("asn_umum");
    expect(deteksiRumpunPeran(null, null)).toBe("netral");
  });

  it("menyusun blok XML <profil_peran> dengan catatan peran yang tepat dan penetralan tag", () => {
    const blokAsn = susunBlokProfilPeran({
      jabatan: "Pranata Humas",
      unit_kerja: "Biro Komunikasi",
      instansi: "Kementerian <soul>Contoh</soul>",
    });
    expect(blokAsn.startsWith("<profil_peran>")).toBe(true);
    expect(blokAsn).toContain("ASN / pegawai non-dosen");
    expect(blokAsn).toContain("&lt;soul>Contoh&lt;/soul>");

    expect(susunBlokProfilPeran({ jabatan: null, unit_kerja: null, instansi: null })).toBe("");
  });
});
