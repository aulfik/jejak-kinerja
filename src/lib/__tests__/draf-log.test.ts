import { describe, expect, it } from "vitest";
import { bersihkanPilihan, buangEntriRusak, periksaDrafLog, rapikanDrafLog } from "@/lib/draf-log";
import type { DrafLog } from "@/lib/ai/log";

// Bentuk balasan meniru keluaran DeepSeek saat uji manual (isi dikarang).
const kosong: DrafLog = { balasan: "", entri: [], duplikat: [], pertanyaan: [], diLuarRhk: [], jejak: [], usulanIngatan: [] };

const balasanBerantakan = `Baik, saya susun draf log harian dari cerita Anda. Ada beberapa hal yang perlu saya pastikan dulu.

Draf entri:

| # | Tanggal | RHK | Aktivitas |
|---|---|---|---|
| 1 | 2026-08-17 (Senin) | - | Mengikuti upacara |

Pertanyaan:
1. Dicatat sebagai penugasan baru atau Anda tunjuk RHK-nya? (penugasan baru / sebut RHK)
2. Peran Anda dalam upacara tersebut? (peserta / petugas / panitia)
3. Kegiatan sebelumnya sudah dicatat?

Jejak:
| Frasa cerita | Entri |
|---|---|
| "upacara" | diLuarRhk |

Draf ini belum disimpan.`;

describe("rapikanDrafLog", () => {
  it("memangkas draf, tabel, dan jejak dari balasan lalu memindahkan pertanyaannya", () => {
    const r = rapikanDrafLog({ ...kosong, balasan: balasanBerantakan });
    expect(r.balasan).toBe(
      "Baik, saya susun draf log harian dari cerita Anda. Ada beberapa hal yang perlu saya pastikan dulu.",
    );
    expect(r.pertanyaan).toEqual([
      { teks: "Dicatat sebagai penugasan baru atau Anda tunjuk RHK-nya?", pilihan: ["penugasan baru", "sebut RHK"] },
      { teks: "Peran Anda dalam upacara tersebut?", pilihan: ["peserta", "petugas", "panitia"] },
      { teks: "Kegiatan sebelumnya sudah dicatat?", pilihan: [] },
    ]);
  });

  it("tidak menjanjikan pertanyaan bila daftarnya kosong, dan memperbaiki spasi setelah titik", () => {
    const r = rapikanDrafLog({
      ...kosong,
      balasan: "Baik, saya susun draf log harian dari cerita Anda.Ada beberapa hal yang perlu saya pastikan dulu.",
    });
    expect(r.balasan).toBe("Baik, saya susun draf log harian dari cerita Anda.");
  });

  it("membuang huruf (a)/(b) dari pilihan dan membiarkan balasan yang sudah rapi", () => {
    const r = rapikanDrafLog({
      ...kosong,
      balasan: "Ada yang perlu saya pastikan dulu.",
      pertanyaan: [{ teks: "Siapa pemberi tugasnya?", pilihan: ["(a) Ketua Program Studi", "(b) Dekan"] }],
    });
    expect(r.balasan).toBe("Ada yang perlu saya pastikan dulu.");
    expect(r.pertanyaan[0].pilihan).toEqual(["Ketua Program Studi", "Dekan"]);
    expect(bersihkanPilihan("b) Dekan")).toBe("Dekan");
  });

  it("memberi balasan pengganti bila semuanya terpangkas", () => {
    expect(rapikanDrafLog({ ...kosong, balasan: "| a | b |" }).balasan).toBe(
      "Belum ada draf yang bisa saya susun dari cerita ini.",
    );
  });
});

describe("periksaDrafLog", () => {
  const entri = {
    tanggal: "2026-01-09", hari: "Jumat", rhkCode: "U-1", pilihanRhkLain: [], alasanRhk: "",
    namaAktivitas: "Menguji sidang", deskripsi: "Terlaksana pengujian sidang.", kuantitas: 1, satuan: "Mahasiswa",
    dokumenPendukung: [], isHoliday: false, peringatan: [],
  };
  it("menolak draf kosong yang mengaku sudah disusun, dan entri tanpa isi", () => {
    expect(periksaDrafLog({ ...kosong, balasan: "Sip, draf sudah saya susun." })).toMatch(/kosong/);
    expect(periksaDrafLog({ ...kosong, balasan: "Halo, silakan ceritakan kegiatan Anda." })).toBeNull();
    const rusak = { ...kosong, balasan: "x", entri: [entri, { ...entri, namaAktivitas: ".", deskripsi: "" }] };
    expect(periksaDrafLog(rusak)).toBe("entri ke-2 tanpa nama aktivitas atau deskripsi.");
    expect(buangEntriRusak(rusak).entri).toEqual([entri]);
  });
});
