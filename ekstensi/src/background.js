// Service worker ekstensi Jejak Kinerja. Satu-satunya bagian yang berbicara dengan server:
// login OTP ke Supabase Auth dan API /api/ekstensi/* di Jejak Kinerja (izin host di manifest,
// jadi tidak terhalang CORS). Tidak ada kata sandi portal; tidak ada perintah ke portal.
importScripts("config.js");
const K = globalThis.JK_KONFIG;
const MASA_CACHE_MS = 5 * 60 * 1000;
const AKSI_POPUP = new Set(["kirimKode", "verifikasi", "masukGoogle", "keluar", "catatCepat", "setujuiDraf"]);

function base64Url(bytes) {
  let biner = "";
  for (let i = 0; i < bytes.length; i++) biner += String.fromCharCode(bytes[i]);
  return btoa(biner).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function buatPkce() {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  const verifier = base64Url(bytes);
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  const challenge = base64Url(new Uint8Array(digest));
  return { verifier, challenge };
}

let sedangSegar = null;

async function baca(kunci) {
  return (await chrome.storage.local.get(kunci))[kunci];
}

async function beriTahuTabSesi() {
  try {
    const tabs = await chrome.tabs.query({
      url: ["https://osdm.kemdiktisaintek.go.id/skp/*", "https://kinerja.bkn.go.id/*"],
    });
    for (const tab of tabs) {
      if (tab.id) chrome.tabs.sendMessage(tab.id, { tipe: "sesi-berubah" }).catch(() => null);
    }
  } catch {
    // Abaikan bila tidak ada tab portal aktif.
  }
}

async function auth(jalur, body, token) {
  const res = await fetch(`${K.supabaseUrl}/auth/v1/${jalur}`, {
    method: "POST",
    headers: {
      apikey: K.supabaseKey,
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body || {}),
  });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, data };
}

function simpanSesi(d) {
  return chrome.storage.local.set({
    sesi: {
      akses: d.access_token,
      segar: d.refresh_token,
      kedaluwarsa: Date.now() + (d.expires_in || 3600) * 1000,
      email: d.user?.email ?? null,
      userId: d.user?.id ?? null,
    },
  });
}

/** Access token yang masih berlaku; disegarkan dengan single-flight lock bila hampir habis. Null bila tidak masuk. */
async function tokenSah() {
  const sesi = await baca("sesi");
  if (!sesi) return null;
  if (sesi.kedaluwarsa - 60000 > Date.now()) return sesi.akses;
  if (!sedangSegar) {
    sedangSegar = (async () => {
      const r = await auth("token?grant_type=refresh_token", { refresh_token: sesi.segar }).catch(() => null);
      if (!r || !r.ok) {
        await chrome.storage.local.clear();
        beriTahuTabSesi();
        return null;
      }
      await simpanSesi(r.data);
      return r.data.access_token;
    })().finally(() => {
      sedangSegar = null;
    });
  }
  return sedangSegar;
}

