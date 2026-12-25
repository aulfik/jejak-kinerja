import { auditKualitasLog } from "@/lib/audit-log";
import { rentangMingguIni } from "@/lib/kalender";
import type {
  LogKesiapanMasukan,
  NonaktifRhkMasukan,
  RhkKesiapanMasukan,
} from "@/lib/kesiapan";
import { LABEL_PERIODE, rentangPeriode, type Periode } from "@/lib/periode";

export type StatusCerminRhk =
  | "sibuk_belum_berdampak"
  | "seimbang"
  | "utama_kurang_energi"
  | "belum_aktif";

export interface ItemCerminRhk {
  rhkId: string;
  code: string;
  shortTitle: string;
  jenis: "Utama" | "Tambahan";
  nonaktif: boolean;
  jumlahLog: number;
  jumlahLogMingguIni: number;
  jumlahHariAktif: number;
  porsiEnergiPersen: number;
  narasiTersimpan: boolean;
  persenBuktiLengkap: number;
  persenMasukPortal: number;
  skorDampak: number;
  status: StatusCerminRhk;
  labelStatus: string;
  catatan: string;
  tautanAksi: string;
  labelAksi: string;
}

export interface RingkasanCerminKinerja {
  periode: Periode;
  tahun: number;
  labelPeriode: string;
  totalLogPeriode: number;
  totalLogMingguIni: number;
  kreditAiPeriode: number | null;
  jumlahPanggilanAi: number;
  jumlahSibukBelumBerdampak: number;
  jumlahSeimbang: number;
  jumlahUtamaKurangEnergi: number;
  sorotanUtama: string;
  daftarRhk: ItemCerminRhk[];
}

/**
 * Menghitung Cermin Kinerja per RHK: membandingkan energi kerja (log periode, log mingguan,
 * hari aktif, dan ringkasan kredit AI akun) terhadap dampak terukur (narasi, bukti lengkap, input portal).
 */
