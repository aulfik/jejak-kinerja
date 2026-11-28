// Service worker ekstensi Jejak Kinerja. Satu-satunya bagian yang berbicara dengan server:
// login OTP ke Supabase Auth dan API /api/ekstensi/* di Jejak Kinerja (izin host di manifest,
// jadi tidak terhalang CORS). Tidak ada kata sandi portal; tidak ada perintah ke portal.
importScripts("config.js");
const K = globalThis.JK_KONFIG;
const MASA_CACHE_MS = 5 * 60 * 1000;
const AKSI_POPUP = new Set(["kirimKode", "verifikasi", "keluar"]);

let sedangSegar = null;

async function baca(kunci) {
  return (await chrome.storage.local.get(kunci))[kunci];
}

async function beriTahuTabSesi() {
  try {
    const tabs = await chrome.tabs.query({ url: ["https://osdm.kemdiktisaintek.go.id/skp/*"] });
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

  async data({ tw, paksa }) {
    const cache = await baca("cache");
    if (!paksa && cache && cache.tw === tw && Date.now() - cache.waktu < MASA_CACHE_MS) {
      return { ok: true, status: 200, data: cache.data };
    }
    const r = await api(`/api/ekstensi/data${tw ? `?tw=${encodeURIComponent(tw)}` : ""}`);
    // Keluar bisa terjadi saat permintaan masih berjalan; jangan menulis cache setelah sesi dihapus.
    if (r.ok && (await baca("sesi"))) await chrome.storage.local.set({ cache: { tw: r.data.tw, waktu: Date.now(), data: r.data } });
    else if (r.status === 402 || r.status === 401) await chrome.storage.local.remove("cache");
    return r;
  },

  async tandai({ logId, sudah }) {
    const r = await api("/api/ekstensi/tandai", { method: "POST", body: JSON.stringify({ logId, sudah }) });
    if (r.ok) {
      const cache = await baca("cache");
      const log = cache?.data?.logs?.find((l) => l.id === logId);
      if (log && (await baca("sesi"))) {
        log.diinputPortalAt = r.data.diinputPortalAt;
        await chrome.storage.local.set({ cache });
      }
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