async function api(jalur, opsi = {}) {
  const token = await tokenSah();
  if (!token) return { ok: false, status: 401, data: { kode: "masuk", galat: "Silakan masuk dulu di ekstensi." } };
  try {
    const res = await fetch(`${K.appUrl}${jalur}`, {
      ...opsi,
      headers: { Accept: "application/json", "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    });
    const data = await res.json().catch(() => ({}));
    if (res.status === 401) {
      await chrome.storage.local.clear();
      beriTahuTabSesi();
    }
    return { ok: res.ok, status: res.status, data };
  } catch {
    return { ok: false, status: 0, data: { galat: "Tidak bisa terhubung ke Jejak Kinerja." } };
  }
}

const aksi = {
  async status() {
    const sesi = await baca("sesi");
    return { masuk: !!sesi, email: sesi?.email ?? null, userId: sesi?.userId ?? null, appUrl: K.appUrl };
  },

  async kirimKode({ email }) {
    const r = await auth("otp", { email: String(email || "").trim(), create_user: false }).catch(() => null);
    if (!r) return { ok: false, galat: "Tidak bisa terhubung. Periksa internet Anda." };
    if (r.ok) return { ok: true };
    if (r.status === 422 || /signup/i.test(r.data?.msg || r.data?.error_description || "")) {
      return { ok: false, galat: "Email ini belum terdaftar. Daftar dulu di situs Jejak Kinerja." };
    }
    if (r.status === 429) return { ok: false, galat: "Terlalu sering. Tunggu sebentar lalu coba lagi." };
    return { ok: false, galat: "Gagal mengirim kode." };
  },

  async verifikasi({ email, kode }) {
    const r = await auth("verify", { type: "email", email: String(email || "").trim(), token: String(kode || "").trim() }).catch(() => null);
    if (!r || !r.ok || !r.data?.access_token) return { ok: false, galat: "Kode salah atau kedaluwarsa." };
    await chrome.storage.local.clear();
    await simpanSesi(r.data);
    beriTahuTabSesi();
    return { ok: true, email: r.data.user?.email ?? null };
  },

  async masukGoogle() {
    if (!chrome.identity?.launchWebAuthFlow) {
      return { ok: false, galat: "Masuk dengan Google tidak didukung di lingkungan browser ini." };
    }
    const { verifier, challenge } = await buatPkce();
    const redirectUri = chrome.identity.getRedirectURL("callback");
    const authUrl = `${K.supabaseUrl}/auth/v1/authorize?provider=google&redirect_to=${encodeURIComponent(redirectUri)}&code_challenge=${encodeURIComponent(challenge)}&code_challenge_method=s256`;

    let callbackUrl;
    try {
      callbackUrl = await chrome.identity.launchWebAuthFlow({ url: authUrl, interactive: true });
    } catch {
      return { ok: false, galat: "Masuk dengan Google dibatalkan atau gagal." };
    }
    if (!callbackUrl) return { ok: false, galat: "Masuk dengan Google dibatalkan." };

    let parsed;
    try {
      parsed = new URL(callbackUrl);
    } catch {
      return { ok: false, galat: "Respons Google tidak valid." };
    }
    const errDesc = parsed.searchParams.get("error_description") || parsed.searchParams.get("error");
    if (errDesc) return { ok: false, galat: errDesc };

    const code = parsed.searchParams.get("code");
    if (!code) return { ok: false, galat: "Kode otorisasi Google tidak ditemukan." };

    const r = await auth("token?grant_type=pkce", { auth_code: code, code_verifier: verifier }).catch(() => null);
    if (!r || !r.ok || !r.data?.access_token) {
      return { ok: false, galat: r?.data?.error_description || r?.data?.msg || "Gagal menukar sesi Google." };
    }
    await chrome.storage.local.clear();
    await simpanSesi(r.data);
    beriTahuTabSesi();
    return { ok: true, email: r.data.user?.email ?? null };
  },

  async data({ portal, rencanaId, periode, tw, tahun, izinTanpaRencana, paksa }) {
    const periodeReq = periode || tw || "";
    const kunci = `${portal || ""}:${rencanaId || ""}:${tahun || ""}:${periodeReq}:${izinTanpaRencana ? "1" : "0"}`;
    const cache = await baca("cache");
    if (!paksa && cache && cache.kunci === kunci && Date.now() - cache.waktu < MASA_CACHE_MS) {
      return { ok: true, status: 200, data: cache.data };
    }
    const params = new URLSearchParams();
    if (portal) params.set("portal", portal);
    if (rencanaId) params.set("rencanaId", rencanaId);
    if (periode) params.set("periode", periode);
    else if (tw) params.set("tw", tw);
    if (tahun) params.set("tahun", String(tahun));
    if (izinTanpaRencana) params.set("izinTanpaRencana", "1");
    const qs = params.toString();
    const r = await api(`/api/ekstensi/data${qs ? `?${qs}` : ""}`);
    // Keluar bisa terjadi saat permintaan masih berjalan; jangan menulis cache setelah sesi dihapus.
    // Jangan cache respons fallback bila server lama mengembalikan periode berbeda.
    if (r.ok && (await baca("sesi")) && (!periodeReq || r.data?.tw === periodeReq)) {
      await chrome.storage.local.set({
        cache: { kunci, tw: r.data.tw, tahun: r.data.tahun, waktu: Date.now(), data: r.data },
      });
    } else if (r.status === 402 || r.status === 401) await chrome.storage.local.remove("cache");
    return r;
  },

  async tandai({ jenis, id, sudah, logId }) {
    const jenisTarget = jenis || "log";
    const idTarget = id || logId;
    const r = await api("/api/ekstensi/tandai", {
      method: "POST",
      body: JSON.stringify({ jenis: jenisTarget, id: idTarget, sudah }),
    });
    if (r.ok && (await baca("sesi"))) {
      const cache = await baca("cache");
      if (cache?.data) {
        const petaDaftar = {
          log: cache.data.logs,
          realisasi: cache.data.realisasi,
          rencana_aksi: cache.data.rencanaAksi,
          bukti_dukung: cache.data.buktiDukung,
        };
        const daftar = petaDaftar[jenisTarget];
        const entri = Array.isArray(daftar) ? daftar.find((x) => x.id === idTarget) : null;
        if (entri) {
          entri.diinputPortalAt = r.data.diinputPortalAt;
          await chrome.storage.local.set({ cache });
        }
      }
    }
    return r;
  },

  async imporLog({ sumber, perbaruiId, kolom, baris }) {
    const payload = { sumber, perbaruiId, baris };
    if (Array.isArray(kolom) && kolom.length) payload.kolom = kolom;
    const r = await api("/api/ekstensi/impor/log", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    if (r.ok && (await baca("sesi"))) {
      await chrome.storage.local.remove("cache");
    }
    return r;
  },

  async imporRhk({
    tahun,
    portal,
    rencanaId,
    eksternalSkpId,
    periodeMulai,
    periodeAkhir,
    periodeEvaluasi,
    mode,
    periode,
    pendekatan,
    pegawai,
    pejabatPenilai,
    perilaku,
    lampiran,
    perbaruiMetadata,
    isKinerjaHarian,
    rhk,
  }) {
    const payload = { tahun, rhk };
    if (portal) payload.portal = portal;
    if (rencanaId) payload.rencanaId = rencanaId;
    if (eksternalSkpId) payload.eksternalSkpId = eksternalSkpId;
    if (periodeMulai) payload.periodeMulai = periodeMulai;
    if (periodeAkhir) payload.periodeAkhir = periodeAkhir;
    if (periodeEvaluasi) payload.periodeEvaluasi = periodeEvaluasi;
    if (mode) payload.mode = mode;
    if (periode) payload.periode = periode;
    if (pendekatan) payload.pendekatan = pendekatan;
    if (pegawai) payload.pegawai = pegawai;
    if (pejabatPenilai) payload.pejabatPenilai = pejabatPenilai;
    if (Array.isArray(perilaku)) payload.perilaku = perilaku;
    if (lampiran) payload.lampiran = lampiran;
    if (Array.isArray(perbaruiMetadata)) payload.perbaruiMetadata = perbaruiMetadata;
    if (isKinerjaHarian !== undefined) payload.isKinerjaHarian = isKinerjaHarian;
    const r = await api("/api/ekstensi/impor/rhk", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    if (r.ok && (await baca("sesi"))) {
      await chrome.storage.local.remove("cache");
    }
    return r;
  },

  async imporRealisasi({ tahun, periode, items }) {
    const r = await api("/api/ekstensi/impor/realisasi", {
      method: "POST",
      body: JSON.stringify({ tahun, periode, items }),
    });
    if (r.ok && (await baca("sesi"))) {
      await chrome.storage.local.remove("cache");
    }
    return r;
  },

  async imporRencanaAksi({ tahun, periode, items }) {
    const r = await api("/api/ekstensi/impor/rencana-aksi", {
      method: "POST",
      body: JSON.stringify({ tahun, periode, items }),
    });
    if (r.ok && (await baca("sesi"))) {
      await chrome.storage.local.remove("cache");
    }
    return r;
  },

  async imporBuktiDukung({ tahun, periode, items }) {
    const r = await api("/api/ekstensi/impor/bukti-dukung", {
      method: "POST",
      body: JSON.stringify({ tahun, periode, items }),
    });
    if (r.ok && (await baca("sesi"))) {
      await chrome.storage.local.remove("cache");
    }
    return r;
  },

  async catatCepat({ pesan }) {
    return api("/api/ekstensi/catat", {
      method: "POST",
      body: JSON.stringify({ pesan }),
    });
  },

  async setujuiDraf({ pesanId, indeks }) {
    const r = await api("/api/ekstensi/catat/setujui", {
      method: "POST",
      body: JSON.stringify({ pesanId, indeks }),
    });
    if (r.ok && (await baca("sesi"))) {
      await chrome.storage.local.remove("cache");
    }
    return r;
  },

  async keluar() {
    const sesi = await baca("sesi");
    if (sesi?.akses) await auth("logout", {}, sesi.akses).catch(() => null);
    // Keluar menghapus semua data ekstensi: sesi, cache log, dan pilihan RHK yang diingat.
    await chrome.storage.local.clear();
    beriTahuTabSesi();
    return { ok: true };
  },

  async bukaApp({ jalur }) {
    let tujuan = K.appUrl;
    const teks = String(jalur || "/");
    if (teks.startsWith("/") && !teks.startsWith("//") && !/[\x00-\x1f\\]/.test(teks)) {
      try {
        const u = new URL(teks, K.appUrl);
        if (u.origin === new URL(K.appUrl).origin) tujuan = u.href;
      } catch {}
    }
    await chrome.tabs.create({ url: tujuan });
    return { ok: true };
  },
};

chrome.runtime.onMessage.addListener((pesan, pengirim, balas) => {
  const nama = pesan?.aksi;
  if (!nama || !Object.hasOwn(aksi, nama)) return false;
  if (AKSI_POPUP.has(nama)) {
    const urlPopup = chrome.runtime.getURL("popup.html");
    if (pengirim?.id !== chrome.runtime.id || !pengirim?.url?.startsWith(urlPopup)) {
      balas({ ok: false, galat: "Akses ditolak." });
      return false;
    }
  }
  aksi[nama](pesan).then(balas, (e) => balas({ ok: false, galat: String(e?.message || e) }));
  return true;
});