export function hitungCerminKinerja(o: {
  periode: Periode;
  tahun: number;
  hariIni: string;
  rhk: RhkKesiapanMasukan[];
  logs: LogKesiapanMasukan[];
  tersimpan: Record<string, string>;
  nonaktif?: NonaktifRhkMasukan[];
  folderUtama?: string | null;
  kreditAiPeriode?: number | null;
  jumlahPanggilanAi?: number;
}): RingkasanCerminKinerja {
  const { mulai, akhir } = rentangPeriode(o.periode, o.tahun);
  const batasAkhir = akhir < o.hariIni ? akhir : o.hariIni;
  const minggu = rentangMingguIni(o.hariIni);

  const logsKerja = o.logs.filter(
    (l) =>
      !l.is_holiday &&
      l.tanggal >= mulai &&
      l.tanggal <= batasAkhir &&
      Boolean(l.rhk_id) &&
      !l.menunggu_rhk,
  );

  const rhkMap = new Map(
    o.rhk.map((r) => [r.id, { id: r.id, code: r.code, link_bukti: r.linkBukti ?? null }]),
  );
  const audit = auditKualitasLog(logsKerja, rhkMap, o.folderUtama ?? null, o.hariIni);

  const logsPerRhk = new Map<string, LogKesiapanMasukan[]>();
  for (const l of logsKerja) {
    if (!l.rhk_id) continue;
    const arr = logsPerRhk.get(l.rhk_id);
    if (arr) arr.push(l);
    else logsPerRhk.set(l.rhk_id, [l]);
  }

  const nonaktifMap = new Map<string, string>();
  if (o.periode !== "Tahunan") {
    for (const n of o.nonaktif ?? []) {
      if (n.periode === o.periode && !nonaktifMap.has(n.rhk_id)) {
        nonaktifMap.set(n.rhk_id, n.alasan);
      }
    }
  }

  const totalLogPeriode = logsKerja.length;
  const totalLogMingguIni = logsKerja.filter(
    (l) => l.tanggal >= minggu.mulai && l.tanggal <= minggu.akhir,
  ).length;
  const twQuery = o.periode === "Tahunan" ? "tw=semua" : `tw=${o.periode}`;

  const daftarRhk: ItemCerminRhk[] = o.rhk.map((r) => {
    const logsRhk = logsPerRhk.get(r.id) ?? [];
    const jumlahLog = logsRhk.length;
    // Aturan kanonik: log kerja mengalahkan tanda nonaktif pada periode yang sama.
    const nonaktif = nonaktifMap.has(r.id) && jumlahLog === 0;
    const jenis = r.jenis ?? "Utama";
    const jumlahLogMingguIni = logsRhk.filter(
      (l) => l.tanggal >= minggu.mulai && l.tanggal <= minggu.akhir,
    ).length;
    const jumlahHariAktif = new Set(logsRhk.map((l) => l.tanggal)).size;
    const porsiEnergiPersen =
      totalLogPeriode === 0 ? 0 : Math.round((jumlahLog / totalLogPeriode) * 100);

    const narasiTersimpan = Boolean(o.tersimpan[r.id]?.trim());
    const jumlahLogDenganBukti = logsRhk.filter((l) => !audit.tanpaBuktiIds.has(l.id)).length;
    const jumlahLogPortal = logsRhk.filter((l) => Boolean(l.diinput_portal_at)).length;
    const persenBuktiLengkap =
      jumlahLog === 0 ? 0 : Math.round((jumlahLogDenganBukti / jumlahLog) * 100);
    const persenMasukPortal =
      jumlahLog === 0 ? 0 : Math.round((jumlahLogPortal / jumlahLog) * 100);

    const skorDampak = nonaktif
      ? 100
      : Math.min(
          100,
          (narasiTersimpan ? 45 : 0) +
            Math.round(persenBuktiLengkap * 0.4) +
            Math.round(persenMasukPortal * 0.15),
        );

    let status: StatusCerminRhk;
    let labelStatus: string;
    let catatan: string;
    let tautanAksi: string;
    let labelAksi: string;

    if (nonaktif) {
      status = "belum_aktif";
      labelStatus = "Nonaktif periode ini";
      catatan = "RHK ditandai tidak aktif pada periode ini.";
      tautanAksi = `/realisasi?periode=${o.periode}#rhk-${r.code}`;
      labelAksi = "Lihat catatan";
    } else if (jumlahLog === 0 && jenis === "Utama") {
      status = "utama_kurang_energi";
      labelStatus = "Utama belum tersentuh";
      catatan = "RHK Utama belum memiliki catatan kegiatan pada periode ini.";
      tautanAksi = "/catat";
      labelAksi = "Catat kegiatan";
    } else if (jumlahLog === 0) {
      status = "belum_aktif";
      labelStatus = "Belum ada log";
      catatan = "Belum ada aktivitas tercatat untuk RHK tambahan ini.";
      tautanAksi = "/catat";
      labelAksi = "Catat kegiatan";
    } else if (!narasiTersimpan || persenBuktiLengkap < 80) {
      status = "sibuk_belum_berdampak";
      labelStatus = "Banyak energi, belum utuh";
      const alasan: string[] = [];
      if (persenBuktiLengkap < 80) {
        alasan.push(`baru ${persenBuktiLengkap}% log punya bukti`);
      }
      if (!narasiTersimpan) {
        alasan.push("narasi realisasi belum disimpan");
      }
      catatan = `${jumlahLog} log tercatat (${porsiEnergiPersen}% energi), namun ${alasan.join(" dan ")}.`;
      tautanAksi =
        persenBuktiLengkap < 80
          ? `/log?${twQuery}&rhk=${r.id}&jenis=TanpaBukti`
          : `/realisasi?periode=${o.periode}#rhk-${r.code}`;
      labelAksi = persenBuktiLengkap < 80 ? "Lengkapi bukti" : "Susun narasi";
    } else {
      status = "seimbang";
      labelStatus = "Energi selaras dampak";
      catatan = `${jumlahLog} log disertai narasi tersimpan dan ${persenBuktiLengkap}% bukti lengkap.`;
      tautanAksi = `/realisasi?periode=${o.periode}#rhk-${r.code}`;
      labelAksi = "Lihat realisasi";
    }

    return {
      rhkId: r.id,
      code: r.code,
      shortTitle: r.shortTitle,
      jenis,
      nonaktif,
      jumlahLog,
      jumlahLogMingguIni,
      jumlahHariAktif,
      porsiEnergiPersen,
      narasiTersimpan,
      persenBuktiLengkap,
      persenMasukPortal,
      skorDampak,
      status,
      labelStatus,
      catatan,
      tautanAksi,
      labelAksi,
    };
  });

  daftarRhk.sort(
    (a, b) =>
      b.jumlahLog - a.jumlahLog ||
      (a.jenis === b.jenis ? a.code.localeCompare(b.code) : a.jenis === "Utama" ? -1 : 1),
  );

  const jumlahSibukBelumBerdampak = daftarRhk.filter(
    (x) => x.status === "sibuk_belum_berdampak",
  ).length;
  const jumlahSeimbang = daftarRhk.filter((x) => x.status === "seimbang").length;
  const jumlahUtamaKurangEnergi = daftarRhk.filter(
    (x) => x.status === "utama_kurang_energi",
  ).length;

  let sorotanUtama: string;
  if (totalLogPeriode === 0) {
    sorotanUtama = "Belum ada log terhubung pada periode ini untuk membandingkan energi vs dampak.";
  } else {
    const teratas = daftarRhk[0];
    const bagian: string[] = [
      `${teratas.code} (${teratas.shortTitle}) menyerap ${teratas.porsiEnergiPersen}% energi kerja (${teratas.jumlahLog} log).`,
    ];
    if (jumlahSibukBelumBerdampak > 0) {
      bagian.push(
        `${jumlahSibukBelumBerdampak} RHK padat aktivitas tetapi bukti/narasinya belum utuh.`,
      );
    } else if (jumlahUtamaKurangEnergi > 0) {
      bagian.push(`${jumlahUtamaKurangEnergi} RHK Utama belum tersentuh log pada periode ini.`);
    } else {
      bagian.push("Porsi energi kerja selaras dengan kelengkapan narasi dan bukti.");
    }
    sorotanUtama = bagian.join(" ");
  }

  return {
    periode: o.periode,
    tahun: o.tahun,
    labelPeriode: LABEL_PERIODE[o.periode],
    totalLogPeriode,
    totalLogMingguIni,
    kreditAiPeriode: o.kreditAiPeriode ?? null,
    jumlahPanggilanAi: o.jumlahPanggilanAi ?? 0,
    jumlahSibukBelumBerdampak,
    jumlahSeimbang,
    jumlahUtamaKurangEnergi,
    sorotanUtama,
    daftarRhk,
  };
}
