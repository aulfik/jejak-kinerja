// Fungsi murni pendukung narasi realisasi: hitungan log yang pasti dan pembersihan keluaran AI.

type LogHitung = { kuantitas: number | null; satuan: string | null };

/** Ringkasan hitungan log per satuan, dihitung server supaya model tidak salah menjumlah. */
export function ringkasHitungan(logs: LogHitung[]): string {
  const perSatuan = new Map<string, { jumlah: number; log: number }>();
  for (const l of logs) {
    const satuan = l.satuan?.trim() || "tanpa satuan";
    const isi = perSatuan.get(satuan) ?? { jumlah: 0, log: 0 };
    isi.jumlah += l.kuantitas ?? 1;
    isi.log += 1;
    perSatuan.set(satuan, isi);
  }
  const rincian = [...perSatuan]
    .map(([satuan, { jumlah, log }]) => `${jumlah} ${satuan} (${log} log)`)
    .join(", ");
  return `${logs.length} log; per satuan: ${rincian || "-"}`;
}

type ItemNarasi = {
  rhkCode?: string;
  narasi: string;
  kondisi?: "terisi" | "perlu bukti" | "dikosongkan";
  peringatan: string[];
  kekurangan: string[];
};

const POLA_JATUH_TEMPO = /belum jatuh tempo/i;
const POLA_TANPA_KEKURANGAN = /^\s*(tidak ada|belum ada|tanpa) kekurangan/i;
const POLA_PENILAIAN_TERLARANG = /\b(sangat baik|di atas ekspektasi|di bawah ekspektasi|predikat kinerja)\b/i;
const POLA_BOILERPLATE = /(sesuai rps dan kalender akademik|dihadiri mahasiswa secara tertib)/i;
const POLA_URL = /https?:\/\//i;
// Simbol pembuka yang kadang ditambahkan model di depan catatan (">>>", "⚠", "-").
const bersihkanAwal = (t: string) => t.replace(/^[\s>⚠\-–•*]+/u, "").trim();

/** Pemeriksaan pasca-AI untuk narasi realisasi (AI-S2). Mengembalikan pesan perbaikan bila melanggar aturan. */
export function periksaNarasiRealisasi(
  item: { narasi: string },
  opsi: { rhkCode: string; jumlahLog: number },
): string | null {
  const narasi = item.narasi.trim();
  if (opsi.jumlahLog > 0 && !narasi) {
    return `ada ${opsi.jumlahLog} log untuk RHK ${opsi.rhkCode} tetapi narasi kosong; susun narasi realisasi dari log.`;
  }
  const masalah: string[] = [];
  if (POLA_PENILAIAN_TERLARANG.test(narasi)) {
    masalah.push("narasi memuat istilah penilaian/predikat (penilaian milik Pejabat Penilai)");
  }
  if (POLA_BOILERPLATE.test(narasi)) {
    masalah.push("narasi memuat frasa template generator jadwal yang tidak berasal dari log");
  }
  if (POLA_URL.test(narasi)) {
    masalah.push("narasi memuat tautan URL (tautan Drive tidak ditulis di narasi)");
  }
  return masalah.length ? `${masalah.join("; ")}. Perbaiki narasi tanpa melanggar batas mutlak.` : null;
}

/**
 * Jaring pengaman bila model tetap menaruh catatan internal di narasi:
 * bagian narasi berlabel "belum jatuh tempo" dipindah ke peringatan,
 * kalimat "tidak ada kekurangan" dibuang dari daftar kekurangan, simbol pembuka catatan dihapus,
 * kode RHK dipaksa cocok dengan target, dan tanda ⚠ memaksa kondisi menjadi "perlu bukti".
 */
export function rapikanItem<T extends ItemNarasi>(item: T, rhkCode?: string): T {
  const bagian = item.narasi.split(";");
  const dipindah = bagian.filter((b) => POLA_JATUH_TEMPO.test(b)).map((b) => b.trim());
  const narasi = bagian
    .filter((b) => !POLA_JATUH_TEMPO.test(b))
    .join(";")
    .trim();
  const sudahAda = item.peringatan.some((p) => POLA_JATUH_TEMPO.test(p));
  const peringatan =
    dipindah.length && !sudahAda
      ? [...item.peringatan, ...dipindah.map((d) => `informatif: belum jatuh tempo — ${d}`)]
      : item.peringatan;
  const kondisi = item.kondisi === "terisi" && narasi.includes("⚠") ? "perlu bukti" : item.kondisi;
  return {
    ...item,
    ...(rhkCode ? { rhkCode } : {}),
    ...(kondisi !== undefined ? { kondisi } : {}),
    narasi,
    peringatan: peringatan.map(bersihkanAwal).filter(Boolean),
    kekurangan: item.kekurangan.map(bersihkanAwal).filter((k) => k && !POLA_TANPA_KEKURANGAN.test(k)),
  };
}
