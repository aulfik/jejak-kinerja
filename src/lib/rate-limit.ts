export interface KonfigRateLimit {
  nama: string;
  maksPerJendela: number;
  jendelaMs: number;
  maksKonkurensi: number;
}

export const BATAS_MCP_UMUM: KonfigRateLimit = {
  nama: "mcp_umum",
  maksPerJendela: 60,
  jendelaMs: 60_000,
  maksKonkurensi: 5,
};

export const BATAS_AI_PENGGUNA: KonfigRateLimit = {
  nama: "ai_pengguna",
  maksPerJendela: 20,
  jendelaMs: 60_000,
  maksKonkurensi: 6,
};

export const BATAS_UJI_KUNCI: KonfigRateLimit = {
  nama: "uji_kunci",
  maksPerJendela: 10,
  jendelaMs: 60_000,
  maksKonkurensi: 2,
};

export const BATAS_OAUTH_MCP: KonfigRateLimit = {
  nama: "oauth_mcp",
  maksPerJendela: 20,
  jendelaMs: 60_000,
  maksKonkurensi: 5,
};

export const BATAS_WEBHOOK_UJI: KonfigRateLimit = {
  nama: "webhook_uji",
  maksPerJendela: 10,
  jendelaMs: 60_000,
  maksKonkurensi: 2,
};

export const BATAS_CHECKOUT: KonfigRateLimit = {
  nama: "checkout",
  maksPerJendela: 5,
  jendelaMs: 60_000,
  maksKonkurensi: 2,
};

export const BATAS_ARSIP: KonfigRateLimit = {
  nama: "arsip",
  maksPerJendela: 6,
  jendelaMs: 60_000,
  maksKonkurensi: 2,
};

export const BATAS_DRIVE_UNGGAH: KonfigRateLimit = {
  nama: "drive_unggah",
  maksPerJendela: 10,
  jendelaMs: 60_000,
  maksKonkurensi: 3,
};

export const BATAS_HAPUS_AKUN: KonfigRateLimit = {
  nama: "hapus_akun",
  maksPerJendela: 3,
  jendelaMs: 60_000,
  maksKonkurensi: 1,
};

export const BATAS_EKSTENSI_IMPOR: KonfigRateLimit = {
  nama: "ekstensi_impor",
  maksPerJendela: 20,
  jendelaMs: 60_000,
  maksKonkurensi: 3,
};

export const BATAS_EKSTENSI_RINGAN: KonfigRateLimit = {
  nama: "ekstensi_ringan",
  maksPerJendela: 60,
  jendelaMs: 60_000,
  maksKonkurensi: 6,
};

export const BATAS_OTP_KIRIM_EMAIL: KonfigRateLimit = {
  nama: "otp_kirim_email",
  maksPerJendela: 5,
  jendelaMs: 10 * 60_000,
  maksKonkurensi: 2,
};

export const BATAS_OTP_KIRIM_IP: KonfigRateLimit = {
  nama: "otp_kirim_ip",
  maksPerJendela: 150,
  jendelaMs: 10 * 60_000,
  maksKonkurensi: 15,
};

export const BATAS_OTP_VERIFIKASI_EMAIL: KonfigRateLimit = {
  nama: "otp_verif_email",
  maksPerJendela: 10,
  jendelaMs: 10 * 60_000,
  maksKonkurensi: 2,
};

export const BATAS_OTP_VERIFIKASI_IP: KonfigRateLimit = {
  nama: "otp_verif_ip",
  maksPerJendela: 200,
  jendelaMs: 10 * 60_000,
  maksKonkurensi: 15,
};

export type HasilRateLimit =
  | {
      ok: true;
      sisa: number;
      resetAt: number;
      lepas: () => void;
    }
  | {
      ok: false;
      alasan: "rate_limit" | "konkurensi";
      retryAfterDetik: number;
      pesan: string;
    };

interface StatusKunci {
  capWaktu: number[];
  aktif: number;
  terakhirAkses: number;
}

// Store in-memory cocok untuk deployment satu proses (VPS).
// Untuk deployment multi-instance/serverless, pertimbangkan store terpusat (mis. Redis/PostgreSQL).
const penyimpanan = new Map<string, StatusKunci>();
const MAKS_ENTRI_RATE_LIMIT = 5000;
let panggilanKe = 0;

function bersihkanKedaluwarsa(sekarang: number) {
  panggilanKe += 1;
  if (panggilanKe % 100 !== 0 && penyimpanan.size < MAKS_ENTRI_RATE_LIMIT) return;
  const batasIdle = 10 * 60_000;
  for (const [kunci, s] of penyimpanan.entries()) {
    if (s.aktif <= 0 && sekarang - s.terakhirAkses > batasIdle) {
      penyimpanan.delete(kunci);
    }
  }
  if (penyimpanan.size >= MAKS_ENTRI_RATE_LIMIT) {
    const kandidat = Array.from(penyimpanan.entries())
      .filter(([, s]) => s.aktif <= 0)
      .sort((a, b) => a[1].terakhirAkses - b[1].terakhirAkses);
    const perluHapus = penyimpanan.size - Math.floor(MAKS_ENTRI_RATE_LIMIT * 0.8);
    for (let i = 0; i < perluHapus && i < kandidat.length; i++) {
      penyimpanan.delete(kandidat[i][0]);
    }
  }
}

export function ambilSlotRateLimit(
  konfig: KonfigRateLimit,
  kunci: string,
  sekarang = Date.now(),
): HasilRateLimit {
  bersihkanKedaluwarsa(sekarang);
  const id = `${konfig.nama}:${kunci}`;
  let status = penyimpanan.get(id);
  if (!status) {
    status = { capWaktu: [], aktif: 0, terakhirAkses: sekarang };
    penyimpanan.set(id, status);
  }

  status.terakhirAkses = sekarang;
  const batasAwal = sekarang - konfig.jendelaMs;
  status.capWaktu = status.capWaktu.filter((ts) => ts > batasAwal);

  if (status.aktif >= konfig.maksKonkurensi) {
    return {
      ok: false,
      alasan: "konkurensi",
      retryAfterDetik: 2,
      pesan: `Terlalu banyak permintaan bersamaan (maksimal ${konfig.maksKonkurensi} paralel). Tunggu proses sebelumnya selesai.`,
    };
  }

  if (status.capWaktu.length >= konfig.maksPerJendela) {
    const palingLama = status.capWaktu[0] ?? sekarang;
    const sisaMs = Math.max(1_000, palingLama + konfig.jendelaMs - sekarang);
    const retryAfterDetik = Math.ceil(sisaMs / 1_000);
    return {
      ok: false,
      alasan: "rate_limit",
      retryAfterDetik,
      pesan: `Batas laju tercapai (${konfig.maksPerJendela} permintaan per ${Math.round(konfig.jendelaMs / 1000)} detik). Coba lagi dalam ${retryAfterDetik} detik.`,
    };
  }

  status.capWaktu.push(sekarang);
  status.aktif += 1;
  let sudahDilepas = false;

  const resetAt = (status.capWaktu[0] ?? sekarang) + konfig.jendelaMs;
  const sisa = Math.max(0, konfig.maksPerJendela - status.capWaktu.length);

  return {
    ok: true,
    sisa,
    resetAt,
    lepas: () => {
      if (sudahDilepas) return;
      sudahDilepas = true;
      const entri = penyimpanan.get(id);
      if (entri && entri.aktif > 0) {
        entri.aktif -= 1;
      }
    },
  };
}

export function resetRateLimitUntukUji() {
  penyimpanan.clear();
  panggilanKe = 0;
}
