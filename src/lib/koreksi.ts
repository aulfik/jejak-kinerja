// Belajar dari koreksi pengguna (tanpa AI): bandingkan draf AI dengan log yang akhirnya disimpan.
// Pola yang berulang (≥ 2 kali) menjadi usulan ingatan jenis "pelajaran" yang disetujui pengguna.

export type PasanganKoreksi = {
  draf: { rhkCode: string | null; satuan: string | null; dokumenPendukung: string[]; namaAktivitas: string };
  log: { rhkCode: string | null; satuan: string | null; dokumenPendukung: string[]; namaAktivitas: string };
};

export type UsulanKoreksi = { isi: string; jumlah: number; kunci: string };

export const MIN_ULANG = 2;

const sama = (a: string | null, b: string | null) => (a ?? "").trim().toLowerCase() === (b ?? "").trim().toLowerCase();

export function susunUsulanKoreksi(pasangan: PasanganKoreksi[], sudahAda: string[]): UsulanKoreksi[] {
  const pola = new Map<string, { jumlah: number; contoh: string[]; buat: (contoh: string[]) => string }>();
  const tambah = (kunci: string, contoh: string, buat: (contoh: string[]) => string) => {
    const p = pola.get(kunci) ?? { jumlah: 0, contoh: [], buat };
    p.jumlah++;
    if (!p.contoh.includes(contoh)) p.contoh.push(contoh);
    pola.set(kunci, p);
  };

  for (const { draf, log } of pasangan) {
    if (!log.rhkCode) continue;
    if (draf.rhkCode && draf.rhkCode !== log.rhkCode) {
      const dari = draf.rhkCode;
      const ke = log.rhkCode;
      tambah(`rhk|${dari}|${ke}`, log.namaAktivitas, (c) => {
        const contoh = c.slice(0, 2).map((x) => `"${x.slice(0, 60)}"`).join(" dan ");
        return `Kegiatan seperti ${contoh} dicatat di ${ke}, bukan ${dari}.`;
      });
    }
    if (log.satuan && !sama(draf.satuan, log.satuan)) {
      const satuan = log.satuan.trim();
      tambah(`satuan|${log.rhkCode}|${satuan.toLowerCase()}`, log.namaAktivitas, () => `Satuan log untuk ${log.rhkCode} biasanya "${satuan}".`);
    }
    const lama = new Set(draf.dokumenPendukung.map((b) => b.trim().toLowerCase()));
    for (const b of log.dokumenPendukung) {
      const bukti = b.trim();
      if (!bukti || lama.has(bukti.toLowerCase())) continue;
      tambah(`bukti|${log.rhkCode}|${bukti.toLowerCase()}`, log.namaAktivitas, () => `Bukti untuk ${log.rhkCode} biasanya "${bukti}".`);
    }
  }

  const ada = new Set(sudahAda.map((s) => s.trim().toLowerCase()));
  return [...pola.entries()]
    .filter(([, p]) => p.jumlah >= MIN_ULANG)
    .map(([kunci, p]) => ({ kunci, jumlah: p.jumlah, isi: p.buat(p.contoh) }))
    .filter((u) => !ada.has(u.isi.toLowerCase()) && !ada.has(`#${u.kunci}`.toLowerCase()))
    .sort((a, b) => b.jumlah - a.jumlah)
    .slice(0, 5);
}
