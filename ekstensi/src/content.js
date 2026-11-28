// Content script Jejak Kinerja di portal SKP. Hanya MENGISI formulir yang dibuka pengguna;
// tidak pernah menekan Simpan, tidak pernah mengirim formulir, tidak membaca kata sandi.
// Logika murni ada di lib.js (globalThis.JKLib).
(function () {
  "use strict";
  if (window.__JK_KONTEN__) return;
  window.__JK_KONTEN__ = true;

  const L = globalThis.JKLib;
  const kirim = (pesan) => chrome.runtime.sendMessage(pesan);

  const keadaan = {
    status: "memuat", // memuat | masuk | langganan | rencana | galat | siap
    galat: "",
    appUrl: "",
    userId: null,
    data: null,
    tw: null,
    idx: 0,
    lewatiSudah: true,
    tab: "log",
    panelBuka: false,
    konfirmasi: null, // { logId } setelah formulir yang diisi ditutup
    info: "",
  };

  // ---------- Panel (Shadow DOM supaya gaya portal tidak bercampur) ----------
  const host = document.createElement("div");
  host.id = "jk-ekstensi";
  // Dipertahankan open agar locator Playwright (e2e/17-ekstensi.e2e.ts) dapat menjangkau panel.
  const akar = host.attachShadow({ mode: "open" });
  akar.innerHTML = `<style>${GAYA()}</style>
    <button type="button" class="pemicu" id="pemicu" aria-expanded="false" aria-controls="panel">Jejak Kinerja</button>
    <section class="panel" id="panel" hidden aria-label="Panel Jejak Kinerja"></section>`;
  document.documentElement.appendChild(host);
  const panel = akar.getElementById("panel");
  const pemicu = akar.getElementById("pemicu");
  pemicu.addEventListener("click", () => setPanel(!keadaan.panelBuka));

  function setPanel(buka) {
    keadaan.panelBuka = buka;
    panel.hidden = !buka;
    pemicu.setAttribute("aria-expanded", String(buka));
    chrome.storage.local.set({ panelBuka: buka });
    if (buka) gambar();
  }

  const esc = (s) =>
    String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

  function logs() {
    return keadaan.data?.logs ?? [];
  }
  function logAktif() {
    return logs()[keadaan.idx] ?? null;
  }
  function rhkDari(id) {
    return keadaan.data?.rhk.find((r) => r.id === id) ?? null;
  }

  function gambar() {
    if (!keadaan.panelBuka) return;
    const kepala = `<header><strong>Jejak Kinerja</strong><span class="lencana">Tidak resmi</span>
      <button type="button" class="tutup" data-aksi="tutup" aria-label="Tutup panel">×</button></header>`;
    let isi = "";
    if (keadaan.status === "memuat") isi = `<p>Memuat data…</p>`;
    else if (keadaan.status === "masuk")
      isi = `<p>Masuk dulu lewat ikon ekstensi <strong>Jejak Kinerja</strong> di toolbar browser.</p>`;
    else if (keadaan.status === "langganan")
      isi = `<p>Ekstensi untuk akun yang sudah membeli paket kredit.</p>
        <p>Anda tetap bisa memakai <strong>Salin Berurutan</strong> di halaman Log Jejak Kinerja.</p>
        <button type="button" data-aksi="buka-log">Buka halaman Log</button>`;
    else if (keadaan.status === "rencana") isi = `<p>Belum ada Rencana SKP aktif di Jejak Kinerja.</p>`;
    else if (keadaan.status === "galat")
      isi = `<p class="galat">${esc(keadaan.galat)}</p><button type="button" data-aksi="muat-ulang">Coba lagi</button>`;
    else isi = gambarSiap();
    panel.innerHTML = kepala + isi + `<p class="info" role="status">${esc(keadaan.info)}</p>
      <footer>Ekstensi hanya mengisi formulir. Periksa isiannya, lalu Anda sendiri yang menekan Simpan.</footer>`;
  }

  function gambarSiap() {
    const d = keadaan.data;
    const twPilihan = ["TW1", "TW2", "TW3", "TW4"]
      .map((t) => `<option value="${esc(t)}" ${t === d.tw ? "selected" : ""}>${esc(t)} ${esc(d.tahun)}</option>`)
      .join("");
    const tabs = `<div class="tabs" role="tablist">
      <button type="button" role="tab" aria-selected="${keadaan.tab === "log"}" data-aksi="tab" data-tab="log">Log harian</button>
      <button type="button" role="tab" aria-selected="${keadaan.tab === "realisasi"}" data-aksi="tab" data-tab="realisasi">Realisasi</button>
    </div>`;
    const kendali = `<div class="baris"><label>Triwulan <select data-aksi="tw">${twPilihan}</select></label>
      <button type="button" class="kecil" data-aksi="muat-ulang">Sinkronkan</button></div>`;
    return kendali + tabs + (keadaan.tab === "log" ? gambarLog() : gambarRealisasi());
  }

  function gambarLog() {
    const daftar = logs();
    if (!daftar.length) return `<p>Belum ada log terlaksana di ${esc(keadaan.data.tw)}.</p>`;
    const sudah = daftar.filter((l) => l.diinputPortalAt).length;
    if (keadaan.konfirmasi) {
      const l = daftar.find((x) => x.id === keadaan.konfirmasi.logId);
      return `<div class="kartu tanya">
        <p><strong>Sudah tersimpan di portal?</strong></p>
        <p class="redup">${esc(l?.tanggal)} · ${esc(l?.namaAktivitas)}</p>
        <div class="baris"><button type="button" data-aksi="tandai-ya">Tandai sudah masuk</button>
        <button type="button" class="kedua" data-aksi="tandai-belum">Belum</button></div></div>`;
    }
    const l = logAktif();
    const rhk = l?.rhkId ? rhkDari(l.rhkId) : null;
    return `<p class="redup">${sudah} dari ${daftar.length} log sudah di portal.</p>
      <label class="centang"><input type="checkbox" data-aksi="lewati" ${keadaan.lewatiSudah ? "checked" : ""}> Lewati yang sudah di portal</label>
      <div class="kartu">
        <div class="baris antara"><strong>Log ${keadaan.idx + 1}/${daftar.length}</strong>
          <span class="redup">${esc(l.tanggal)} · ${l.isHoliday ? "Libur/Cuti" : esc(rhk?.code ?? "")}</span></div>
        ${l.diinputPortalAt ? `<span class="lencana hijau">Sudah di portal</span>` : ""}
        <p class="judul">${esc(l.namaAktivitas)}</p>
        <p class="redup potong">${esc(l.deskripsi)}</p>
      </div>
      <div class="baris">
        <button type="button" class="kedua" data-aksi="sebelum" aria-label="Log sebelumnya">◀</button>
        <button type="button" data-aksi="isi">Isi formulir</button>
        <button type="button" class="kedua" data-aksi="sesudah" aria-label="Log berikutnya">▶</button>
      </div>
      <p class="redup kecil">Pintasan: Alt+→ / Alt+← pindah log · Alt+F isi formulir · Alt+S buka/tutup panel.</p>`;
  }

  function gambarRealisasi() {
    const d = keadaan.data;
    const modal = modalTerbuka("#modalRealisasi");
    let deteksi = `<p class="redup">Buka formulir realisasi sebuah RHK di portal; ekstensi akan mengenali RHK-nya.</p>`;
    if (modal) {
      const judul = modal.querySelector("#isi_realisasi_hasil_kerja")?.value ?? "";
      const rhk = L.cocokkanRhkRealisasi(judul, d.rhk);
      const item = rhk ? d.realisasi.find((x) => x.rhkId === rhk.id) : null;
      if (!rhk) deteksi = `<p class="galat">RHK pada formulir ini tidak dikenali dari Rencana SKP Anda.</p>`;
      else if (!item)
        deteksi = `<p>Formulir realisasi: <strong>${esc(rhk.code)}</strong>. Realisasi ${esc(d.tw)} untuk RHK ini belum disimpan di Jejak Kinerja.</p>`;
      else
        deteksi = `<div class="kartu"><p>Formulir realisasi: <strong>${esc(rhk.code)}</strong></p>
          <p class="redup potong">${esc(item.teks)}</p>
          <button type="button" data-aksi="isi-realisasi" data-rhk="${esc(rhk.id)}">Isi realisasi</button></div>`;
    }
    const daftar = d.realisasi.length
      ? `<ul class="daftar">${d.realisasi
          .map((x) => `<li><strong>${esc(x.rhkCode)}</strong> <button type="button" class="kecil kedua" data-aksi="salin" data-rhk="${esc(x.rhkId)}">Salin teks</button></li>`)
          .join("")}</ul>`
      : `<p class="redup">Belum ada realisasi ${esc(d.tw)} yang disimpan di Jejak Kinerja.</p>`;
    return deteksi + `<p class="redup kecil">Realisasi tersimpan ${esc(d.tw)}:</p>` + daftar;
  }

  // ---------- Aksi panel ----------
  panel.addEventListener("click", (e) => {
    const el = e.target.closest("[data-aksi]");
    if (!el) return;
    const a = el.dataset.aksi;
    if (a === "tutup") setPanel(false);
    else if (a === "buka-log") kirim({ aksi: "bukaApp", jalur: "/log" });
    else if (a === "muat-ulang") muat(true);
    else if (a === "tab") {
      keadaan.tab = el.dataset.tab;
      gambar();
    } else if (a === "sebelum") pindah(-1);
    else if (a === "sesudah") pindah(1);
    else if (a === "isi") isiLog();
    else if (a === "tandai-ya") tandai(true);
    else if (a === "tandai-belum") {
      keadaan.konfirmasi = null;
      info("Log belum ditandai.");
    } else if (a === "isi-realisasi") isiRealisasi(el.dataset.rhk);
    else if (a === "salin") salinRealisasi(el.dataset.rhk);
  });
  panel.addEventListener("change", (e) => {
    const el = e.target;
    if (el.dataset.aksi === "tw") {
      keadaan.tw = el.value;
      muat(false);
    } else if (el.dataset.aksi === "lewati") {
      keadaan.lewatiSudah = el.checked;
      chrome.storage.local.set({ lewatiSudah: el.checked });
      gambar();
    }
  });

  function info(teks) {
    keadaan.info = teks;
    gambar();
  }

  function pindah(arah) {
    if (keadaan.status !== "siap") return;
    const i = L.indeksBerikutnya(logs(), keadaan.idx, arah, keadaan.lewatiSudah);
    if (i === -1) return info(arah > 0 ? "Tidak ada log berikutnya." : "Tidak ada log sebelumnya.");
    keadaan.idx = i;
    keadaan.konfirmasi = null;
    info("");
  }

  // ---------- Data ----------
  async function muat(paksa) {
    keadaan.status = "memuat";
    gambar();
    const s = await kirim({ aksi: "status" });
    keadaan.appUrl = s.appUrl;
    keadaan.userId = s.userId;
    if (!s.masuk) {
      keadaan.status = "masuk";
      return gambar();
    }
    const r = await kirim({ aksi: "data", tw: keadaan.tw, paksa });
    if (r.ok) {
      keadaan.data = r.data;
      keadaan.tw = r.data.tw;
      keadaan.idx = L.indeksAwal(r.data.logs);
      keadaan.status = "siap";
    } else if (r.status === 401) keadaan.status = "masuk";
    else if (r.status === 402) keadaan.status = "langganan";
    else if (r.status === 409) keadaan.status = "rencana";
    else {
      keadaan.status = "galat";
      keadaan.galat = r.data?.galat || "Gagal memuat data dari Jejak Kinerja.";
    }
    gambar();
  }

  async function tandai(sudah) {
    const k = keadaan.konfirmasi;
    if (!k) return;
    const r = await kirim({ aksi: "tandai", logId: k.logId, sudah });
    if (!r.ok) return info(r.data?.galat || "Gagal menandai log.");
    const l = logs().find((x) => x.id === k.logId);
    if (l) l.diinputPortalAt = r.data.diinputPortalAt;
    keadaan.konfirmasi = null;
    const i = L.indeksBerikutnya(logs(), keadaan.idx, 1, true);
    if (i !== -1) keadaan.idx = i;
    info(i === -1 ? "Log ditandai. Semua log triwulan ini sudah di portal." : "Log ditandai sudah masuk portal.");
  }

  // ---------- Formulir portal ----------
  function terlihat(el) {
    if (!el) return false;
    if (el.classList.contains("show")) return true;
    const gaya = window.getComputedStyle(el);
    return gaya.display !== "none" && gaya.visibility !== "hidden";
  }
  function modalTerbuka(sel) {
    const el = document.querySelector(sel);
    return terlihat(el) ? el : null;
  }

  function setNilai(el, nilai) {
    if (!el) return false;
    const proto = el.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : el.tagName === "SELECT" ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(proto, "value")?.set;
    if (setter) setter.call(el, nilai ?? "");
    else el.value = nilai ?? "";
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
    return true;
  }

  function aksiHalaman(detail) {
    document.dispatchEvent(new CustomEvent("JK_AKSI", { detail }));
  }

  const tunggu = (ms) => new Promise((r) => setTimeout(r, ms));
  async function tungguModal(sel, ms = 3000) {
    for (let t = 0; t < ms; t += 100) {
      const m = modalTerbuka(sel);
      if (m) return m;
      await tunggu(100);
    }
    return null;
  }

  async function ingatanRhk() {
    const { ingatanRhk: i } = await chrome.storage.local.get("ingatanRhk");
    return (i && i[keadaan.userId]) || {};
  }
  async function simpanIngatan(kode, nilai) {
    const { ingatanRhk: i = {} } = await chrome.storage.local.get("ingatanRhk");
    i[keadaan.userId] = { ...(i[keadaan.userId] || {}), [kode]: nilai };
    await chrome.storage.local.set({ ingatanRhk: i });
  }

  async function isiLog() {
    if (keadaan.status !== "siap") return;
    const l = logAktif();
    if (!l) return;
    let modal = modalTerbuka("#modalUbah") || modalTerbuka("#modalTambah");
    if (!modal) {
      aksiHalaman({ aksi: "buka_tambah", tanggal: l.tanggal });
      modal = await tungguModal("#modalTambah");
    }
    if (!modal) return info("Formulir log tidak terbuka. Klik tombol Tambah Log di portal, lalu coba lagi.");
    const p = modal.id === "modalUbah" ? "update" : "create";
    const q = (s) => modal.querySelector(`#${p}_${s}`);

    setNilai(q("tanggal"), l.tanggal);
    setNilai(q("aktivitas"), l.namaAktivitas);
    const deskripsi = q("deskripsi");
    setNilai(deskripsi, l.deskripsi);
    const html = L.teksKeHtml(l.deskripsi);
    aksiHalaman({ aksi: "summernote", selector: `#${p}_deskripsi`, html });
    const editable = modal.querySelector(".note-editable");
    if (editable) editable.innerHTML = html;

    const libur = l.isHoliday || !l.rhkId;
    setNilai(q("kuantitas_output"), libur || l.kuantitas == null ? "" : String(l.kuantitas));
    setNilai(q("satuan_output"), libur ? "" : l.satuan || "");
    setNilai(q("link"), libur ? "" : l.tautanBukti || "");

    const pilih = q("indikator");
    let catatan = "";
    if (pilih) {
      if (libur) {
        setNilai(pilih, "");
        aksiHalaman({ aksi: "select2", selector: `#${p}_indikator`, value: "" });
      } else {
        const rhk = rhkDari(l.rhkId);
        const opsi = Array.from(pilih.options).map((o) => ({ value: o.value, text: o.text }));
        const ingat = await ingatanRhk();
        const cocok = rhk ? L.cocokkanOpsiRhk(opsi, rhk, ingat[rhk.code]) : null;
        if (cocok) {
          setNilai(pilih, cocok.value);
          aksiHalaman({ aksi: "select2", selector: `#${p}_indikator`, value: cocok.value });
        } else if (rhk) {
          catatan = ` Pilih RHK ${rhk.code} sendiri di dropdown; pilihan Anda akan diingat.`;
          pilih.addEventListener(
            "change",
            () => {
              if (pilih.value) simpanIngatan(rhk.code, pilih.value);
            },
            { once: true },
          );
        }
      }
    }

    awasiTutup(modal, l.id);
    info(`Formulir terisi (${l.tanggal}). Periksa, lalu tekan Simpan di portal.${catatan}`);
  }

  // Setelah formulir yang diisi ditutup (disimpan atau dibatalkan), tanyakan pengguna.
  function awasiTutup(modal, logId) {
    if (modal.__jkPengamat) modal.__jkPengamat.disconnect();
    const pengamat = new MutationObserver(() => {
      if (!terlihat(modal)) {
        pengamat.disconnect();
        modal.__jkPengamat = null;
        keadaan.konfirmasi = { logId };
        keadaan.tab = "log";
        if (!keadaan.panelBuka) setPanel(true);
        else gambar();
      }
    });
    pengamat.observe(modal, { attributes: true, attributeFilter: ["class", "style"] });
    modal.__jkPengamat = pengamat;
  }

  function isiRealisasi(rhkId) {
    const modal = modalTerbuka("#modalRealisasi");
    const item = keadaan.data?.realisasi.find((x) => x.rhkId === rhkId);
    if (!modal || !item) return info("Formulir realisasi tidak terbuka.");
    setNilai(modal.querySelector("#isi_realisasi_realisasi"), item.teks);
    if (item.tautanBukti) setNilai(modal.querySelector("#isi_realisasi_link"), item.tautanBukti);
    info(`Realisasi ${item.rhkCode} terisi. Periksa, lalu tekan Simpan di portal.`);
  }

  async function salinRealisasi(rhkId) {
    const item = keadaan.data?.realisasi.find((x) => x.rhkId === rhkId);
    if (!item) return;
    try {
      await navigator.clipboard.writeText(item.teks);
      info(`Teks realisasi ${item.rhkCode} tersalin.`);
    } catch {
      info("Browser menolak menyalin. Gunakan tombol Isi realisasi.");
    }
  }

  // Perbarui panel Realisasi saat formulir realisasi dibuka/ditutup.
  let jadwal = null;
  new MutationObserver(() => {
    if (keadaan.tab !== "realisasi" || !keadaan.panelBuka) return;
    clearTimeout(jadwal);
    jadwal = setTimeout(gambar, 150);
  }).observe(document.body, { attributes: true, attributeFilter: ["class", "style"], subtree: true });

  // ---------- Pintasan ----------
  document.addEventListener(
    "keydown",
    (e) => {
      if (!e.altKey || e.ctrlKey || e.metaKey) return;
      const peta = { ArrowRight: () => pindah(1), KeyN: () => pindah(1), ArrowLeft: () => pindah(-1), KeyP: () => pindah(-1), KeyF: isiLog, KeyS: () => setPanel(!keadaan.panelBuka) };
      const fn = peta[e.code];
      if (!fn) return;
      e.preventDefault();
      e.stopPropagation();
      fn();
    },
    true,
  );

  chrome.runtime.onMessage.addListener((pesan) => {
    // Masuk/keluar dari popup atau 401 dari background → muat ulang panel tanpa mengekspos token.
    if (pesan?.tipe === "sesi-berubah") muat(false);
  });

  chrome.storage.local.get(["lewatiSudah", "panelBuka"]).then((s) => {
    if (typeof s.lewatiSudah === "boolean") keadaan.lewatiSudah = s.lewatiSudah;
    if (s.panelBuka) setPanel(true);
    muat(false);
  });

  function GAYA() {
    return `
    :host { all: initial; }
    * { box-sizing: border-box; font-family: system-ui, -apple-system, "Segoe UI", sans-serif; }
    .pemicu { position: fixed; right: 16px; bottom: 16px; z-index: 2147483646; height: 36px; padding: 0 14px; border: 0; border-radius: 18px; background: #1d4ed8; color: #fff; font-size: 13px; font-weight: 600; box-shadow: 0 2px 8px rgba(0,0,0,.2); cursor: pointer; }
    .panel { position: fixed; right: 16px; bottom: 60px; z-index: 2147483647; width: 340px; max-width: calc(100vw - 32px); max-height: calc(100vh - 90px); overflow: auto; background: #fff; color: #1f2937; border: 1px solid #e5e7eb; border-radius: 10px; box-shadow: 0 8px 24px rgba(0,0,0,.18); padding: 12px; font-size: 13px; line-height: 1.45; }
    header { display: flex; align-items: center; gap: 8px; margin-bottom: 8px; }
    .tutup { margin-left: auto; background: none; border: 0; font-size: 18px; cursor: pointer; color: #4b5563; }
    .lencana { font-size: 11px; padding: 1px 6px; border-radius: 4px; background: #fef3c7; color: #78350f; }
    .lencana.hijau { background: #dcfce7; color: #14532d; }
    button { height: 30px; padding: 0 10px; border: 0; border-radius: 6px; background: #1d4ed8; color: #fff; font-size: 13px; font-weight: 600; cursor: pointer; }
    button.kedua { background: #fff; color: #1f2937; border: 1px solid #cbd5e1; }
    button.kecil { height: 26px; font-size: 12px; }
    .baris { display: flex; gap: 6px; align-items: center; flex-wrap: wrap; margin: 6px 0; }
    .antara { justify-content: space-between; }
    .tabs { display: flex; gap: 4px; border-bottom: 1px solid #e5e7eb; margin: 8px 0; }
    .tabs button { background: none; color: #4b5563; border-radius: 0; font-weight: 500; }
    .tabs button[aria-selected="true"] { color: #1f2937; box-shadow: inset 0 -2px 0 #1f2937; }
    .kartu { border: 1px solid #e5e7eb; border-radius: 8px; padding: 8px 10px; margin: 6px 0; background: #f8fafc; }
    .tanya { background: #eff6ff; border-color: #bfdbfe; }
    .judul { font-weight: 600; margin: 4px 0 2px; }
    .redup { color: #4b5563; margin: 4px 0; }
    .kecil { font-size: 11.5px; }
    .potong { display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
    .galat { color: #b91c1c; }
    .info { min-height: 1em; color: #1e3a8a; margin: 6px 0; }
    .centang { display: flex; gap: 6px; align-items: center; font-size: 12px; color: #374151; }
    select { height: 28px; border: 1px solid #cbd5e1; border-radius: 6px; margin-left: 4px; }
    .daftar { list-style: none; padding: 0; margin: 4px 0; }
    .daftar li { display: flex; justify-content: space-between; align-items: center; padding: 3px 0; }
    footer { margin-top: 8px; padding-top: 8px; border-top: 1px solid #e5e7eb; font-size: 11px; color: #4b5563; }
    p { margin: 4px 0; }`;
  }
})();
