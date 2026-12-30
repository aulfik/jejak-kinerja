// Inti bersama panel Shadow DOM lintas portal untuk ekstensi Jejak Kinerja.
// Diekspor sebagai globalThis.JKInti:
// - IKON: kumpulan ikon SVG bersama (LOGO, SINKRON, PERBESAR, PERKECIL, TUTUP, KIRI, KANAN, BAWAH, PERINGATAN, SALIN)
// - kirim(pesan): membungkus chrome.runtime.sendMessage(pesan)
// - esc(s): escape teks agar aman disisipkan ke innerHTML
// - tautanSah(raw, opsi): validasi URL aman (default https:// saja; izinkanHttp=true untuk http/https)
// - buatPanel(opsi): membuat host Shadow DOM (open saat lokal, closed saat produksi), tombol pemicu,
//   tooltip, sinkron tema, serta helper konfirmasiSimpanPortal() berbasis Promise
// - dengarSesiBerubah(cb): mendengarkan pesan "sesi-berubah" dari background service worker
// - pantauRute(cb): memantau perubahan rute SPA (pushState/replaceState/popstate/MutationObserver)
(function () {
  "use strict";

  // Satu-satunya placeholder CSS di seluruh ekstensi; disuntikkan oleh scripts/bangun-ekstensi.cjs.
  const PANEL_CSS = "__JK_PANEL_CSS__";

  const IKON = {
    LOGO: `<span class="jk-logo-ikon sm" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="4" width="14" height="17" rx="2.5"/><path d="M9 4.5h6"/><path d="M8.5 10.5h7"/><path d="M8.5 14.5l2 2 4.5-4.5"/></svg></span>`,
    SINKRON: `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"/><path d="M16 16h5v5"/></svg>`,
    PERBESAR: `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg>`,
    PERKECIL: `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="4 14 10 14 10 20"/><polyline points="20 10 14 10 14 4"/><line x1="14" y1="10" x2="21" y2="3"/><line x1="3" y1="21" x2="10" y2="14"/></svg>`,
    TUTUP: `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>`,
    KIRI: `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>`,
    KANAN: `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>`,
    BAWAH: `<svg class="sinkron-ikon-putar" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>`,
    PERINGATAN: `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg>`,
    SALIN: `<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>`,
  };

  function kirim(pesan) {
    return chrome.runtime.sendMessage(pesan);
  }

  function esc(s) {
    return String(s ?? "").replace(
      /[&<>"']/g,
      (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
    );
  }

  function tautanSah(raw, opsi = {}) {
    const s = String(raw || "").trim();
    const izinkanHttp = Boolean(opsi?.izinkanHttp);
    const maksPanjang = Number.isFinite(opsi?.maksPanjang) ? opsi.maksPanjang : izinkanHttp ? 2000 : 500;
    const pola = izinkanHttp ? /^https?:\/\//i : /^https:\/\//i;
    if (!pola.test(s) || s.length > maksPanjang) return null;
    try {
      const u = new URL(s);
      if (u.protocol === "https:") return s;
      if (izinkanHttp && u.protocol === "http:") return s;
      return null;
    } catch {
      return null;
    }
  }

  function buatPanel(opsi = {}) {
    const host = document.createElement("div");
    host.id = "jk-ekstensi";
    host.dataset.tema = "sistem";
    // Produksi memakai Shadow DOM closed; build lokal memakai open agar locator Playwright dapat menguji panel.
    const modeShadow = globalThis.JK_KONFIG?.produksi ? "closed" : "open";
    const akar = host.attachShadow({ mode: modeShadow });
    akar.innerHTML = `<style>${PANEL_CSS}</style>
      <div class="latar-besar" id="latar-besar" hidden></div>
      <button type="button" class="pemicu" id="pemicu" aria-expanded="false" aria-controls="panel">${IKON.LOGO}<span>Jejak Kinerja</span><span class="pemicu-titik" id="pemicu-titik" aria-hidden="true" hidden></span></button>
      <section class="panel" id="panel" hidden aria-label="Panel Jejak Kinerja"></section>
      <div class="jk-tooltip" id="jk-tooltip" role="tooltip" hidden></div>
      <div class="jk-konfirmasi-latar" id="jk-konfirmasi-latar" hidden style="position:fixed;inset:0;z-index:2147483646;display:none;align-items:center;justify-content:center;background:rgba(15,23,42,.42);padding:16px;">
        <div role="dialog" aria-modal="true" id="jk-konfirmasi-dialog" style="background:var(--permukaan,#fff);color:var(--teks,#0f172a);border:1px solid var(--garis,#cbd5e1);border-radius:12px;max-width:340px;width:100%;padding:16px;box-shadow:0 16px 40px rgba(15,23,42,.28);font:13px/1.45 system-ui,-apple-system,sans-serif;">
          <p id="jk-konfirmasi-judul" style="margin:0 0 6px;font-weight:700;font-size:14px;"></p>
          <p id="jk-konfirmasi-pesan" style="margin:0 0 14px;color:var(--teks-redup,#475569);"></p>
          <div style="display:flex;gap:8px;justify-content:flex-end;">
            <button type="button" id="jk-konfirmasi-tidak" class="tombol"></button>
            <button type="button" id="jk-konfirmasi-ya" class="tombol utama"></button>
          </div>
        </div>
      </div>`;
    document.documentElement.appendChild(host);
    // Cegah focus trap Bootstrap (focusin.bs.modal) merebut fokus dari <select>/<input> di dalam panel ekstensi.
    host.addEventListener("focusin", (e) => e.stopPropagation());

    const panel = akar.getElementById("panel");
    const pemicu = akar.getElementById("pemicu");
    const pemicuTitik = akar.getElementById("pemicu-titik");
    const latarBesar = akar.getElementById("latar-besar");
    const tooltipEl = akar.getElementById("jk-tooltip");
    const konfLatar = akar.getElementById("jk-konfirmasi-latar");
    const konfJudul = akar.getElementById("jk-konfirmasi-judul");
    const konfPesan = akar.getElementById("jk-konfirmasi-pesan");
    const konfYa = akar.getElementById("jk-konfirmasi-ya");
    const konfTidak = akar.getElementById("jk-konfirmasi-tidak");

    let timerTooltip = null;
    let targetTooltip = null;
    let selesaiKonfirmasi = null;

    function tipAttr(teks, nonaktif = false) {
      if (!teks) return "";
      return nonaktif ? `title="${esc(teks)}"` : `data-tip="${esc(teks)}"`;
    }

    function sembunyikanTooltip() {
      if (timerTooltip) {
        clearTimeout(timerTooltip);
        timerTooltip = null;
      }
      targetTooltip = null;
      tooltipEl.hidden = true;
      tooltipEl.textContent = "";
    }

    function posisikanTooltip(el) {
      const teks = el?.dataset?.tip;
      if (!teks || panel.hidden) return sembunyikanTooltip();
      tooltipEl.textContent = teks;
      tooltipEl.style.left = "-9999px";
      tooltipEl.style.top = "-9999px";
      tooltipEl.hidden = false;
      const r = el.getBoundingClientRect();
      const tr = tooltipEl.getBoundingClientRect();
      if (!r.width && !r.height) return sembunyikanTooltip();
      const atas = r.top >= tr.height + 15;
      const top = atas ? r.top - tr.height - 7 : Math.min(window.innerHeight - tr.height - 8, r.bottom + 7);
      const left = Math.max(8, Math.min(window.innerWidth - tr.width - 8, r.left + r.width / 2 - tr.width / 2));
      tooltipEl.style.top = `${Math.round(top)}px`;
      tooltipEl.style.left = `${Math.round(left)}px`;
    }

    function jadwalkanTooltip(el, langsung = false) {
      if (!el?.dataset?.tip || el.disabled) return;
      if (targetTooltip === el && !tooltipEl.hidden) return;
      sembunyikanTooltip();
      targetTooltip = el;
      if (langsung) {
        posisikanTooltip(el);
      } else {
        timerTooltip = setTimeout(() => {
          timerTooltip = null;
          if (targetTooltip === el && el.isConnected) posisikanTooltip(el);
        }, 150);
      }
    }

    function pasangTooltipPanel() {
      panel.addEventListener("mouseover", (e) => {
        const el = e.target?.closest?.("[data-tip]");
        if (el) jadwalkanTooltip(el, false);
        else if (targetTooltip) sembunyikanTooltip();
      });
      panel.addEventListener("mouseout", (e) => {
        if (!targetTooltip) return;
        if (e.relatedTarget?.closest?.("[data-tip]") !== targetTooltip) sembunyikanTooltip();
      });
      panel.addEventListener("focusin", (e) => {
        const el = e.target?.closest?.("[data-tip]");
        if (el && el.matches(":focus-visible")) jadwalkanTooltip(el, true);
      });
      panel.addEventListener("focusout", sembunyikanTooltip);
      panel.addEventListener("pointerdown", sembunyikanTooltip);
      panel.addEventListener("scroll", sembunyikanTooltip, true);
    }

    function tutupKonfirmasi(hasil) {
      konfLatar.hidden = true;
      konfLatar.style.display = "none";
      const fn = selesaiKonfirmasi;
      selesaiKonfirmasi = null;
      if (fn) fn(hasil);
    }

    konfYa.addEventListener("click", (e) => {
      if (!e.isTrusted) return;
      tutupKonfirmasi(true);
    });
    konfTidak.addEventListener("click", (e) => {
      if (!e.isTrusted) return;
      tutupKonfirmasi(false);
    });

    function konfirmasiSimpanPortal({
      judul = "Sudah tersimpan di portal?",
      pesan = "Tandai butir ini sudah masuk ke portal jika Anda sudah menekan OK atau Simpan.",
      labelYa = "Ya",
      labelTidak = "Belum",
    } = {}) {
      if (selesaiKonfirmasi) tutupKonfirmasi(false);
      konfJudul.textContent = judul;
      konfPesan.textContent = pesan;
      konfYa.textContent = labelYa;
      konfTidak.textContent = labelTidak;
      konfLatar.hidden = false;
      konfLatar.style.display = "flex";
      return new Promise((resolve) => {
        selesaiKonfirmasi = resolve;
      });
    }

    if (typeof opsi.onTogglePemicu === "function") {
      pemicu.addEventListener("click", (e) => {
        if (!e.isTrusted) return;
        opsi.onTogglePemicu(e);
      });
    }
    if (typeof opsi.onKlikLatar === "function") {
      latarBesar.addEventListener("click", (e) => {
        if (!e.isTrusted) return;
        opsi.onKlikLatar(e);
      });
    }

    chrome.storage.onChanged.addListener((perubahan, area) => {
      if (area === "local" && perubahan.tema) {
        host.dataset.tema = perubahan.tema.newValue || "sistem";
      }
    });

    return {
      host,
      akar,
      panel,
      pemicu,
      pemicuTitik,
      latarBesar,
      tooltipEl,
      tipAttr,
      sembunyikanTooltip,
      posisikanTooltip,
      jadwalkanTooltip,
      pasangTooltipPanel,
      konfirmasiSimpanPortal,
    };
  }

  function dengarSesiBerubah(cb) {
    if (typeof cb !== "function") return;
    chrome.runtime.onMessage.addListener((pesan) => {
      if (pesan?.tipe === "sesi-berubah") cb();
    });
  }

  const pendengarRute = new Set();
  let ruteTerakhir = "";
  let pengamatRuteTerpasang = false;
  let timerRute = null;

  function periksaPerubahanRute() {
    const sekarang = `${location.pathname}${location.search}`;
    if (sekarang === ruteTerakhir) return;
    ruteTerakhir = sekarang;
    pendengarRute.forEach((fn) => {
      try {
        fn(location.pathname, location.search);
      } catch {
        // Jangan biarkan galat satu pendengar memutus pendengar rute lainnya.
      }
    });
  }

  function pasangPengamatRuteGlobal() {
    if (pengamatRuteTerpasang) return;
    pengamatRuteTerpasang = true;
    ruteTerakhir = `${location.pathname}${location.search}`;

    for (const metode of ["pushState", "replaceState"]) {
      const asli = history[metode];
      if (typeof asli !== "function" || asli.__jkRuteWrapped) continue;
      const dibungkus = function (...args) {
        const hasil = asli.apply(this, args);
        setTimeout(periksaPerubahanRute, 0);
        return hasil;
      };
      dibungkus.__jkRuteWrapped = true;
      history[metode] = dibungkus;
    }

    window.addEventListener("popstate", periksaPerubahanRute);
    window.addEventListener("hashchange", periksaPerubahanRute);

    const akarAmat = document.documentElement || document.body;
    if (akarAmat && typeof MutationObserver !== "undefined") {
      new MutationObserver(() => {
        if (timerRute) return;
        timerRute = setTimeout(() => {
          timerRute = null;
          periksaPerubahanRute();
        }, 120);
      }).observe(akarAmat, { childList: true, subtree: true });
    }
  }

  /**
   * Pantau perubahan rute SPA melalui pushState/replaceState, popstate, hashchange, dan MutationObserver.
   * Mengembalikan fungsi untuk berhenti memantau.
   */
  function pantauRute(cb) {
    if (typeof cb !== "function") return () => {};
    pasangPengamatRuteGlobal();
    pendengarRute.add(cb);
    return () => {
      pendengarRute.delete(cb);
    };
  }

  globalThis.JKInti = {
    IKON,
    kirim,
    esc,
    tautanSah,
    buatPanel,
    dengarSesiBerubah,
    pantauRute,
  };
})();
