import { describe, expect, it } from "vitest";
import { blokPersona, contohBalasan, gabungPersona, PERSONA_KODE } from "@/lib/persona";
import { bacaIsian } from "@/lib/persona-skema";

const kosong = bacaIsian(null);

describe("persona", () => {
  it("tanpa isian memakai bawaan kode", () => {
    expect(gabungPersona(kosong, kosong)).toEqual(PERSONA_KODE);
  });

  it("pengguna menimpa admin per field; instruksi keduanya tetap berlaku", () => {
    const admin = bacaIsian({ nada: "santai", sapaan: "bapak_ibu", instruksi: "Sebut nama kampus: Universitas Nusantara." });
    const pengguna = bacaIsian({ nada: "lugas", instruksi: "Pakai istilah bidang ilmu saya." });
    const p = gabungPersona(admin, pengguna);
    expect(p.nada).toBe("lugas");
    expect(p.sapaan).toBe("bapak_ibu");
    const blok = blokPersona(p);
    expect(blok).toContain("Instruksi pengelola aplikasi: Sebut nama kampus: Universitas Nusantara.");
    expect(blok).toContain("Instruksi pengguna: Pakai istilah bidang ilmu saya.");
    expect(blok).toContain("TIDAK berlaku untuk isi yang akan disimpan");
  });

  it("isian rusak di database diabaikan per field", () => {
    const i = bacaIsian({ nada: "galak", namaAsisten: "Rani", instruksi: "x".repeat(900) });
    expect(i.nada).toBeNull();
    expect(i.namaAsisten).toBe("Rani");
    expect(i.instruksi).toBeNull();
  });

  it("sapaan nama tanpa nama kembali ke Anda", () => {
    expect(gabungPersona(kosong, bacaIsian({ sapaan: "nama" })).sapaan).toBe("anda");
    const p = gabungPersona(kosong, bacaIsian({ sapaan: "nama", namaSapaan: "Pak Budi", nada: "formal" }));
    expect(blokPersona(p)).toContain('panggil pengguna "Pak Budi"');
    expect(contohBalasan(p)).toBe("Baik Pak Budi, draf log rapat prodi sudah saya susun.");
  });

  it("contoh balasan mengikuti nada dan panjang", () => {
    expect(contohBalasan(PERSONA_KODE)).toBe("Baik, draf log rapat prodi sudah saya susun.");
    expect(contohBalasan({ ...PERSONA_KODE, nada: "lugas" })).toBe("Draf log rapat prodi sudah saya susun.");
    expect(contohBalasan({ ...PERSONA_KODE, panjang: "rinci" })).toContain("Mohon Anda periksa");
  });
});
