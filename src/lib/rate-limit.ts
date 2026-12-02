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
  maksKonkurensi: 3,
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

const penyimpanan = new Map<string, StatusKunci>();
let panggilanKe = 0;

function bersihkanKedaluwarsa(sekarang: number) {
  panggilanKe += 1;
  if (panggilanKe % 200 !== 0) return;
  const batasIdle = 10 * 60_000;
  for (const [kunci, s] of penyimpanan.entries()) {
    if (s.aktif <= 0 && sekarang - s.terakhirAkses > batasIdle) {
      penyimpanan.delete(kunci);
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
