// Content script Jejak Kinerja di portal SKP. Hanya membaca/mengisi formulir yang dibuka pengguna;
// tidak pernah menekan Simpan, tidak pernah mengirim formulir otomatis, tidak membaca kata sandi.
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
    tw: L.twDariHalaman(location.pathname + location.search),
    idx: 0,
    targetTanggal: null,
    lewatiSudah: true,
    tab: L.tabDariHalaman(location.pathname + location.search) || "log",
    tabManual: false,
    twManual: false,
    panelBuka: false,
    periodeBuka: false,
    sinkronBuka: false,
    konfirmasi: null, // { logId } setelah formulir yang diisi ditutup
    portal: {
      modalMode: null, // "tambah" | "ubah" | null
      form: null,
      tanggalKalender: null,
      activeEvents: [],
      allEvents: [],
      tabelRhk: [],
      dropdownRhk: [],
      pegawai: null,
      pejabatPenilai: null,
      tahunPortal: null,
      periodePortal: null,
      rencana: null,
    },
    modalRhkPilihan: null, // "__libur__" | "__menunggu__" | rhkId | null
    imporKalender: null, // { bulan: string, defaultRhkId: string, aktifKey: string | null, entri: [...] } | null
    peringatanImpor: null, // { judul, pesan, detail: string[], labelYa, jalankan: fn } | null
    sedangImpor: false,
    progresImpor: null, // { selesai: number, total: number } | null
    jendelaBesar: false,
    detailPortalCache: {}, // { [portalId]: { tanggal, namaAktivitas, deskripsiHtml, deskripsiTeks, indikatorValue, indikatorText, kuantitas, satuan, linkBukti, rhkId, isHoliday } }
    realDetailCache: {}, // { [hasilKerjaId]: { teksRaw, linkBukti } }
    sedangAmbilDetail: false,
    progresDetail: { selesai: 0, total: 0 },
    bandingTarget: null, // { jenis: "modal" | "log" | "kalender", id?: string, portalId?: string } | null
    kolomDipilih: {
      tanggal: true,
      namaAktivitas: true,
      deskripsi: true,
      rhkId: true,
      indikatorTeks: true,
      kuantitas: true,
      satuan: true,
      linkBukti: true,
    },
    realFilter: "semua", // "semua" | "perlu" | "hanyaPortal" | "hanyaDb"
    realKolom: {}, // { [key]: { teks: boolean, linkBukti: boolean } }
    logFilter: "semua", // "semua" | "belum"
    rencanaFilter: "semua", // "semua" | "perlu" | "hanyaPortal" | "hanyaDb"
    rencanaPilihRhk: {}, // { [key]: boolean }
    rencanaPilihMeta: {}, // { [field]: boolean }
    info: "",
  };

  // ---------- Ikon & CSS (disuntikkan saat build dari ui.css + panel.css) ----------
  const PANEL_CSS = "__JK_PANEL_CSS__";
  const IKON_LOGO = `<span class="jk-logo-ikon sm" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="4" width="14" height="17" rx="2.5"/><path d="M9 4.5h6"/><path d="M8.5 10.5h7"/><path d="M8.5 14.5l2 2 4.5-4.5"/></svg></span>`;
  const IKON_SINKRON = `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"/><path d="M16 16h5v5"/></svg>`;
  const IKON_PERBESAR = `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg>`;
  const IKON_PERKECIL = `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="4 14 10 14 10 20"/><polyline points="20 10 14 10 14 4"/><line x1="14" y1="10" x2="21" y2="3"/><line x1="3" y1="21" x2="10" y2="14"/></svg>`;
  const IKON_TUTUP = `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>`;
  const IKON_KIRI = `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>`;
  const IKON_KANAN = `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>`;
  const IKON_BAWAH = `<svg class="sinkron-ikon-putar" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>`;
  const IKON_PERINGATAN = `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg>`;
  const IKON_SALIN = `<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>`;

  // ---------- Panel (Shadow DOM supaya gaya portal tidak bercampur) ----------
  const host = document.createElement("div");
  host.id = "jk-ekstensi";
  host.dataset.tema = "sistem";
  // Produksi memakai Shadow DOM closed; build lokal memakai open agar locator Playwright (e2e/17) dapat menguji panel.
  const modeShadow = globalThis.JK_KONFIG?.produksi ? "closed" : "open";
  const akar = host.attachShadow({ mode: modeShadow });
  akar.innerHTML = `<style>${PANEL_CSS}</style>
    <div class="latar-besar" id="latar-besar" hidden></div>
    <button type="button" class="pemicu" id="pemicu" aria-expanded="false" aria-controls="panel">${IKON_LOGO}<span>Jejak Kinerja</span><span class="pemicu-titik" id="pemicu-titik" aria-hidden="true" hidden></span></button>
    <section class="panel" id="panel" hidden aria-label="Panel Jejak Kinerja"></section>
    <div class="jk-tooltip" id="jk-tooltip" role="tooltip" hidden></div>`;
  document.documentElement.appendChild(host);
  // Cegah focus trap Bootstrap 4 (focusin.bs.modal) merebut fokus dari <select>/<input> di dalam panel ekstensi.
  host.addEventListener("focusin", (e) => e.stopPropagation());
  const panel = akar.getElementById("panel");
  const pemicu = akar.getElementById("pemicu");
  const pemicuTitik = akar.getElementById("pemicu-titik");
  const latarBesar = akar.getElementById("latar-besar");
  const tooltipEl = akar.getElementById("jk-tooltip");
  let htmlPanelTerakhir = "";
  let konteksGulirTerakhir = "";
  let tanggalHariTerakhir = "";
  let timerInfo = null;
  let timerTooltip = null;
  let targetTooltip = null;
  pemicu.addEventListener("click", (e) => {
    if (!e.isTrusted) return;
    setPanel(!keadaan.panelBuka);
  });
  latarBesar.addEventListener("click", (e) => {
    if (!e.isTrusted) return;
    setJendelaBesar(false);
  });

  function muatDetailAktifJikaPerlu() {
    if (!keadaan.panelBuka || !keadaan.jendelaBesar || keadaan.status !== "siap" || keadaan.tab !== "log") return;
    const aktif = konteksBandingAktif();
    const pid = aktif?.portalId;
    if (pid && L.idLogKerjaDariEvent(pid) && !keadaan.detailPortalCache[pid] && !keadaan.sedangAmbilDetail) {
      ambilDetailLogOsdm(pid).then(() => gambar());
    }
  }

  function setJendelaBesar(besar) {
    keadaan.jendelaBesar = Boolean(besar);
    keadaan.periodeBuka = false;
    panel.classList.toggle("besar", keadaan.jendelaBesar);
    latarBesar.hidden = !(keadaan.panelBuka && keadaan.jendelaBesar);
    gambar();
    if (keadaan.jendelaBesar) muatDetailAktifJikaPerlu();
  }

  function setPanel(buka) {
    if (!buka) sembunyikanTooltip();
    keadaan.panelBuka = buka;
    keadaan.periodeBuka = false;
    panel.hidden = !buka;
    latarBesar.hidden = !(buka && keadaan.jendelaBesar);
    pemicu.setAttribute("aria-expanded", String(buka));
    chrome.storage.local.set({ panelBuka: buka });
    if (buka) {
      segarkanDeteksiPortal().then(() => gambar());
    }
  }

  const esc = (s) =>
    String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

  function tautanSah(raw) {
    const s = String(raw || "").trim();
    if (!/^https:\/\//i.test(s) || s.length > 500) return null;
    try {
      const u = new URL(s);
      return u.protocol === "https:" ? s : null;
    } catch {
      return null;
    }
  }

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
    if (!teks || !keadaan.panelBuka) return sembunyikanTooltip();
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

  function logs() {
    return keadaan.data?.logs ?? [];
  }
  function logRingkas() {
    return keadaan.data?.logRingkasTahun?.length ? keadaan.data.logRingkasTahun : logs();
  }
  function logAktif() {
    return logs()[keadaan.idx] ?? null;
  }
  function rhkDari(id) {
    return keadaan.data?.rhk.find((r) => r.id === id) ?? null;
  }

  // ---------- Jembatan baca-saja MAIN world ----------
  let reqSeq = 0;
  function bacaBridge(detail = {}) {
    return new Promise((resolve) => {
      const reqId = `jk_${++reqSeq}_${Date.now()}`;
      let selesai = false;
      const timer = setTimeout(() => {
        if (selesai) return;
        selesai = true;
        document.removeEventListener("JK_HASIL", onHasil);
        resolve({});
      }, 220);
      function onHasil(e) {
        const d = e?.detail || {};
        if (d.reqId !== reqId) return;
        if (selesai) return;
        selesai = true;
        clearTimeout(timer);
        document.removeEventListener("JK_HASIL", onHasil);
        resolve(d);
      }
      document.addEventListener("JK_HASIL", onHasil);
      document.dispatchEvent(new CustomEvent("JK_BACA", { detail: { ...detail, reqId } }));
    });
  }

  function bacaOptgroup(opt) {
    return opt?.parentElement?.tagName === "OPTGROUP" ? (opt.parentElement.getAttribute("label") || "").trim() : "";
  }

  function ekstrakDropdownRhkDariSelect(sel) {
    if (!sel) return [];
    const groups = Array.from(sel.querySelectorAll("optgroup"));
    if (!groups.length) return [];
    let noUtama = 0;
    let noTambahan = 0;
    const hasil = [];
    for (const og of groups) {
      const title = (og.getAttribute("label") || "").replace(/\s+/g, " ").trim();
      if (!title || title.length < 3) continue;
      const indikator = Array.from(og.querySelectorAll("option"))
        .map((o) => (o.textContent || "").replace(/\s+/g, " ").trim())
        .filter((t) => t && !/^[-–]?\s*silakan pilih\b/i.test(t));
      let jenis = null;
      const matchTabel = L.cocokkanRhkRealisasi(title, keadaan.portal?.tabelRhk || []);
      if (matchTabel?.jenis) jenis = matchTabel.jenis;
      if (!jenis) {
        const matchDb = L.cocokkanRhkRealisasi(title, keadaan.data?.rhk || []);
        if (matchDb?.code) jenis = String(matchDb.code).toUpperCase().startsWith("T") ? "Tambahan" : "Utama";
      }
      if (!jenis) {
        const teksInd = indikator.join(" ");
        const polaUtama = /\b(persentase|jumlah|target\s+terlaksana|minimal\s+1)\b/i.test(teksInd);
        const polaTambahan = /\b(tim\s|panitia|anggota|peningkatan\s+kapasitas|pelaksana\s+kegiatan|kuliah\s+lapangan|guest\s+lecture)\b/i.test(title);
        jenis = polaUtama && !polaTambahan ? "Utama" : "Tambahan";
      }
      if (jenis === "Utama") noUtama++;
      else noTambahan++;
      const code = `${jenis === "Utama" ? "U" : "T"}-${jenis === "Utama" ? noUtama : noTambahan}`;
      hasil.push({
        code,
        jenis,
        title: title.slice(0, 1000),
        shortTitle: title.replace(/\s*\(Penugasan\s+dari[^)]*\)\s*/gi, "").trim().slice(0, 60),
        penugasanDari: [],
        indikator: [...new Set(indikator)].slice(0, 30),
      });
    }
    return hasil;
  }

  function segarCocokCacheDetail() {
    const daftarRhk = keadaan.data?.rhk || [];
    for (const det of Object.values(keadaan.detailPortalCache)) {
      if (!det) continue;
      const cocok = det.indikatorValue ? L.cocokkanRhkDariTeks(det.indikatorText, daftarRhk, det.indikatorGroup) : null;
      det.rhkId = cocok ? cocok.id : null;
    }
  }

  function bacaFormModal(modal, deskripsiHtmlBridge) {
    if (!modal) return null;
    const p = modal.id === "modalUbah" ? "update" : "create";
    const q = (s) => modal.querySelector(`#${p}_${s}`);
    const tglEl = q("tanggal");
    const aktEl = q("aktivitas");
    const deskEl = q("deskripsi");
    const editable = modal.querySelector(".note-editable");
    const selEl = q("indikator");
    const qtyEl = q("kuantitas_output");
    const satEl = q("satuan_output");
    const linkEl = q("link");

    const indikatorValue = selEl?.value || "";
    const optDipilih = selEl?.selectedOptions?.[0] || null;
    const optText = optDipilih?.text || "";
    const s2Text = modal.querySelector(".select2-selection__rendered")?.textContent || "";
    const indikatorText = indikatorValue ? optText || s2Text : "";
    const indikatorGroup = indikatorValue ? bacaOptgroup(optDipilih) : "";
    const dropdownRhk = ekstrakDropdownRhkDariSelect(selEl);
    const deskripsiHtml =
      typeof deskripsiHtmlBridge === "string" && deskripsiHtmlBridge !== ""
        ? deskripsiHtmlBridge
        : editable?.innerHTML || deskEl?.value || "";

    return {
      mode: modal.id === "modalUbah" ? "ubah" : "tambah",
      tanggal: (tglEl?.value || "").trim(),
      namaAktivitas: (aktEl?.value || "").trim(),
      deskripsiHtml,
      deskripsiTeks: L.htmlKeTeks(deskripsiHtml),
      indikatorValue,
      indikatorText: indikatorText.trim(),
      indikatorGroup,
      dropdownRhk,
      kuantitas: qtyEl?.value ?? "",
      satuan: (satEl?.value || "").trim(),
      linkBukti: (linkEl?.value || "").trim(),
    };
  }

  function salinBarisTabel(tabel) {
    if (!tabel) return [];
    return Array.from(tabel.querySelectorAll("tr")).map((tr) => ({
      cells: Array.from(tr.cells).map((td) => {
        let headText = "";
        for (const node of td.childNodes) {
          if (node.nodeType === 1 && node.tagName === "UL") break;
          headText += node.textContent || "";
        }
        return {
          text: td.textContent || "",
          headText,
          liTexts: Array.from(td.querySelectorAll("li")).map((li) => li.textContent || ""),
          links: Array.from(td.querySelectorAll("a[href]")).map((a) => a.href || ""),
          onclick: td.querySelector("[onclick]")?.getAttribute("onclick") || "",
        };
      }),
    }));
  }

  function bacaTabelPortal() {
    const semuaTabel = Array.from(document.querySelectorAll("table"));
    const cariTabelJudul = (pola) =>
      semuaTabel.find((t) => pola.test((t.rows?.[0]?.textContent || "").replace(/\s+/g, " ").trim()));

    const tabelIdentitas =
      cariTabelJudul(/Pegawai\s+yang\s+Dinilai/i) ||
      semuaTabel.find((t) => /Pegawai\s+yang\s+Dinilai/i.test(t.textContent || ""));
    const tabelHasilKerja =
      cariTabelJudul(/^HASIL\s+KERJA/i) ||
      semuaTabel.find((t) => /HASIL\s+KERJA/i.test(t.textContent || "") || /\bA\.\s*Utama\b/i.test(t.textContent || ""));
    const tabelPerilaku = cariTabelJudul(/^PERILAKU\s+KERJA/i);
    const tabelLampiran = cariTabelJudul(/^LAMPIRAN/i);

    const rowsHasil = salinBarisTabel(tabelHasilKerja);
    const tabelRhk = tabelHasilKerja ? L.ekstrakRhkDanRealisasiDariBaris(rowsHasil) : [];

    const identitas = tabelIdentitas ? L.ekstrakIdentitasDariBaris(salinBarisTabel(tabelIdentitas)) : { pegawai: null, pejabatPenilai: null };

    const thnSelect = document.querySelector("#pilih_posisi_tahun");
    const thnVal = thnSelect ? Number(thnSelect.value) : NaN;
    const tahunPortal = !Number.isNaN(thnVal) && thnVal >= 2020 ? thnVal : new Date().getFullYear();

    const durSelect = document.querySelector("#pilih_posisi_durasi");
    const durTeks = durSelect?.selectedOptions?.[0]?.textContent?.replace(/\s+/g, " ").trim() || "";
    const periodePortal = durTeks && !/pilih\s+durasi/i.test(durTeks) ? durTeks : null;
    const judulPortal = judulHalamanPortal();
    const lokasiPortal = location.pathname + location.search;
    const twPortal = L.twDariHalaman(lokasiPortal, judulPortal);
    const tabPortal = L.tabDariHalaman(lokasiPortal, judulPortal);
    const dariHalamanEvaluasi = L.adalahHalamanEvaluasi(lokasiPortal, judulPortal);

    let rencana = null;
    if (tabelHasilKerja) {
      const hasilRencana = L.ekstrakRencanaDariBaris(rowsHasil);
      if (hasilRencana.rhk.length > 0) {
        const perilaku = tabelPerilaku ? L.ekstrakPerilakuDariBaris(salinBarisTabel(tabelPerilaku)) : [];
        const lampiran = tabelLampiran
          ? L.ekstrakLampiranDariBaris(salinBarisTabel(tabelLampiran))
          : { dukunganSumberDaya: [], skemaPertanggungjawaban: [], konsekuensi: [] };
        const pendekatan = L.pendekatanDariHalaman(location.pathname, tabelHasilKerja.textContent || "");
        rencana = {
          tahun: tahunPortal,
          periode: periodePortal,
          pendekatan: hasilRencana.pendekatan || pendekatan,
          dariEvalPeriodik: dariHalamanEvaluasi,
          pegawai: identitas.pegawai,
          pejabatPenilai: identitas.pejabatPenilai,
          rhk: hasilRencana.rhk,
          perilaku,
          lampiran,
        };
      }
    }

    return {
      tabelRhk,
      pegawai: identitas.pegawai,
      pejabatPenilai: identitas.pejabatPenilai,
      tahunPortal,
      periodePortal,
      twPortal,
      tabPortal,
      rencana,
    };
  }

  function tanggalKalenderDom() {
    const el = document.querySelector(".day.active-date[data-date-val], [data-date-val].active");
    return el ? L.normalisasiTanggal(el.getAttribute("data-date-val")) : null;
  }

  let deteksiBerjalan = false;
  async function segarkanDeteksiPortal() {
    if (deteksiBerjalan) return;
    deteksiBerjalan = true;
    try {
      const formSebelumnya = Boolean(keadaan.portal.form);
      const modal = modalTerbuka("#modalUbah") || modalTerbuka("#modalTambah");
      const deskripsiSelector = modal ? `#${modal.id === "modalUbah" ? "update" : "create"}_deskripsi` : null;
      const bridge = await bacaBridge({ deskripsiSelector });
      const form = modal ? bacaFormModal(modal, bridge.deskripsiHtml) : null;
      const tanggalKalender = L.normalisasiTanggal(bridge.activeDate) || tanggalKalenderDom();
      const activeEvents = Array.isArray(bridge.activeEvents) ? bridge.activeEvents : [];
      const allEvents = Array.isArray(bridge.calendarEvents) ? bridge.calendarEvents : [];
      const { tabelRhk, pegawai, pejabatPenilai, tahunPortal, periodePortal, rencana } = bacaTabelPortal();
      const dropdownRhk = form?.dropdownRhk?.length ? form.dropdownRhk : keadaan.portal.dropdownRhk || [];

      keadaan.portal = {
        modalMode: form ? form.mode : null,
        form,
        tanggalKalender,
        activeEvents,
        allEvents,
        tabelRhk,
        dropdownRhk,
        pegawai,
        pejabatPenilai,
        tahunPortal,
        periodePortal,
        rencana,
      };
      if (formSebelumnya && !form) keadaan.modalRhkPilihan = null;

      const tglFokus = L.normalisasiTanggal(form?.tanggal) || tanggalKalender;
      if (tglFokus && keadaan.status === "siap" && !keadaan.imporKalender && !keadaan.konfirmasi && !keadaan.peringatanImpor) {
        const tahunTgl = Number(tglFokus.slice(0, 4));
        const twTgl = L.twDari(tglFokus);
        if (tahunTgl === keadaan.data?.tahun && twTgl !== keadaan.tw && !keadaan.twManual && !keadaan.jendelaBesar) {
          keadaan.tw = twTgl;
          keadaan.targetTanggal = tglFokus;
          await muat(false);
          return;
        }
        const aktifSekarang = logs()[keadaan.idx];
        if (!aktifSekarang || aktifSekarang.tanggal !== tglFokus) {
          const i = L.indeksUntukTanggal(logs(), tglFokus);
          if (i !== -1) keadaan.idx = i;
        }
      }
    } finally {
      deteksiBerjalan = false;
    }
  }

  // ---------- Render Panel ----------
  function perbaruiTitikPemicu() {
    if (!pemicuTitik) return;
    pemicuTitik.hidden = !Boolean(keadaan.portal.form || modalRealisasiTerbuka());
  }

  function gambar() {
    perbaruiTitikPemicu();
    if (!keadaan.panelBuka) return;
    panel.classList.toggle("besar", keadaan.jendelaBesar);
    latarBesar.hidden = !(keadaan.panelBuka && keadaan.jendelaBesar);
    const tombolUkuran =
      keadaan.status === "siap"
        ? `<button type="button" class="jk-btn jk-btn-white jk-btn-xs" data-aksi="toggle-besar" ${tipAttr(keadaan.jendelaBesar ? "Kembali ke panel ringkas" : "Buka Jendela Besar untuk membandingkan data OSDM dan Jejak Kinerja")}>${keadaan.jendelaBesar ? `${IKON_PERKECIL}<span>Perkecil</span>` : `${IKON_PERBESAR}<span>Perbesar</span>`}</button>`
        : "";
    const kepala = `<header class="kepala-panel">
      <div class="kepala-judul">
        ${IKON_LOGO}
        <strong>Jejak Kinerja</strong>
        <span class="jk-tag jk-tag-gray">Tidak resmi</span>
      </div>
      <div class="baris-ketat">
        ${tombolUkuran}
        <button type="button" class="jk-btn jk-btn-hint jk-btn-icon xs" data-aksi="tutup" aria-label="Tutup panel" ${tipAttr("Tutup panel (Alt+S)")}>${IKON_TUTUP}</button>
      </div>
    </header>`;

    let kendaliNav = "";
    let isi = "";
    if (keadaan.status === "memuat") {
      isi = `<div class="skeleton-bungkus" aria-busy="true">
        <span class="sr-only">Memuat data terbaru dari Jejak Kinerja…</span>
        <div class="jk-shimmer skeleton-baris" style="width:60%"></div>
        <div class="jk-shimmer skeleton-kartu"></div>
        <div class="jk-shimmer skeleton-baris" style="width:82%"></div>
      </div>`;
    } else if (keadaan.status === "masuk") {
      isi = `<div class="jk-callout jk-callout-blue">
        <div class="jk-callout-isi">
          <p class="judul">Belum masuk akun</p>
          <p class="teks-sekunder">Masuk dulu lewat ikon ekstensi <strong>Jejak Kinerja</strong> di toolbar browser.</p>
        </div>
      </div>`;
    } else if (keadaan.status === "langganan") {
      isi = `<div class="jk-callout jk-callout-yellow">
        <div class="jk-callout-isi" style="display:flex;flex-direction:column;gap:8px;">
          <div>
            <p class="judul">Akses Ekstensi Paket Kredit</p>
            <p class="teks-sekunder">Ekstensi untuk akun yang sudah membeli paket kredit. Beli Paket Dasar atau Paket Hemat untuk mengaktifkan ekstensi. Anda tetap bisa memakai <strong>Salin Berurutan</strong> di halaman Log Jejak Kinerja.</p>
          </div>
          <div class="baris">
            <button type="button" class="jk-btn jk-btn-blue jk-btn-sm" data-aksi="buka-langganan">Beli paket kredit</button>
            <button type="button" class="jk-btn jk-btn-white jk-btn-sm" data-aksi="buka-log">Buka halaman Log</button>
          </div>
        </div>
      </div>`;
    } else if (keadaan.status === "rencana") {
      isi = gambarBelumAdaRencana();
    } else if (keadaan.status === "galat") {
      isi = `<div class="jk-callout jk-callout-red">
        <div class="jk-callout-isi" style="display:flex;flex-direction:column;gap:8px;">
          <p class="teks-galat">${esc(keadaan.galat)}</p>
          <div class="baris"><button type="button" class="jk-btn jk-btn-white jk-btn-sm" data-aksi="muat-ulang">Coba lagi</button></div>
        </div>
      </div>`;
    } else {
      const siap = gambarSiap();
      kendaliNav = siap.nav;
      isi = siap.isi;
    }

    const infoHtml = keadaan.info
      ? `<div class="toast-status" role="status"><span>${esc(keadaan.info)}</span><button type="button" class="jk-btn jk-btn-hint jk-btn-icon xs" data-aksi="tutup-info" aria-label="Tutup pemberitahuan">${IKON_TUTUP}</button></div>`
      : `<div role="status" aria-live="polite" hidden></div>`;
    const htmlBaru =
      kepala +
      kendaliNav +
      `<div class="badan-panel">${isi}</div>` +
      infoHtml +
      `<footer>Ekstensi hanya membaca dan mengisi formulir. Anda sendiri yang meninjau lalu menekan Simpan di portal.</footer>`;
    if (htmlPanelTerakhir === htmlBaru) return;
    const konteksGulir = `${keadaan.status}|${keadaan.tab}|${keadaan.jendelaBesar}|${keadaan.logFilter}|${Boolean(keadaan.imporKalender)}|${Boolean(keadaan.peringatanImpor)}`;
    const tanggalHariAktif = keadaan.status === "siap" && keadaan.tab === "log" ? logAktif()?.tanggal || "" : "";
    const simpanGulir = konteksGulir === konteksGulirTerakhir;
    const posisiGulir = simpanGulir
      ? {
          badan: panel.querySelector(".badan-panel")?.scrollTop ?? 0,
          daftar: panel.querySelector(".kolom-daftar")?.scrollTop ?? 0,
          impor: panel.querySelector(".daftar-impor")?.scrollTop ?? 0,
          hari: tanggalHariAktif === tanggalHariTerakhir ? panel.querySelector(".daftar-log-hari")?.scrollTop ?? 0 : 0,
        }
      : null;
    sembunyikanTooltip();
    htmlPanelTerakhir = htmlBaru;
    konteksGulirTerakhir = konteksGulir;
    tanggalHariTerakhir = tanggalHariAktif;
    panel.innerHTML = htmlBaru;
    if (posisiGulir) {
      const badan = panel.querySelector(".badan-panel");
      const daftar = panel.querySelector(".kolom-daftar");
      const impor = panel.querySelector(".daftar-impor");
      const hari = panel.querySelector(".daftar-log-hari");
      if (badan) badan.scrollTop = posisiGulir.badan;
      if (daftar) daftar.scrollTop = posisiGulir.daftar;
      if (impor) impor.scrollTop = posisiGulir.impor;
      if (hari) hari.scrollTop = posisiGulir.hari;
    }
  }

  function gambarBelumAdaRencana() {
    if (keadaan.peringatanImpor) return gambarPeringatanImpor();
    const { tabelRhk, tahunPortal } = keadaan.portal;
    const dasar = `<div class="kartu-tanpa-isi"><p class="judul">Rencana SKP belum aktif</p><p class="teks-redup">Belum ada Rencana SKP aktif di Jejak Kinerja.</p></div>`;
    if (!tabelRhk.length) return dasar;
    const utama = tabelRhk.filter((r) => r.jenis === "Utama").length;
    const tambahan = tabelRhk.filter((r) => r.jenis === "Tambahan").length;
    return `${dasar}
      <div class="jk-callout jk-callout-blue">
        <div class="jk-callout-isi" style="display:flex;flex-direction:column;gap:6px;">
          <div class="baris antara"><strong>RHK OSDM terdeteksi</strong><span class="jk-tag jk-tag-blue">${tabelRhk.length} RHK</span></div>
          <p class="teks-sekunder">Tahun ${esc(tahunPortal)}: ${utama} Utama, ${tambahan} Tambahan.</p>
          <div class="baris"><button type="button" class="jk-btn jk-btn-blue jk-btn-sm" data-aksi="impor-rhk" ${keadaan.sedangImpor ? "disabled" : ""}>Impor RHK dari OSDM</button></div>
        </div>
      </div>`;
  }

  function gambarPeringatanImpor() {
    const p = keadaan.peringatanImpor;
    const detailHtml = (p.detail || []).length
      ? `<ul class="daftar-peringatan">${p.detail.map((d) => `<li>${esc(d)}</li>`).join("")}</ul>`
      : "";
    return `<div class="dialog-konfirmasi" role="alertdialog" aria-label="Peringatan Impor">
      <div class="dialog-kepala">
        <span class="dialog-ikon-peringatan" aria-hidden="true">${IKON_PERINGATAN}</span>
        <strong class="judul">Peringatan Impor · ${esc(p.judul)}</strong>
      </div>
      <p class="teks-sekunder">${esc(p.pesan)}</p>
      ${detailHtml}
      <div class="baris" style="justify-content:flex-end;">
        <button type="button" class="jk-btn jk-btn-white jk-btn-sm" data-aksi="konfirmasi-impor-batal" ${keadaan.sedangImpor ? "disabled" : ""}>Batal</button>
        <button type="button" class="jk-btn jk-btn-blue jk-btn-sm" data-aksi="konfirmasi-impor-ya" ${keadaan.sedangImpor ? "disabled" : ""}>
          ${keadaan.sedangImpor ? (keadaan.progresImpor ? `Mengimpor ${keadaan.progresImpor.selesai}/${keadaan.progresImpor.total}…` : "Mengimpor…") : esc(p.labelYa || "Ya, Lanjutkan Impor")}
        </button>
      </div>
    </div>`;
  }

  function calloutBelumAdaRencana(d) {
    const adaRencanaPortal = Boolean(keadaan.portal.rencana?.rhk?.length);
    return `<div class="jk-callout jk-callout-blue">
      <div class="jk-callout-isi" style="display:flex;flex-direction:column;gap:8px;">
        <div>
          <p class="judul">Rencana SKP ${esc(d.tahun)} belum aktif</p>
          <p class="teks-sekunder">Belum ada Rencana SKP tahun ${esc(d.tahun)} di Jejak Kinerja.${adaRencanaPortal ? ` Terbaca ${keadaan.portal.rencana.rhk.length} RHK dari OSDM yang siap diimpor.` : " Buka halaman Rencana SKP di OSDM atau impor RHK dari tab Rencana."}</p>
        </div>
        <div class="baris">
          <button type="button" class="jk-btn jk-btn-blue jk-btn-sm" data-aksi="tab" data-tab="rencana">Buka tab Rencana</button>
          ${adaRencanaPortal ? `<button type="button" class="jk-btn jk-btn-white jk-btn-sm" data-aksi="rencana-impor-penuh" ${keadaan.sedangImpor ? "disabled" : ""}>Impor Rencana ${esc(d.tahun)}</button>` : ""}
        </div>
      </div>
    </div>`;
  }

  function gambarSiap() {
    if (keadaan.peringatanImpor) return { nav: "", isi: gambarPeringatanImpor() };
    const d = keadaan.data;
    const opsiPeriode = ["TW1", "TW2", "TW3", "TW4", "Tahunan"]
      .map(
        (t) =>
          `<button type="button" class="opsi-periode" role="option" aria-selected="${t === d.tw}" data-aksi="pilih-periode" data-tw="${esc(t)}"><span>${esc(t)} ${esc(d.tahun)}</span>${t === d.tw ? '<span aria-hidden="true">✓</span>' : ""}</button>`,
      )
      .join("");
    const nav = `<div class="bilah-kendali">
      <div class="jk-tabs" role="tablist">
        <button type="button" class="jk-tab" role="tab" aria-selected="${keadaan.tab === "rencana"}" data-aksi="tab" data-tab="rencana">Rencana</button>
        <button type="button" class="jk-tab" role="tab" aria-selected="${keadaan.tab === "log"}" data-aksi="tab" data-tab="log">Log harian</button>
        <button type="button" class="jk-tab" role="tab" aria-selected="${keadaan.tab === "realisasi"}" data-aksi="tab" data-tab="realisasi">Realisasi</button>
      </div>
      <div class="kendali-kanan">
        <div class="pilih-periode">
          <button type="button" class="tombol-periode" data-aksi="toggle-periode" aria-label="Pilih periode" aria-haspopup="listbox" aria-expanded="${keadaan.periodeBuka}">
            <span>${esc(d.tw)} ${esc(d.tahun)}</span>
            <svg class="ikon-panah-periode" viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>
          </button>
          ${keadaan.periodeBuka ? `<div class="menu-periode" role="listbox" aria-label="Daftar periode">${opsiPeriode}</div>` : ""}
        </div>
        <button type="button" class="jk-btn jk-btn-white jk-btn-xs ${keadaan.jendelaBesar ? "" : "jk-btn-icon xs"}" data-aksi="muat-ulang" aria-label="Muat Data" ${tipAttr("Muat ulang data terbaru dari server Jejak Kinerja (tidak mengubah data portal)")}>${IKON_SINKRON}${keadaan.jendelaBesar ? "<span>Muat Data</span>" : ""}</button>
      </div>
    </div>`;
    let isi = "";
    if (keadaan.tab === "rencana") {
      isi = keadaan.jendelaBesar ? gambarBesarRencana(d) : gambarRencana(d);
    } else if (!d.rencanaAktif) {
      isi = calloutBelumAdaRencana(d);
    } else if (keadaan.tab === "log") {
      isi = keadaan.jendelaBesar ? gambarBesarLog(d) : gambarLog();
    } else {
      isi = keadaan.jendelaBesar ? gambarBesarRealisasi(d) : gambarRealisasi();
    }
    return { nav, isi };
  }

  function cariEventKalenderUntukLog(l) {
    if (!l) return null;
    const semuaEv = L.saringEventKalender(keadaan.portal.allEvents, logs());
    if (l.id) {
      const tepat = semuaEv.find((ev) => ev.duplikatId === l.id);
      if (tepat) return tepat;
    }
    return semuaEv.find((ev) => ev.tanggal === l.tanggal && L.normal(ev.namaAktivitas) === L.normal(l.namaAktivitas)) || null;
  }

  function gabungEventKalenderDenganCache(e) {
    const det = e?.portalId ? keadaan.detailPortalCache[e.portalId] : null;
    if (!det) return e;
    return {
      ...e,
      tanggal: det.tanggal || e.tanggal,
      namaAktivitas: det.namaAktivitas || e.namaAktivitas,
      deskripsi: det.deskripsiTeks || e.deskripsi,
      deskripsiHtml: det.deskripsiHtml || "",
      indikatorValue: det.indikatorValue || "",
      indikatorText: det.indikatorText || "",
      indikatorGroup: det.indikatorGroup || "",
      rhkId: det.rhkId || null,
      kuantitas: det.kuantitas ?? "",
      satuan: det.satuan || "",
      linkBukti: det.linkBukti || "",
      adaDetail: true,
    };
  }

  function konteksBandingAktif() {
    const { modalMode, form } = keadaan.portal;
    const t = keadaan.bandingTarget;
    if (!t) {
      if (form && (modalMode === "ubah" || (modalMode === "tambah" && form.namaAktivitas))) {
        const tgl = L.normalisasiTanggal(form.tanggal) || form.tanggal;
        const cocok = tgl ? L.cariDuplikatLog(tgl, form.namaAktivitas, logs()) : null;
        return { judulSumber: "Formulir Portal Terbuka", osdm: form, jk: cocok, portalId: null, terpotong: false };
      }
      const l = logAktif();
      if (l) {
        const ev = cariEventKalenderUntukLog(l);
        const det = ev ? gabungEventKalenderDenganCache(ev) : null;
        return {
          judulSumber: `Log Jejak Kinerja · ${l.tanggal}`,
          osdm: det,
          jk: l,
          portalId: ev?.portalId || null,
          terpotong: Boolean(det && !det.adaDetail && L.idLogKerjaDariEvent(det.portalId) && L.indikasiTerpotongKalender(det.deskripsi)),
        };
      }
      return { judulSumber: "Belum ada item terpilih", osdm: null, jk: null, portalId: null, terpotong: false };
    }
    if (t.jenis === "modal" && form) {
      const tgl = L.normalisasiTanggal(form.tanggal) || form.tanggal;
      const cocok = tgl ? L.cariDuplikatLog(tgl, form.namaAktivitas, logs()) : null;
      return { judulSumber: "Formulir Portal Terbuka", osdm: form, jk: cocok, portalId: null, terpotong: false };
    }
    if (t.jenis === "log") {
      const l = logs().find((x) => x.id === t.id) || logAktif();
      const ev = l ? cariEventKalenderUntukLog(l) : null;
      const det = ev ? gabungEventKalenderDenganCache(ev) : null;
      return {
        judulSumber: l ? `Log Jejak Kinerja · ${l.tanggal}` : "Log tidak ditemukan",
        osdm: det,
        jk: l || null,
        portalId: ev?.portalId || null,
        terpotong: Boolean(det && !det.adaDetail && L.idLogKerjaDariEvent(det.portalId) && L.indikasiTerpotongKalender(det.deskripsi)),
      };
    }
    const semuaEv = L.saringEventKalender(keadaan.portal.allEvents, logRingkas());
    const ev = semuaEv.find((x) => x.portalId === t.portalId) || null;
    const det = ev ? gabungEventKalenderDenganCache(ev) : null;
    const cocok = ev?.duplikatId ? logRingkas().find((x) => x.id === ev.duplikatId) || null : null;
    return {
      judulSumber: det ? `Kalender OSDM · ${det.tanggal}` : "Catatan Kalender",
      osdm: det,
      jk: cocok,
      portalId: det?.portalId || null,
      terpotong: Boolean(det && !det.adaDetail && L.idLogKerjaDariEvent(det.portalId) && L.indikasiTerpotongKalender(det.deskripsi)),
    };
  }

  function gambarBesarLog(d) {
    if (keadaan.imporKalender) return gambarBesarImporKalender(d);

    const { modalMode, form, allEvents } = keadaan.portal;
    const daftarJk = logs();
    const eventsTwMentah = allEvents.filter((ev) => {
      const tgl = L.normalisasiTanggal(ev?.date);
      return Boolean(tgl && (d.tw === "Tahunan" || L.twDari(tgl) === d.tw) && tgl.startsWith(String(d.tahun)));
    });
    const evTw = L.saringEventKalender(eventsTwMentah, logRingkas());
    const evBelumDiJk = evTw.filter((ev) => !ev.sudahAda);
    const jkBelumDiPortal = daftarJk.filter((l) => !l.diinputPortalAt);
    const totalBelumSinkron = evBelumDiJk.length + jkBelumDiPortal.length;
    const kerjaBelumDetail = evTw.filter((e) => L.idLogKerjaDariEvent(e.portalId) && !keadaan.detailPortalCache[e.portalId]);
    const aktif = konteksBandingAktif(d);

    const listModal =
      form && (modalMode === "ubah" || modalMode === "tambah")
        ? `<button type="button" class="item-sumber ${keadaan.bandingTarget?.jenis === "modal" || (!keadaan.bandingTarget && form.namaAktivitas) ? "aktif" : ""}" data-aksi="banding-pilih" data-jenis="modal">
            <div class="baris antara"><strong>Formulir Portal</strong><span class="jk-tag jk-tag-blue">Terbuka</span></div>
            <div class="judul-kecil potong-satu">${esc(form.namaAktivitas || "(Formulir kosong)")}</div>
          </button>`
        : "";

    const renderItemJk = (l) => {
      const dipilih =
        (keadaan.bandingTarget?.jenis === "log" && keadaan.bandingTarget.id === l.id) ||
        (!keadaan.bandingTarget && !form?.namaAktivitas && logAktif()?.id === l.id);
      return `<button type="button" class="item-sumber ${dipilih ? "aktif" : ""}" data-aksi="banding-pilih" data-jenis="log" data-id="${esc(l.id)}">
        <div class="baris antara"><span class="teks-redup">${esc(l.tanggal)}</span>
          ${l.diinputPortalAt ? `<span class="jk-tag jk-tag-green">Di portal</span>` : `<span class="jk-tag jk-tag-gray">Belum</span>`}
        </div>
        <div class="judul-kecil potong-satu">${esc(l.namaAktivitas)}</div>
      </button>`;
    };

    const renderItemKal = (ev) => {
      const dEv = gabungEventKalenderDenganCache(ev);
      const dipilih = keadaan.bandingTarget?.jenis === "kalender" && keadaan.bandingTarget.portalId === ev.portalId;
      const idKerja = L.idLogKerjaDariEvent(ev.portalId);
      const badgeDetail = dEv.adaDetail
        ? `<span class="jk-tag jk-tag-green">Utuh</span>`
        : idKerja && L.indikasiTerpotongKalender(ev.deskripsi)
          ? `<span class="jk-tag jk-tag-yellow">Terpotong</span>`
          : "";
      const badgeSinkron = !ev.sudahAda ? `<span class="jk-tag jk-tag-blue">Belum di JK</span>` : "";
      return `<button type="button" class="item-sumber ${dipilih ? "aktif" : ""}" data-aksi="banding-pilih" data-jenis="kalender" data-portal-id="${esc(ev.portalId)}">
        <div class="baris antara"><span class="teks-redup">${esc(ev.tanggal)}</span><span class="baris-ketat">${badgeSinkron}${badgeDetail}</span></div>
        <div class="judul-kecil potong-satu">${esc(ev.namaAktivitas)}</div>
      </button>`;
    };

    const listJk = daftarJk.length
      ? daftarJk.map(renderItemJk).join("")
      : `<p class="teks-redup" style="padding:4px 6px;">Belum ada log tersimpan di ${esc(d.tw)}.</p>`;

    const listKal = evTw.length
      ? evTw.map(renderItemKal).join("")
      : `<p class="teks-redup" style="padding:4px 6px;">Belum ada catatan kalender ${esc(d.tw)} terbaca.</p>`;

    const blokBelumDiJk = evBelumDiJk.length
      ? `<p class="judul-kolom">Belum di Jejak Kinerja (${evBelumDiJk.length})</p>${evBelumDiJk.map(renderItemKal).join("")}`
      : "";
    const blokBelumDiPortal = jkBelumDiPortal.length
      ? `<p class="judul-kolom">Belum di Portal (${jkBelumDiPortal.length})</p>${jkBelumDiPortal.map(renderItemJk).join("")}`
      : "";
    const isiDaftarKiri =
      keadaan.logFilter === "belum"
        ? totalBelumSinkron
          ? `${listModal}${blokBelumDiJk}${blokBelumDiPortal}`
          : `${listModal}<p class="teks-redup" style="padding:8px 6px;">Semua log pada triwulan ini sudah sinkron antara OSDM dan Jejak Kinerja.</p>`
        : `${listModal}${blokBelumDiJk}<p class="judul-kolom">Log Jejak Kinerja (${daftarJk.length})</p>${listJk}<p class="judul-kolom">Kalender OSDM (${evTw.length})</p>${listKal}`;

    const rincian = L.rincianBandingLog(aktif.jk, aktif.osdm, d.rhk);
    const { opsi } = aktif.osdm ? pilihanRhkImporModal(aktif.osdm, d) : { opsi: "" };
    const sinkronDrop = L.ringkasSinkronDropdownRhk(keadaan.portal.dropdownRhk, d.rhk);
    const labelSinkronDrop = [
      sinkronDrop.rhkBaru ? `${sinkronDrop.rhkBaru} RHK baru` : "",
      sinkronDrop.totalOutputBaru ? `${sinkronDrop.totalOutputBaru} output` : "",
    ]
      .filter(Boolean)
      .join(", ");
    const tabelKolom = rincian
      .map((row) => {
        const dicentang = Boolean(keadaan.kolomDipilih[row.field]);
        const kelasBeda = row.berbeda ? "baris-beda" : "";
        const osdmSel =
          row.field === "deskripsi"
            ? `<div class="teks-penuh">${esc(row.osdm || "(kosong)")}</div><span class="teks-redup">${row.osdm.length} karakter</span>`
            : esc(row.osdm || "(kosong)");
        const rhkBelumAdaDb = Boolean(
          row.field === "rhkId" && aktif.osdm?.indikatorGroup && !L.cocokkanRhkRealisasi(aktif.osdm.indikatorGroup, d.rhk),
        );
        const tombolTambahRhk = rhkBelumAdaDb
          ? `<div style="margin-top:6px;"><button type="button" class="jk-btn jk-btn-white jk-btn-xs" data-aksi="tambah-rhk-dropdown-satu" data-rhk-title="${esc(aktif.osdm.indikatorGroup)}" ${keadaan.sedangImpor ? "disabled" : ""}>Tambah RHK &amp; Output ke Jejak Kinerja</button></div>`
          : "";
        const jkSel =
          row.field === "rhkId" && aktif.osdm
            ? `${aktif.jk ? `<div class="teks-redup" style="margin-bottom:4px;">Tersimpan saat ini: ${esc(row.jk || "(kosong)")}</div>` : ""}<select class="jk-select" data-aksi="impor-modal-rhk">${opsi}</select>${tombolTambahRhk}`
            : row.field === "deskripsi"
              ? `<div class="teks-penuh">${esc(row.jk || "(kosong)")}</div><span class="teks-redup">${row.jk.length} karakter</span>`
              : esc(row.jk || "(kosong)");
        return `<tr class="${kelasBeda}">
          <td class="kol-pilih">
            <label class="centang-kolom">
              <input type="checkbox" data-aksi="toggle-kolom" data-field="${esc(row.field)}" ${dicentang ? "checked" : ""}>
              <span>${esc(row.label)}</span>
            </label>
            ${row.berbeda ? `<span class="jk-tag jk-tag-yellow">Beda</span>` : ""}
          </td>
          <td class="kol-nilai">${osdmSel}</td>
          <td class="kol-nilai">${jkSel}</td>
        </tr>`;
      })
      .join("");

    const idKerjaAktif = aktif.portalId ? L.idLogKerjaDariEvent(aktif.portalId) : null;
    const peringatanTerpotong =
      aktif.terpotong && idKerjaAktif
        ? `<div class="jk-callout jk-callout-yellow">
            <div class="jk-callout-isi baris antara">
              <span><strong>Teks kalender OSDM terpotong</strong> dan kolom SKP, kuantitas, satuan, serta tautan belum terbawa di kalender.</span>
              <button type="button" class="jk-btn jk-btn-white jk-btn-xs" data-aksi="ambil-detail-satu" data-portal-id="${esc(aktif.portalId)}" ${tipAttr("Baca deskripsi lengkap, SKP, kuantitas, satuan, dan tautan bukti dari formulir log OSDM ini", keadaan.sedangAmbilDetail)} ${keadaan.sedangAmbilDetail ? "disabled" : ""}>
                ${keadaan.sedangAmbilDetail ? "Mengambil…" : "Ambil detail utuh OSDM"}
              </button>
            </div>
          </div>`
        : "";

    return `<div class="toolbar-besar">
      <div class="baris-ketat">
        <label class="baris-ketat teks-sekunder">Filter
          <select class="jk-select" data-aksi="log-filter">
            <option value="semua" ${keadaan.logFilter === "semua" ? "selected" : ""}>Semua</option>
            <option value="belum" ${keadaan.logFilter === "belum" ? "selected" : ""}>Belum sinkron (${totalBelumSinkron})</option>
          </select>
        </label>
        <button type="button" class="jk-btn jk-btn-white jk-btn-xs" data-aksi="pindai-kalender" ${tipAttr("Pilih banyak catatan dari kalender OSDM sekaligus untuk disimpan ke Jejak Kinerja", !allEvents.length)} ${!allEvents.length ? "disabled" : ""}>Impor Massal Kalender OSDM</button>
        ${kerjaBelumDetail.length ? `<button type="button" class="jk-btn jk-btn-blue jk-btn-xs" data-aksi="ambil-detail-semua" ${tipAttr("Baca deskripsi lengkap, SKP, kuantitas, satuan, dan tautan bukti dari formulir tiap log OSDM", keadaan.sedangAmbilDetail)} ${keadaan.sedangAmbilDetail ? "disabled" : ""}>${keadaan.sedangAmbilDetail ? `Mengambil ${keadaan.progresDetail.selesai}/${keadaan.progresDetail.total}…` : `Ambil detail utuh ${kerjaBelumDetail.length} log OSDM`}</button>` : ""}
        ${sinkronDrop.kandidatGabung.length ? `<button type="button" class="jk-btn jk-btn-white jk-btn-xs" data-aksi="sinkron-rhk-dropdown" ${tipAttr("Tambahkan RHK atau Output SKP dari dropdown OSDM yang belum ada di Jejak Kinerja", keadaan.sedangImpor)} ${keadaan.sedangImpor ? "disabled" : ""}>Sinkronkan RHK &amp; Output OSDM (${esc(labelSinkronDrop || `${sinkronDrop.kandidatGabung.length} item`)})</button>` : ""}
      </div>
      <span class="teks-redup">Centang kolom yang ingin dipindahkan antar OSDM dan Jejak Kinerja.</span>
    </div>
    <div class="tata-besar">
      <aside class="kolom-daftar">
        ${isiDaftarKiri}
      </aside>
      <div class="kolom-banding">
        <div class="baris antara">
          <strong class="judul">${esc(aktif.judulSumber)}</strong>
          <div class="baris-ketat">
            ${idKerjaAktif && !aktif.osdm?.adaDetail ? `<button type="button" class="jk-btn jk-btn-white jk-btn-xs" data-aksi="ambil-detail-satu" data-portal-id="${esc(aktif.portalId)}" ${tipAttr("Baca deskripsi lengkap, SKP, kuantitas, satuan, dan tautan bukti dari formulir log OSDM ini", keadaan.sedangAmbilDetail)} ${keadaan.sedangAmbilDetail ? "disabled" : ""}>Ambil detail OSDM</button>` : ""}
            <button type="button" class="jk-btn jk-btn-hint jk-btn-xs" data-aksi="kolom-semua" ${tipAttr("Centang seluruh 8 kolom perbandingan")}>Pilih semua</button>
            <button type="button" class="jk-btn jk-btn-hint jk-btn-xs" data-aksi="kolom-beda" ${tipAttr("Centang hanya kolom yang isinya berbeda antara OSDM dan Jejak Kinerja")}>Hanya beda</button>
          </div>
        </div>
        ${peringatanTerpotong}
        <div class="tabel-bungkus">
          <table class="tabel-banding">
            <thead>
              <tr>
                <th>Kolom &amp; Pilihan</th>
                <th>Portal OSDM</th>
                <th>Jejak Kinerja</th>
              </tr>
            </thead>
            <tbody>${tabelKolom}</tbody>
          </table>
        </div>
        <div class="baris antara aksi-besar-bawah">
          <button type="button" class="jk-btn jk-btn-blue jk-btn-sm" data-aksi="banding-ke-db" ${tipAttr("Simpan kolom tercentang dari OSDM ke database Jejak Kinerja", !aktif.osdm || keadaan.sedangImpor)} ${!aktif.osdm || keadaan.sedangImpor ? "disabled" : ""}>
            ${aktif.jk ? "Perbarui di Jejak Kinerja" : "Impor pilihan ke Jejak Kinerja"}
          </button>
          <button type="button" class="jk-btn jk-btn-white jk-btn-sm" data-aksi="banding-ke-osdm" ${tipAttr("Salin kolom tercentang dari Jejak Kinerja ke formulir modal OSDM", !aktif.jk)} ${!aktif.jk ? "disabled" : ""}>
            Isi pilihan ke Formulir OSDM
          </button>
        </div>
      </div>
    </div>`;
  }

  function gambarBesarImporKalender(d) {
    const p = keadaan.imporKalender;
    const entriPenuh = p.entri.map((e) => gabungEventKalenderDenganCache(e));
    const bulanOpsi = [
      `<option value="" ${p.bulan === "" ? "selected" : ""}>Semua bulan</option>`,
      ...["01", "02", "03", "04", "05", "06", "07", "08", "09", "10", "11", "12"].map(
        (b) => `<option value="${b}" ${p.bulan === b ? "selected" : ""}>Bulan ${b}</option>`,
      ),
    ].join("");
    const rhkOpsi = [
      `<option value="" ${p.defaultRhkId === "" ? "selected" : ""}>Biarkan Menunggu RHK (/log/petakan)</option>`,
      ...d.rhk.map((r) => `<option value="${esc(r.id)}" ${p.defaultRhkId === r.id ? "selected" : ""}>${esc(r.code)} · ${esc(r.shortTitle || r.title)}</option>`),
    ].join("");

    const baru = entriPenuh.filter((e) => !e.sudahAda).length;
    const terpilih = entriPenuh.filter((e) => e.terpilih);
    const semuaTerpilih = entriPenuh.length > 0 && terpilih.length === entriPenuh.length;
    const belumDetail = terpilih.filter((e) => !e.adaDetail && L.idLogKerjaDariEvent(e.portalId));
    const aktifKey = p.aktifKey || entriPenuh[0]?.portalId || null;
    const itemAktif = entriPenuh.find((e) => e.portalId === aktifKey) || entriPenuh[0] || null;

    const daftarHtml = entriPenuh.length
      ? entriPenuh
          .map((e, idx) => {
            const fokus = itemAktif && itemAktif.portalId === e.portalId;
            const idKerja = L.idLogKerjaDariEvent(e.portalId);
            const terpotong = !e.adaDetail && idKerja && L.indikasiTerpotongKalender(e.deskripsi);
            return `<div class="item-impor-besar ${fokus ? "aktif" : ""} ${e.sudahAda ? "duplikat" : ""}" data-aksi="impor-fokus" data-portal-id="${esc(e.portalId)}">
              <input type="checkbox" data-aksi="pilih-impor" data-idx="${idx}" ${e.terpilih ? "checked" : ""}>
              <div class="daftar-info">
                <div class="baris-ketat">
                  <strong style="font-size:12px;">${esc(e.tanggal)}</strong>
                  ${e.isHoliday ? `<span class="jk-tag jk-tag-gray">Libur</span>` : ""}
                  ${e.adaDetail ? `<span class="jk-tag jk-tag-green">Utuh</span>` : terpotong ? `<span class="jk-tag jk-tag-yellow">Terpotong</span>` : ""}
                  ${e.sudahAda ? `<span class="jk-tag jk-tag-green">Sudah ada</span>` : `<span class="jk-tag jk-tag-blue">Baru</span>`}
                </div>
                <div class="judul-kecil potong-satu">${esc(e.namaAktivitas)}</div>
              </div>
            </div>`;
          })
          .join("")
      : `<p class="teks-redup" style="padding:4px 6px;">Tidak ada log kalender pada filter bulan ini.</p>`;

    const detailPanel = itemAktif
      ? (() => {
          const rhkItem =
            itemAktif.customRhkId !== null && itemAktif.customRhkId !== undefined
              ? itemAktif.customRhkId
              : itemAktif.rhkId || p.defaultRhkId || "";
          const rhkOpsiItem = [
            `<option value="" ${rhkItem === "" ? "selected" : ""}>Ikuti RHK bawaan / Menunggu RHK</option>`,
            ...d.rhk.map((r) => `<option value="${esc(r.id)}" ${rhkItem === r.id ? "selected" : ""}>${esc(r.code)} · ${esc(r.shortTitle || r.title)}</option>`),
          ].join("");
          const idKerja = L.idLogKerjaDariEvent(itemAktif.portalId);
          return `<div class="kartu-log-aktif">
            <div class="baris antara">
              <strong class="judul">${esc(itemAktif.tanggal)} · ${esc(itemAktif.namaAktivitas)}</strong>
              ${idKerja && !itemAktif.adaDetail ? `<button type="button" class="jk-btn jk-btn-white jk-btn-xs" data-aksi="ambil-detail-satu" data-portal-id="${esc(itemAktif.portalId)}" ${tipAttr("Baca deskripsi lengkap, SKP, kuantitas, satuan, dan tautan bukti dari formulir log OSDM ini", keadaan.sedangAmbilDetail)} ${keadaan.sedangAmbilDetail ? "disabled" : ""}>Ambil detail utuh</button>` : ""}
            </div>
            ${!itemAktif.adaDetail && idKerja && L.indikasiTerpotongKalender(itemAktif.deskripsi) ? `<span class="jk-tag jk-tag-yellow" style="align-self:flex-start;">Cuplikan kalender · klik Ambil detail utuh untuk teks lengkap + SKP</span>` : ""}
            <p class="judul-kolom" style="margin:2px 0 0;">Deskripsi Lengkap (${itemAktif.deskripsi.length} karakter)</p>
            <div class="teks-penuh kotak-teks">${esc(itemAktif.deskripsi)}</div>
            <div class="filter-grid">
              <div class="label-isian">
                <span>SKP / RHK (${itemAktif.indikatorText ? "terbaca dari OSDM" : "pilih manual"})</span>
                ${itemAktif.indikatorText ? `<span class="teks-redup">${esc(itemAktif.indikatorText)}</span>` : ""}
                <select class="jk-select" data-aksi="rhk-impor-baris" data-portal-id="${esc(itemAktif.portalId)}">${rhkOpsiItem}</select>
              </div>
              <div class="label-isian">
                <span>Kuantitas, Satuan &amp; Link</span>
                <span class="strip-nilai">${itemAktif.kuantitas ? `${esc(itemAktif.kuantitas)} ${esc(itemAktif.satuan || "")}` : "Bawaan: 1 Kegiatan"}</span>
                <span class="teks-redup potong-satu" ${itemAktif.linkBukti ? tipAttr(itemAktif.linkBukti) : ""}>${esc(itemAktif.linkBukti || "(tanpa link di OSDM)")}</span>
              </div>
            </div>
          </div>`;
        })()
      : `<div class="kartu-tanpa-isi"><p class="teks-redup">Pilih salah satu baris kalender di kiri untuk melihat detailnya.</p></div>`;

    return `<div class="toolbar-besar" style="flex-direction:column;align-items:stretch;">
      <div class="baris antara">
        <strong class="judul-blok">Impor dari Kalender OSDM</strong>
        <button type="button" class="jk-btn jk-btn-white jk-btn-xs" data-aksi="tutup-impor-kalender">Kembali ke Perbandingan</button>
      </div>
      <div class="filter-grid">
        <label>Filter bulan <select class="jk-select" data-aksi="bulan-impor">${bulanOpsi}</select></label>
        <label>RHK bawaan <select class="jk-select" data-aksi="rhk-impor-kalender">${rhkOpsi}</select></label>
      </div>
      <div class="baris antara">
        <div class="baris-ketat">
          <button type="button" class="jk-btn ${baru > 0 ? "jk-btn-white" : "jk-btn-hint"} jk-btn-xs" data-aksi="impor-pilih-baru" ${tipAttr("Centang hanya log kalender yang belum tersimpan di Jejak Kinerja", baru === 0)} ${baru === 0 ? "disabled" : ""}>Pilih baru</button>
          <button type="button" class="jk-btn ${entriPenuh.length > 0 && !semuaTerpilih ? "jk-btn-white" : "jk-btn-hint"} jk-btn-xs" data-aksi="impor-pilih-semua" ${tipAttr("Centang seluruh log pada daftar bulan ini", entriPenuh.length === 0 || semuaTerpilih)} ${entriPenuh.length === 0 || semuaTerpilih ? "disabled" : ""}>Pilih semua</button>
          <button type="button" class="jk-btn ${terpilih.length > 0 ? "jk-btn-white" : "jk-btn-hint"} jk-btn-xs" data-aksi="impor-kosongkan" ${tipAttr("Batalkan semua centangan log", terpilih.length === 0)} ${terpilih.length === 0 ? "disabled" : ""}>Batal pilih semua</button>
          ${belumDetail.length ? `<button type="button" class="jk-btn jk-btn-blue jk-btn-xs" data-aksi="ambil-detail-kalender" ${tipAttr("Baca deskripsi lengkap, SKP, kuantitas, satuan, dan tautan bukti dari formulir tiap log OSDM yang dicentang", keadaan.sedangAmbilDetail)} ${keadaan.sedangAmbilDetail ? "disabled" : ""}>${keadaan.sedangAmbilDetail ? `Mengambil ${keadaan.progresDetail.selesai}/${keadaan.progresDetail.total}…` : `Ambil detail utuh (${belumDetail.length} terpilih)`}</button>` : ""}
        </div>
        <span class="teks-redup">${terpilih.length} dari ${entriPenuh.length} terpilih</span>
      </div>
    </div>
    <div class="tata-besar">
      <aside class="kolom-daftar">${daftarHtml}</aside>
      <div class="kolom-banding">
        ${detailPanel}
        <div class="baris antara aksi-besar-bawah">
          <span class="teks-redup">${belumDetail.length ? `${belumDetail.length} entri terpilih masih memakai cuplikan kalender.` : "Semua entri terpilih siap diimpor."}</span>
          <button type="button" class="jk-btn jk-btn-blue jk-btn-sm" data-aksi="simpan-impor-kalender" ${tipAttr("Simpan seluruh log yang dicentang ke database Jejak Kinerja", terpilih.length === 0 || keadaan.sedangImpor)} ${terpilih.length === 0 || keadaan.sedangImpor ? "disabled" : ""}>
            ${keadaan.sedangImpor ? "Mengimpor…" : `Impor ${terpilih.length} log terpilih`}
          </button>
        </div>
      </div>
    </div>`;
  }

  function pilihanKolomRealisasi(rhkKey) {
    return keadaan.realKolom[rhkKey] || { teks: true, linkBukti: true };
  }

  function kunciRealDetail(hasilKerjaId) {
    return `${location.pathname}|${hasilKerjaId}`;
  }

  function gabungRealisasiDenganDetail(item) {
    const det = item.hasilKerjaId ? keadaan.realDetailCache[kunciRealDetail(item.hasilKerjaId)] : null;
    if (!det) return item;
    const teksPortal = det.teksRaw !== undefined ? det.teksRaw : item.teksPortal;
    const linkPortal = det.linkBukti !== undefined ? det.linkBukti : item.linkPortal;
    const teksSama = Boolean(teksPortal && item.teksDb && L.normal(teksPortal) === L.normal(item.teksDb));
    const status = teksPortal && item.teksDb ? (teksSama ? "sesuai" : "beda") : teksPortal ? "hanyaPortal" : item.teksDb ? "hanyaDb" : "kosong";
    return {
      ...item,
      teksPortal,
      linkPortal,
      status,
      bedaLink: Boolean(linkPortal && item.linkDb ? linkPortal !== item.linkDb : linkPortal || item.linkDb),
      adaDetailRaw: true,
    };
  }

  function gambarBesarRealisasi(d) {
    const { tabelRhk } = keadaan.portal;
    const resSinkron = L.statusSinkronRealisasi({ portalItems: tabelRhk, daftarRhk: d.rhk, realisasiDb: d.realisasi });
    const semua = resSinkron.items.map(gabungRealisasiDenganDetail);
    const perluDetail = semua.filter((x) => x.hasilKerjaId && !keadaan.realDetailCache[kunciRealDetail(x.hasilKerjaId)]);
    const belumAdaDb = tabelRhk.filter((p) => !L.cocokkanRhkRealisasi(p.title, d.rhk));

    const tersaring = semua.filter((x) => {
      if (keadaan.realFilter === "perlu") return x.status !== "sesuai" || x.bedaLink;
      if (keadaan.realFilter === "hanyaPortal") return x.status === "hanyaPortal";
      if (keadaan.realFilter === "hanyaDb") return x.status === "hanyaDb";
      return true;
    });

    const barisHtml = tersaring.length
      ? tersaring
          .map((item, idx) => {
            const key = item.rhkId || `portal-${idx}`;
            const kol = pilihanKolomRealisasi(key);
            const labelRhk = item.rhkCode || item.portalCode || "-";
            const lencanaStatus =
              item.status === "sesuai"
                ? `<span class="jk-tag jk-tag-green">✓ Sesuai</span>`
                : item.status === "beda"
                  ? `<span class="jk-tag jk-tag-yellow">Beda</span>`
                  : item.status === "hanyaPortal"
                    ? `<span class="jk-tag jk-tag-blue">Hanya OSDM</span>`
                    : item.status === "hanyaDb"
                      ? `<span class="jk-tag jk-tag-blue">Hanya Jejak Kinerja</span>`
                      : `<span class="jk-tag jk-tag-gray">Kosong</span>`;
            const bisaKeDb = Boolean(item.rhkId && ((kol.teks && item.teksPortal) || (kol.linkBukti && item.linkPortal)));
            const bisaKeOsdm = Boolean(item.rhkId && item.hasilKerjaId && ((kol.teks && item.teksDb) || (kol.linkBukti && item.linkDb)));
            const tombolAksiBaris = !item.rhkId
              ? `<button type="button" class="jk-btn jk-btn-blue jk-btn-xs" data-aksi="tambah-rhk-satuan" data-portal-code="${esc(item.portalCode || "")}" ${tipAttr("Tambahkan RHK OSDM ini ke Rencana SKP Jejak Kinerja", keadaan.sedangImpor)} ${keadaan.sedangImpor ? "disabled" : ""}>Tambah RHK ke Jejak Kinerja</button>`
              : `<button type="button" class="jk-btn jk-btn-blue jk-btn-xs" data-aksi="real-besar-ke-db" data-key="${esc(key)}" ${tipAttr("Simpan bidang yang dicentang untuk RHK ini dari OSDM ke Jejak Kinerja", !bisaKeDb || keadaan.sedangImpor)} ${!bisaKeDb || keadaan.sedangImpor ? "disabled" : ""}>Simpan ke Jejak Kinerja</button>
                 <button type="button" class="jk-btn jk-btn-white jk-btn-xs" data-aksi="real-besar-ke-osdm" data-key="${esc(key)}" ${tipAttr("Isi formulir modal realisasi OSDM untuk RHK ini dari catatan Jejak Kinerja", !bisaKeOsdm)} ${!bisaKeOsdm ? "disabled" : ""}>Isi ke OSDM</button>`;
            return `<div class="real-kartu-besar">
              <div class="baris antara">
                <div class="baris-ketat">
                  <strong>${esc(labelRhk)}</strong>
                  ${lencanaStatus}
                  ${item.bedaLink ? `<span class="jk-tag jk-tag-yellow">Link beda</span>` : ""}
                  ${item.adaDetailRaw ? `<span class="jk-tag jk-tag-green">Teks utuh</span>` : ""}
                </div>
                <div class="baris-ketat">
                  ${tombolAksiBaris}
                </div>
              </div>
              <p class="teks-redup">${esc(item.portalTitle)}</p>
              <div class="tabel-bungkus">
                <table class="tabel-banding">
                  <thead>
                    <tr>
                      <th>Bidang</th>
                      <th>Portal OSDM</th>
                      <th>Jejak Kinerja</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr class="${item.status === "beda" ? "baris-beda" : ""}">
                      <td class="kol-pilih">
                        <label class="centang-kolom">
                          <input type="checkbox" data-aksi="real-kolom" data-key="${esc(key)}" data-field="teks" ${kol.teks ? "checked" : ""}>
                          <span>Narasi</span>
                        </label>
                      </td>
                      <td class="kol-nilai"><div class="teks-penuh">${esc(item.teksPortal || "(kosong)")}</div></td>
                      <td class="kol-nilai"><div class="teks-penuh">${esc(item.teksDb || "(kosong)")}</div></td>
                    </tr>
                    <tr class="${item.bedaLink ? "baris-beda" : ""}">
                      <td class="kol-pilih">
                        <label class="centang-kolom">
                          <input type="checkbox" data-aksi="real-kolom" data-key="${esc(key)}" data-field="linkBukti" ${kol.linkBukti ? "checked" : ""}>
                          <span>Link Bukti</span>
                        </label>
                      </td>
                      <td class="kol-nilai">${esc(item.linkPortal || "(kosong)")}</td>
                      <td class="kol-nilai">${esc(item.linkDb || "(kosong)")}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>`;
          })
          .join("")
      : `<div class="kartu-tanpa-isi"><p class="teks-redup">Tidak ada item realisasi yang cocok dengan filter ini.</p></div>`;

    return `<div class="toolbar-besar">
      <div class="baris-ketat">
        <label class="baris-ketat teks-sekunder">Filter
          <select class="jk-select" data-aksi="real-filter">
            <option value="semua" ${keadaan.realFilter === "semua" ? "selected" : ""}>Semua (${semua.length})</option>
            <option value="perlu" ${keadaan.realFilter === "perlu" ? "selected" : ""}>Beda / Perlu aksi</option>
            <option value="hanyaPortal" ${keadaan.realFilter === "hanyaPortal" ? "selected" : ""}>Hanya di OSDM</option>
            <option value="hanyaDb" ${keadaan.realFilter === "hanyaDb" ? "selected" : ""}>Hanya di Jejak Kinerja</option>
          </select>
        </label>
        ${perluDetail.length ? `<button type="button" class="jk-btn jk-btn-white jk-btn-xs" data-aksi="ambil-detail-realisasi" ${tipAttr("Baca narasi realisasi lengkap dan tautan bukti dari tiap modal RHK OSDM", keadaan.sedangAmbilDetail)} ${keadaan.sedangAmbilDetail ? "disabled" : ""}>${keadaan.sedangAmbilDetail ? `Mengambil ${keadaan.progresDetail.selesai}/${keadaan.progresDetail.total}…` : `Ambil teks utuh OSDM (${perluDetail.length})`}</button>` : ""}
        ${belumAdaDb.length ? `<button type="button" class="jk-btn jk-btn-white jk-btn-xs" data-aksi="tambah-rhk-gabung" ${tipAttr("Tambahkan RHK OSDM yang belum tercatat ke Rencana SKP Jejak Kinerja", keadaan.sedangImpor)} ${keadaan.sedangImpor ? "disabled" : ""}>Tambah ${belumAdaDb.length} RHK baru</button>` : ""}
        ${tabelRhk.length ? `<button type="button" class="jk-btn jk-btn-white jk-btn-xs" data-aksi="impor-rhk" ${tipAttr("Ganti Rencana SKP aktif dengan daftar RHK yang terbaca di tabel OSDM")}>Impor RHK dari tabel OSDM</button>` : ""}
      </div>
      <button type="button" class="jk-btn jk-btn-blue jk-btn-xs" data-aksi="impor-realisasi-tabel" ${tipAttr("Salin narasi realisasi dan tautan bukti periode aktif dari tabel OSDM ke Jejak Kinerja", !tabelRhk.length)} ${!tabelRhk.length ? "disabled" : ""}>Impor Realisasi ${esc(d.tw)} dari OSDM</button>
    </div>
    ${!tabelRhk.length ? `<div class="jk-callout jk-callout-yellow"><div class="jk-callout-isi">Buka halaman Evaluasi Periodik atau Evaluasi Akhir (<code>/skp/pegawai/evalperiodik/...</code> atau <code>/skp/pegawai/realisasi/tahunan</code>) agar tabel RHK &amp; Realisasi OSDM terbaca untuk dibandingkan.</div></div>` : ""}
    ${barisHtml}`;
  }

  function pilihanRhkImporModal(form, d) {
    const tgl = L.normalisasiTanggal(form.tanggal) || "";
    const terdeteksiLibur = !form.indikatorValue && /^(libur|cuti)\b/i.test(form.namaAktivitas);
    const cocokOtomatis = form.indikatorValue ? L.cocokkanRhkDariTeks(form.indikatorText, d.rhk, form.indikatorGroup) : null;
    const nilai =
      keadaan.modalRhkPilihan !== null
        ? keadaan.modalRhkPilihan
        : cocokOtomatis
          ? cocokOtomatis.id
          : terdeteksiLibur
            ? "__libur__"
            : "__menunggu__";
    const opsi = [
      `<option value="__menunggu__" ${nilai === "__menunggu__" ? "selected" : ""}>Menunggu RHK (petakan di web)</option>`,
      `<option value="__libur__" ${nilai === "__libur__" ? "selected" : ""}>Hari Libur / Cuti</option>`,
      ...d.rhk.map((r) => `<option value="${esc(r.id)}" ${nilai === r.id ? "selected" : ""}>${esc(r.code)} · ${esc(r.shortTitle || r.title)}</option>`),
    ].join("");
    return { tgl, nilai, opsi, cocokOtomatis };
  }

  function kartuStatusSinkronLog(d, kalenderHtml = "") {
    const s = L.statusSinkronLog({
      logsTw: logs(),
      logRingkasTahun: logRingkas(),
      calendarEvents: keadaan.portal.allEvents,
      tw: d.tw,
      tahun: d.tahun,
    });
    const lencana = s.sinkron
      ? `<span class="jk-tag jk-tag-green">✓ Sinkron</span>`
      : `<span class="jk-tag jk-tag-yellow">Belum sinkron</span>`;
    const detailPortal = s.adaPortal
      ? `${s.adaDiDbPortal}/${s.totalPortalTw} tersimpan${s.belumDiDbPortal ? ` (${s.belumDiDbPortal} belum)` : ""}`
      : "Buka kalender untuk cek silang";
    return `<section class="sinkron-lipat">
      <button type="button" class="sinkron-pemicu" data-aksi="toggle-sinkron" aria-expanded="${Boolean(keadaan.sinkronBuka)}">
        <span class="judul-kecil">Status Sinkron Jejak Kinerja ↔ OSDM</span>
        <span class="baris-ketat">
          ${lencana}
          ${IKON_BAWAH}
        </span>
      </button>
      ${
        keadaan.sinkronBuka
          ? `<div class="sinkron-isi">
              <div class="strip-metrik-2">
                <div class="strip-sel">
                  <span class="strip-label">Jejak Kinerja (${esc(d.tw)})</span>
                  <span class="strip-nilai">${s.sudahDiPortalDb}/${s.totalDb} sudah di portal</span>
                  ${s.belumDiPortalDb ? `<span class="teks-redup">${s.belumDiPortalDb} belum di portal</span>` : ""}
                </div>
                <div class="strip-sel">
                  <span class="strip-label">Kalender OSDM</span>
                  <span class="strip-nilai">${detailPortal}</span>
                </div>
              </div>
              ${kalenderHtml}
            </div>`
          : ""
      }
    </section>`;
  }

  function gambarPratinjauKalender(d) {
    const p = keadaan.imporKalender;
    const bulanOpsi = [
      `<option value="" ${p.bulan === "" ? "selected" : ""}>Semua bulan</option>`,
      ...["01", "02", "03", "04", "05", "06", "07", "08", "09", "10", "11", "12"].map(
        (b) => `<option value="${b}" ${p.bulan === b ? "selected" : ""}>Bulan ${b}</option>`,
      ),
    ].join("");
    const rhkOpsi = [
      `<option value="" ${p.defaultRhkId === "" ? "selected" : ""}>Biarkan Menunggu RHK (/log/petakan)</option>`,
      ...d.rhk.map((r) => `<option value="${esc(r.id)}" ${p.defaultRhkId === r.id ? "selected" : ""}>${esc(r.code)} · ${esc(r.shortTitle || r.title)}</option>`),
    ].join("");
    const baru = p.entri.filter((e) => !e.sudahAda).length;
    const terpilih = p.entri.filter((e) => e.terpilih).length;
    const semuaTerpilih = p.entri.length > 0 && terpilih === p.entri.length;
    const daftarHtml = p.entri.length
      ? `<div class="daftar-impor">${p.entri
          .map(
            (e, idx) => `<label class="item-impor ${e.sudahAda ? "duplikat" : ""}">
              <input type="checkbox" data-aksi="pilih-impor" data-idx="${idx}" ${e.terpilih ? "checked" : ""}>
              <div class="daftar-info">
                <div class="baris"><strong>${esc(e.tanggal)}</strong>
                  ${e.isHoliday ? `<span class="jk-tag jk-tag-gray">Libur</span>` : ""}
                  ${e.sudahAda ? `<span class="jk-tag jk-tag-green">Sudah ada</span>` : `<span class="jk-tag jk-tag-blue">Baru</span>`}
                </div>
                <div class="judul-kecil">${esc(e.namaAktivitas)}</div>
                <div class="teks-redup potong">${esc(e.deskripsi)}</div>
              </div>
            </label>`,
          )
          .join("")}</div>`
      : `<p class="teks-redup">Tidak ada log kalender pada filter bulan ini.</p>`;

    return `<div class="kartu-log-aktif">
      <div class="baris antara">
        <strong class="judul-blok">Impor dari Kalender OSDM</strong>
        <button type="button" class="jk-btn jk-btn-white jk-btn-xs" data-aksi="tutup-impor-kalender">Tutup</button>
      </div>
      <div class="filter-grid">
        <label>Filter bulan <select class="jk-select" data-aksi="bulan-impor">${bulanOpsi}</select></label>
        <label>RHK bawaan <select class="jk-select" data-aksi="rhk-impor-kalender">${rhkOpsi}</select></label>
      </div>
      <div class="baris antara">
        <p class="teks-redup">${p.entri.length} ditemukan · ${baru} baru · ${p.entri.length - baru} sudah ada</p>
        <div class="baris-ketat">
          <button type="button" class="jk-btn ${baru > 0 ? "jk-btn-white" : "jk-btn-hint"} jk-btn-xs" data-aksi="impor-pilih-baru" ${tipAttr("Centang hanya log kalender yang belum tersimpan di Jejak Kinerja", baru === 0)} ${baru === 0 ? "disabled" : ""}>Pilih baru</button>
          <button type="button" class="jk-btn ${p.entri.length > 0 && !semuaTerpilih ? "jk-btn-white" : "jk-btn-hint"} jk-btn-xs" data-aksi="impor-pilih-semua" ${tipAttr("Centang seluruh log pada daftar bulan ini", p.entri.length === 0 || semuaTerpilih)} ${p.entri.length === 0 || semuaTerpilih ? "disabled" : ""}>Pilih semua</button>
          <button type="button" class="jk-btn ${terpilih > 0 ? "jk-btn-white" : "jk-btn-hint"} jk-btn-xs" data-aksi="impor-kosongkan" ${tipAttr("Batalkan semua centangan log", terpilih === 0)} ${terpilih === 0 ? "disabled" : ""}>Batal pilih semua</button>
        </div>
      </div>
      ${daftarHtml}
      <button type="button" class="jk-btn jk-btn-blue jk-btn-sm jk-btn-full" data-aksi="simpan-impor-kalender" ${tipAttr("Simpan seluruh log yang dicentang ke database Jejak Kinerja", terpilih === 0 || keadaan.sedangImpor)} ${terpilih === 0 || keadaan.sedangImpor ? "disabled" : ""}>
        ${keadaan.sedangImpor ? "Mengimpor…" : `Impor ${terpilih} log terpilih`}
      </button>
    </div>`;
  }

  function gambarDeteksiHarian(d, hanyaModal = false) {
    if (keadaan.imporKalender) return gambarPratinjauKalender(d);
    const { modalMode, form, tanggalKalender, activeEvents, allEvents } = keadaan.portal;

    if (form && (modalMode === "ubah" || (modalMode === "tambah" && form.namaAktivitas))) {
      const tgl = L.normalisasiTanggal(form.tanggal) || form.tanggal;
      const cocokJk = tgl ? L.cariDuplikatLog(tgl, form.namaAktivitas, logs()) : null;
      if (!cocokJk) {
        const { opsi } = pilihanRhkImporModal(form, d);
        return `<div class="jk-callout jk-callout-blue">
          <div class="jk-callout-isi" style="display:flex;flex-direction:column;gap:6px;">
            <div class="baris antara">
              <strong class="judul-blok">Log portal terdeteksi</strong>
              <span class="jk-tag jk-tag-blue">Belum di Jejak Kinerja</span>
            </div>
            <p class="judul">${esc(form.namaAktivitas || "(Tanpa judul)")}</p>
            <p class="teks-redup">${esc(tgl || "Tanggal kosong")}${form.indikatorText ? ` · SKP portal: ${esc(form.indikatorText)}` : ""}</p>
            <label class="label-isian">Simpan ke RHK: <select class="jk-select" data-aksi="impor-modal-rhk">${opsi}</select></label>
            <div class="baris">
              <button type="button" class="jk-btn jk-btn-blue jk-btn-xs" data-aksi="impor-modal" ${keadaan.sedangImpor ? "disabled" : ""}>
                ${keadaan.sedangImpor ? "Menyimpan…" : "Impor log ini ke Jejak Kinerja"}
              </button>
              <button type="button" class="jk-btn jk-btn-white jk-btn-xs" data-aksi="buka-banding-modal">Pilih kolom</button>
            </div>
          </div>
        </div>`;
      }
      const diffs = L.bandingkanLog(cocokJk, form, d.rhk);
      if (!diffs.length) {
        return `<div class="jk-callout jk-callout-green"><div class="jk-callout-isi"><span class="jk-tag jk-tag-green">✓ Sesuai</span> <span>Formulir portal sesuai catatan Jejak Kinerja (${esc(tgl)}).</span></div></div>`;
      }
      return `<div class="jk-callout jk-callout-yellow">
        <div class="jk-callout-isi" style="display:flex;flex-direction:column;gap:6px;">
          <div class="baris antara">
            <strong class="judul-blok">Perbedaan portal vs Jejak Kinerja</strong>
            <span class="jk-tag jk-tag-yellow">${diffs.length} beda</span>
          </div>
          <p class="teks-sekunder">${esc(diffs.map((x) => x.label).join(", "))}</p>
          <div class="baris">
            <button type="button" class="jk-btn jk-btn-blue jk-btn-xs" data-aksi="isi">Isi dari Jejak Kinerja</button>
            <button type="button" class="jk-btn jk-btn-white jk-btn-xs" data-aksi="perbarui-modal" data-id="${esc(cocokJk.id)}" ${keadaan.sedangImpor ? "disabled" : ""}>
              Perbarui Jejak Kinerja
            </button>
            <button type="button" class="jk-btn jk-btn-white jk-btn-xs" data-aksi="buka-banding-modal">Bandingkan detail</button>
          </div>
        </div>
      </div>`;
    }

    if (form && modalMode === "tambah") {
      const tgl = L.normalisasiTanggal(form.tanggal);
      const hariIniLogs = tgl ? L.logPadaTanggal(logs(), tgl) : [];
      const belumHari = hariIniLogs.filter((x) => !x.log.diinputPortalAt).length;
      const keteranganHari =
        hariIniLogs.length > 1
          ? ` Ada ${hariIniLogs.length} log di tanggal ini (${belumHari} belum di portal).`
          : hariIniLogs.length === 1
            ? " Catatan tanggal ini siap diisi."
            : "";
      return `<div class="jk-callout"><div class="jk-callout-isi">Formulir Tambah Log aktif${tgl ? ` (${esc(tgl)})` : ""}.${keteranganHari}</div></div>`;
    }

    if (hanyaModal) return "";

    const eventsAktif = L.saringEventKalender(activeEvents, logRingkas());
    const ringkasHari = tanggalKalender
      ? eventsAktif.length
        ? `${eventsAktif.length} log di portal (${eventsAktif.filter((e) => !e.sudahAda).length} belum tersimpan)`
        : "Belum ada log di kalender pada tanggal ini"
      : "";
    const adaKalender = allEvents.length > 0 || Boolean(document.querySelector("#evoCalendar, .evo-calendar"));
    if (!adaKalender && !tanggalKalender) return "";
    return `<div class="kalender-sub">
      <div class="baris antara">
        <strong class="judul-kecil">Deteksi Kalender OSDM</strong>
        ${tanggalKalender ? `<span class="teks-redup">${esc(tanggalKalender)}</span>` : ""}
      </div>
      ${ringkasHari ? `<p class="teks-redup">${esc(ringkasHari)}</p>` : ""}
      <p class="teks-redup">Ambil catatan langsung dari kalender OSDM ke Jejak Kinerja.</p>
      <div class="baris">
        <button type="button" class="jk-btn jk-btn-white jk-btn-xs" data-aksi="pindai-kalender" ${tipAttr("Pilih banyak catatan dari kalender OSDM sekaligus untuk disimpan ke Jejak Kinerja")}>Pindai kalender OSDM → Impor</button>
        <button type="button" class="jk-btn jk-btn-hint jk-btn-xs" data-aksi="toggle-besar" ${tipAttr("Buka Jendela Besar untuk membandingkan data OSDM dan Jejak Kinerja")}>Bandingkan detail</button>
      </div>
    </div>`;
  }

  function gambarLog() {
    const daftar = logs();
    if (keadaan.konfirmasi) {
      const l = daftar.find((x) => x.id === keadaan.konfirmasi.logId);
      return `<div class="jk-callout jk-callout-blue">
        <div class="jk-callout-isi" style="display:flex;flex-direction:column;gap:8px;">
          <div>
            <p class="judul">Sudah tersimpan di portal?</p>
            <p class="teks-sekunder">${esc(l?.tanggal)} · ${esc(l?.namaAktivitas)}</p>
          </div>
          <div class="baris">
            <button type="button" class="jk-btn jk-btn-blue jk-btn-sm" data-aksi="tandai-ya">Tandai sudah masuk</button>
            <button type="button" class="jk-btn jk-btn-white jk-btn-sm" data-aksi="tandai-belum">Belum</button>
          </div>
        </div>
      </div>`;
    }

    if (keadaan.imporKalender) return gambarPratinjauKalender(keadaan.data);

    const deteksiModal = gambarDeteksiHarian(keadaan.data, true);
    const deteksiKalender = !deteksiModal ? gambarDeteksiHarian(keadaan.data, false) : "";
    const blokSinkron = kartuStatusSinkronLog(keadaan.data, deteksiKalender);

    if (!daftar.length) {
      return `${deteksiModal}<div class="kartu-tanpa-isi"><p class="teks-sekunder">Belum ada log terlaksana di ${esc(keadaan.data.tw)}.</p></div>${blokSinkron}`;
    }

    const sudah = daftar.filter((l) => l.diinputPortalAt).length;
    const persen = daftar.length > 0 ? Math.min(100, Math.round((sudah / daftar.length) * 100)) : 0;
    const l = logAktif();
    const rhk = l?.rhkId ? rhkDari(l.rhkId) : null;
    const samaHari = L.logPadaTanggal(daftar, l.tanggal);
    const fmtAktif = L.periksaFormatLogPortal(l);
    const ringkasanFmtAktif = fmtAktif.peringatan.map((p) => (p.bidang ? `${p.bidang}: ${p.pesan}` : p.pesan)).join(" · ");
    const badgeFmtAktif = fmtAktif.peringatan.length
      ? `<span class="jk-tag ${fmtAktif.jumlahKritis > 0 ? "jk-tag-red" : "jk-tag-yellow"}">! ${fmtAktif.peringatan.length}</span>`
      : "";
    let blokAktif = "";
    if (samaHari.length > 1) {
      const sudahHari = samaHari.filter((x) => x.log.diinputPortalAt).length;
      const kartuHari = samaHari
        .map(({ log: item, idx }, pos) => {
          const aktif = idx === keadaan.idx;
          const rhkItem = item.rhkId ? rhkDari(item.rhkId) : null;
          const labelRhk = item.isHoliday ? "Libur/Cuti" : rhkItem?.code || "Menunggu RHK";
          const fmtItem = L.periksaFormatLogPortal(item);
          const ringkasanFmtItem = fmtItem.peringatan.map((p) => (p.bidang ? `${p.bidang}: ${p.pesan}` : p.pesan)).join(" · ");
          const tipIsi = fmtItem.peringatan.length
            ? `Peringatan format portal: ${ringkasanFmtItem}`
            : `Isi formulir OSDM dari log #${pos + 1} ini tanpa menekan Simpan`;
          return `<div class="kartu-log-hari ${aktif ? "aktif" : ""} ${item.diinputPortalAt ? "sudah" : ""}" data-aksi="pilih-log" data-idx="${idx}">
            <div class="baris antara">
              <div class="baris-ketat">
                <span class="jk-tag ${aktif ? "jk-tag-blue" : "jk-tag-gray"}">#${pos + 1}</span>
                ${item.diinputPortalAt ? `<span class="jk-tag jk-tag-green">Sudah di portal</span>` : ""}
                <span class="teks-redup">${esc(labelRhk)}</span>
              </div>
              <button type="button" class="jk-btn ${aktif ? "jk-btn-blue" : "jk-btn-white"} jk-btn-xs" data-aksi="isi-indeks" data-idx="${idx}" aria-label="Isi" ${tipAttr(tipIsi)}>${fmtItem.peringatan.length ? `<span class="jk-tag ${fmtItem.jumlahKritis > 0 ? "jk-tag-red" : "jk-tag-yellow"}">! ${fmtItem.peringatan.length}</span>` : ""}Isi</button>
            </div>
            <p class="judul">${esc(item.namaAktivitas)}</p>
            <p class="teks-sekunder ${aktif ? "potong" : "potong-dua"}">${esc(item.deskripsi)}</p>
            ${fmtItem.peringatan.length ? `<p class="teks-sekunder" style="color:#92400e;">Format portal: ${esc(fmtItem.peringatan[0].bidang ? `${fmtItem.peringatan[0].bidang}: ${fmtItem.peringatan[0].pesan}` : fmtItem.peringatan[0].pesan)}</p>` : ""}
          </div>`;
        })
        .join("");
      blokAktif = `<div class="header-log-hari">
          <div class="baris-ketat">
            <span class="jk-tag jk-tag-blue">Log ${keadaan.idx + 1}/${daftar.length}</span>
            <strong class="judul-kecil">${esc(l.tanggal)}</strong>
          </div>
          <span class="teks-redup">${samaHari.length} log · ${sudahHari}/${samaHari.length} di portal</span>
        </div>
        <div class="daftar-log-hari">${kartuHari}</div>`;
    } else {
      blokAktif = `<div class="kartu-log-aktif">
          <div class="baris antara">
            <div class="baris-ketat">
              <span class="jk-tag jk-tag-blue">Log ${keadaan.idx + 1}/${daftar.length}</span>
              ${l.diinputPortalAt ? `<span class="jk-tag jk-tag-green">Sudah di portal</span>` : ""}
            </div>
            <span class="teks-redup">${esc(l.tanggal)}${l.isHoliday ? " · Libur/Cuti" : rhk?.code ? ` · ${esc(rhk.code)}` : ""}</span>
          </div>
          <p class="judul">${esc(l.namaAktivitas)}</p>
          <p class="teks-sekunder potong">${esc(l.deskripsi)}</p>
          ${fmtAktif.peringatan.length ? `<p class="teks-sekunder" style="color:#92400e;">Format portal: ${esc(ringkasanFmtAktif)}</p>` : ""}
        </div>`;
    }
    const tipIsiUtama = fmtAktif.peringatan.length
      ? `Peringatan format portal (${fmtAktif.peringatan.length}): ${ringkasanFmtAktif}`
      : "Isi formulir log OSDM yang terbuka dari catatan Jejak Kinerja tanpa menekan Simpan";
    return `${deteksiModal}
      <div style="display:flex;flex-direction:column;gap:8px;">
        <div class="progres-baris">
          <span>${sudah} dari ${daftar.length} log sudah di portal</span>
          <label class="centang"><input type="checkbox" data-aksi="lewati" ${keadaan.lewatiSudah ? "checked" : ""}> Lewati yang sudah</label>
        </div>
        <div class="jk-progress"><div class="jk-progress-fill ${sudah >= daftar.length ? "selesai" : ""}" style="width:${persen}%"></div></div>
        ${blokAktif}
        <div class="kontrol-isi">
          <button type="button" class="jk-btn jk-btn-white" data-aksi="sebelum" aria-label="Log sebelumnya" ${tipAttr("Log sebelumnya (Alt+←)")}>${IKON_KIRI}</button>
          <button type="button" class="jk-btn jk-btn-blue" data-aksi="isi" aria-label="Isi formulir" ${tipAttr(tipIsiUtama)}>Isi formulir${badgeFmtAktif ? ` ${badgeFmtAktif}` : ""}</button>
          <button type="button" class="jk-btn jk-btn-white" data-aksi="sesudah" aria-label="Log berikutnya" ${tipAttr("Log berikutnya (Alt+→)")}>${IKON_KANAN}</button>
        </div>
        <div class="pintasan-baris">
          <span class="pintasan-item"><kbd>Alt+F</kbd> isi</span>
          <span class="pintasan-item"><kbd>Alt+←/→</kbd> pindah</span>
          <span class="pintasan-item"><kbd>Alt+S</kbd> panel</span>
        </div>
      </div>
      ${blokSinkron}`;
  }

  function kartuStatusSinkronRealisasi(d) {
    const { tabelRhk } = keadaan.portal;
    if (!tabelRhk.length) {
      return `<div class="kartu-tanpa-isi">
        <div class="baris antara">
          <strong class="judul-blok">Status Sinkron Jejak Kinerja ↔ OSDM</strong>
          <span class="jk-tag jk-tag-gray">${d.realisasi.length} tersimpan</span>
        </div>
        <p class="teks-redup">Buka halaman Evaluasi Periodik, Evaluasi Akhir, atau Rencana SKP OSDM untuk cek sinkronisasi RHK &amp; Realisasi ${esc(d.tw)}.</p>
      </div>`;
    }
    const { ringkas } = L.statusSinkronRealisasi({ portalItems: tabelRhk, daftarRhk: d.rhk, realisasiDb: d.realisasi });
    const lencana = ringkas.sinkron
      ? `<span class="jk-tag jk-tag-green">✓ Sinkron</span>`
      : `<span class="jk-tag jk-tag-yellow">Belum sinkron</span>`;
    const bisaImporRealisasi = ringkas.hanyaPortal + ringkas.beda > 0;
    const belumAdaDb = tabelRhk.filter((p) => !L.cocokkanRhkRealisasi(p.title, d.rhk));
    return `<div class="kartu-tanpa-isi">
      <div class="baris antara">
        <strong class="judul-blok">Status Sinkron ${esc(d.tw)} Jejak Kinerja ↔ OSDM</strong>
        ${lencana}
      </div>
      <div class="strip-metrik-4">
        <div class="strip-sel"><span class="strip-label">Sesuai</span><strong class="strip-nilai">${ringkas.sesuai}</strong></div>
        <div class="strip-sel"><span class="strip-label">Beda</span><strong class="strip-nilai">${ringkas.beda}</strong></div>
        <div class="strip-sel"><span class="strip-label">Hanya OSDM</span><strong class="strip-nilai">${ringkas.hanyaPortal}</strong></div>
        <div class="strip-sel"><span class="strip-label">Hanya tersimpan</span><strong class="strip-nilai">${ringkas.hanyaDb}</strong></div>
      </div>
      <div class="baris">
        ${bisaImporRealisasi ? `<button type="button" class="jk-btn jk-btn-blue jk-btn-xs" data-aksi="impor-realisasi-tabel" ${tipAttr("Salin narasi realisasi dan tautan bukti periode aktif dari tabel OSDM ke Jejak Kinerja")}>Impor Realisasi ${esc(d.tw)} dari OSDM</button>` : ""}
        ${belumAdaDb.length ? `<button type="button" class="jk-btn jk-btn-white jk-btn-xs" data-aksi="tambah-rhk-gabung" ${tipAttr("Tambahkan RHK OSDM yang belum tercatat ke Rencana SKP Jejak Kinerja", keadaan.sedangImpor)} ${keadaan.sedangImpor ? "disabled" : ""}>Tambah ${belumAdaDb.length} RHK baru</button>` : ""}
        <button type="button" class="jk-btn jk-btn-white jk-btn-xs" data-aksi="impor-rhk" ${tipAttr("Ganti Rencana SKP aktif dengan daftar RHK yang terbaca di tabel OSDM")}>Impor RHK dari tabel OSDM</button>
      </div>
    </div>`;
  }

  function gambarRealisasi() {
    const d = keadaan.data;
    const statusKartu = kartuStatusSinkronRealisasi(d);
    const modal = modalRealisasiTerbuka();
    let deteksi = `<div class="jk-callout"><div class="jk-callout-isi">Buka formulir realisasi sebuah RHK di portal; ekstensi akan mengenali RHK-nya secara otomatis.</div></div>`;
    if (modal) {
      const judul = fieldHasilKerjaRealisasi(modal)?.value ?? "";
      const isiPortal = (fieldTeksRealisasi(modal)?.value ?? "").trim();
      const rhk = L.cocokkanRhkRealisasi(judul, d.rhk);
      const item = rhk ? d.realisasi.find((x) => x.rhkId === rhk.id) : null;
      if (!rhk) {
        deteksi = `<div class="jk-callout jk-callout-red"><div class="jk-callout-isi"><p class="teks-galat">RHK pada formulir ini tidak dikenali dari Rencana SKP Anda.</p></div></div>`;
      } else if (!item) {
        deteksi = `<div class="jk-callout jk-callout-blue">
          <div class="jk-callout-isi" style="display:flex;flex-direction:column;gap:6px;">
            <p class="teks-sekunder">Formulir realisasi: <strong>${esc(rhk.code)}</strong>. Realisasi ${esc(d.tw)} untuk RHK ini belum disimpan di Jejak Kinerja.</p>
            ${isiPortal ? `<div class="baris"><button type="button" class="jk-btn jk-btn-blue jk-btn-xs" data-aksi="impor-realisasi-modal" data-rhk="${esc(rhk.id)}">Impor realisasi ini ke Jejak Kinerja</button></div>` : ""}
          </div>
        </div>`;
      } else {
        const sama = isiPortal && L.normal(isiPortal) === L.normal(item.teks);
        const beda = isiPortal && !sama;
        const fmtReal = L.periksaFormatTeksPortal(item.teks, { jenis: "realisasi", wajib: true, labelBidang: "Realisasi" });
        const tipFmtReal = fmtReal.peringatan.length
          ? `Peringatan format portal: ${fmtReal.peringatan.map((p) => p.pesan).join(" · ")}`
          : "";
        deteksi = `<div class="kartu-log-aktif">
          <div class="baris antara">
            <strong class="judul-blok">Formulir realisasi: ${esc(rhk.code)}</strong>
            ${sama ? `<span class="jk-tag jk-tag-green">✓ Sesuai</span>` : beda ? `<span class="jk-tag jk-tag-yellow">Berbeda</span>` : ""}
          </div>
          <p class="teks-sekunder potong">${esc(item.teks)}</p>
          ${fmtReal.peringatan.length ? `<p class="teks-sekunder" style="color:#92400e;">Format portal: ${esc(fmtReal.peringatan[0].pesan)}</p>` : ""}
          <div class="baris">
            <button type="button" class="jk-btn jk-btn-blue jk-btn-sm" data-aksi="isi-realisasi" data-rhk="${esc(rhk.id)}" aria-label="Isi realisasi" ${tipFmtReal ? tipAttr(tipFmtReal) : ""}>Isi realisasi${fmtReal.peringatan.length ? ` <span class="jk-tag ${fmtReal.jumlahKritis > 0 ? "jk-tag-red" : "jk-tag-yellow"}">! ${fmtReal.peringatan.length}</span>` : ""}</button>
            ${beda ? `<button type="button" class="jk-btn jk-btn-white jk-btn-xs" data-aksi="impor-realisasi-modal" data-rhk="${esc(rhk.id)}">Perbarui dari portal</button>` : ""}
          </div>
        </div>`;
      }
    }
    const daftar = d.realisasi.length
      ? `<ul class="daftar-notion">${d.realisasi
          .map(
            (x) => {
              const fmtX = L.periksaFormatTeksPortal(x.teks, { jenis: "realisasi", wajib: true, labelBidang: `Realisasi ${x.rhkCode}` });
              const tipX = fmtX.peringatan.length
                ? `Peringatan format portal: ${fmtX.peringatan.map((p) => p.pesan).join(" · ")}`
                : `Salin teks realisasi ${x.rhkCode}`;
              const badgeX = fmtX.peringatan.length
                ? ` <span class="jk-tag ${fmtX.jumlahKritis > 0 ? "jk-tag-red" : "jk-tag-yellow"}">! ${fmtX.peringatan.length}</span>`
                : "";
              return `<li>
              <div class="daftar-info">
                <strong>${esc(x.rhkCode)}</strong>
                <span class="teks-redup potong-satu">${esc(x.teks)}</span>
              </div>
              <button type="button" class="jk-btn jk-btn-hint jk-btn-xs" data-aksi="salin" data-rhk="${esc(x.rhkId)}" aria-label="Salin teks" ${tipAttr(tipX)}>${IKON_SALIN}<span>Salin teks</span>${badgeX}</button>
            </li>`;
            },
          )
          .join("")}</ul>`
      : `<p class="teks-redup">Belum ada realisasi ${esc(d.tw)} yang disimpan di Jejak Kinerja.</p>`;
    return deteksi + statusKartu + `<p class="teks-redup">Realisasi tersimpan ${esc(d.tw)}:</p>` + daftar;
  }

  // ---------- Tab Rencana SKP (OSDM → Jejak Kinerja) ----------
  function kunciItemRencana(item, idx) {
    return item.portalCode || item.rhkId || `rhk-${idx}`;
  }

  function statusRencanaSekarang(d) {
    const portalRencana = keadaan.portal.rencana;
    if (!portalRencana) return null;
    const rencanaDb = d?.rencanaAktif ? { rhk: d.rhk || [], dokumen: d.dokumen || null } : null;
    return L.statusSinkronRencana({ portalRencana, rencanaDb });
  }

  function rhkTerpilih(item, idx) {
    if (item.status === "hanyaDb") return false;
    const key = kunciItemRencana(item, idx);
    if (key in keadaan.rencanaPilihRhk) return Boolean(keadaan.rencanaPilihRhk[key]);
    return item.status === "hanyaPortal" || item.status === "beda";
  }

  function metaTerpilih(meta) {
    if (!meta?.osdm) return false;
    if (meta.field in keadaan.rencanaPilihMeta) return Boolean(keadaan.rencanaPilihMeta[meta.field]);
    return Boolean(meta.berbeda);
  }

  function renderDaftarIndikatorBanding(list, highlightSet) {
    if (!list || !list.length) return `<span class="teks-redup">(kosong)</span>`;
    return `<ul class="daftar-indikator-banding">${list
      .map((teks) => {
        const baru = highlightSet && highlightSet.has(L.normal(teks));
        return `<li class="${baru ? "ind-baru" : ""}">${esc(teks)}</li>`;
      })
      .join("")}</ul>`;
  }

  function gambarRencana(d) {
    const portalRencana = keadaan.portal.rencana;
    if (!portalRencana) {
      const infoDb = d.rencanaAktif
        ? `<div class="kartu-tanpa-isi">
            <div class="baris antara">
              <strong class="judul-blok">Rencana SKP ${esc(d.tahun)}</strong>
              <span class="jk-tag jk-tag-green">${(d.rhk || []).length} RHK</span>
            </div>
            <p class="teks-redup">${esc(d.dokumen?.pendekatan || "Kualitatif")}${d.dokumen?.periode ? ` · ${esc(d.dokumen.periode)}` : ""}</p>
          </div>`
        : `<div class="kartu-tanpa-isi">
            <p class="judul">Rencana SKP ${esc(d.tahun)} belum aktif</p>
            <p class="teks-redup">Belum ada Rencana SKP tahun ${esc(d.tahun)} di Jejak Kinerja.</p>
          </div>`;
      return `<div class="jk-callout jk-callout-blue">
        <div class="jk-callout-isi">Buka halaman <strong>Rencana SKP</strong> (<code>/skp/pegawai/skp/index</code>) di OSDM untuk memindai dan menyinkronkan RHK, indikator, pejabat penilai, BerAKHLAK, dan lampiran.</div>
      </div>${infoDb}`;
    }

    const analisis = statusRencanaSekarang(d);
    const { items, ringkas } = analisis;
    const utama = portalRencana.rhk.filter((r) => r.jenis === "Utama").length;
    const tambahan = portalRencana.rhk.filter((r) => r.jenis === "Tambahan").length;
    const jumlahPerlu = ringkas.beda + ringkas.hanyaPortal;
    const lencana = !d.rencanaAktif
      ? `<span class="jk-tag jk-tag-blue">Siap diimpor</span>`
      : ringkas.sinkron
        ? `<span class="jk-tag jk-tag-green">✓ Sinkron</span>`
        : `<span class="jk-tag jk-tag-yellow">Perlu sinkron</span>`;

    const tombolUtama = !d.rencanaAktif
      ? `<button type="button" class="jk-btn jk-btn-blue jk-btn-xs" data-aksi="rencana-impor-penuh" ${tipAttr("Simpan seluruh RHK, indikator, BerAKHLAK, dan lampiran dari OSDM sebagai Rencana SKP aktif", keadaan.sedangImpor)} ${keadaan.sedangImpor ? "disabled" : ""}>Impor ${portalRencana.rhk.length} RHK ke ${esc(portalRencana.tahun)}</button>`
      : jumlahPerlu > 0 || ringkas.bedaMetadata > 0
        ? `<button type="button" class="jk-btn jk-btn-blue jk-btn-xs" data-aksi="rencana-sinkron-terpilih" ${tipAttr("Perbarui hanya RHK dan metadata yang berbeda atau baru tanpa mengarsipkan versi lama", keadaan.sedangImpor)} ${keadaan.sedangImpor ? "disabled" : ""}>Sinkronkan Perubahan (${jumlahPerlu} RHK${ringkas.bedaMetadata ? `, ${ringkas.bedaMetadata} meta` : ""})</button>`
        : "";

    const daftarRingkas = items.length
      ? `<ul class="daftar-notion">${items
          .map((item) => {
            const labelStatus =
              item.status === "sesuai"
                ? `<span class="jk-tag jk-tag-green">✓ Sesuai</span>`
                : item.status === "beda"
                  ? `<span class="jk-tag jk-tag-yellow">Beda</span>`
                  : item.status === "hanyaPortal"
                    ? `<span class="jk-tag jk-tag-blue">Baru</span>`
                    : `<span class="jk-tag jk-tag-gray">Lokal</span>`;
            const kode = item.portalCode || item.rhkCode || "-";
            const judul = item.portalShortTitle || item.portalTitle || item.rhkTitleDb;
            const jmlInd = item.indikatorPortal.length || item.indikatorDb.length;
            return `<li>
              <div class="daftar-info">
                <strong>${esc(kode)} · ${esc(item.jenis)} (${jmlInd} indikator)</strong>
                <span class="teks-redup potong-satu">${esc(judul)}</span>
              </div>
              ${labelStatus}
            </li>`;
          })
          .join("")}</ul>`
      : "";

    return `<div class="kartu-tanpa-isi">
      <div class="baris antara">
        <strong class="judul-blok">Rencana SKP ${esc(portalRencana.tahun)} (${esc(portalRencana.pendekatan)})</strong>
        ${lencana}
      </div>
      <p class="teks-redup">${utama} Utama, ${tambahan} Tambahan${portalRencana.perilaku.length ? `, ${portalRencana.perilaku.length} aspek BerAKHLAK` : ""}</p>
      <div class="strip-metrik-4">
        <div class="strip-sel"><span class="strip-label">Sesuai</span><strong class="strip-nilai">${ringkas.sesuai}</strong></div>
        <div class="strip-sel"><span class="strip-label">Beda</span><strong class="strip-nilai">${ringkas.beda}</strong></div>
        <div class="strip-sel"><span class="strip-label">Baru OSDM</span><strong class="strip-nilai">${ringkas.hanyaPortal}</strong></div>
        <div class="strip-sel"><span class="strip-label">Hanya JK</span><strong class="strip-nilai">${ringkas.hanyaDb}</strong></div>
      </div>
      <div class="baris">
        ${tombolUtama}
        <button type="button" class="jk-btn jk-btn-white jk-btn-xs" data-aksi="toggle-besar" ${tipAttr("Buka Jendela Besar untuk memilih RHK, indikator, dan metadata satu per satu")}>Bandingkan &amp; Pilih</button>
      </div>
    </div>
    ${portalRencana.dariEvalPeriodik ? `<div class="jk-callout jk-callout-yellow"><div class="jk-callout-isi">Terbaca dari halaman Evaluasi (mungkin hanya memuat sebagian RHK tanpa BerAKHLAK &amp; Lampiran). Buka <strong>Rencana SKP</strong> di OSDM untuk impor paling lengkap.</div></div>` : ""}
    ${daftarRingkas}`;
  }

  function gambarBesarRencana(d) {
    const portalRencana = keadaan.portal.rencana;
    if (!portalRencana) {
      return `<div class="jk-callout jk-callout-yellow"><div class="jk-callout-isi">Buka halaman <strong>Rencana SKP</strong> (<code>/skp/pegawai/skp/index</code>) di OSDM agar tabel RHK, Pejabat Penilai, BerAKHLAK, dan Lampiran terbaca untuk dibandingkan.</div></div>`;
    }

    const { items, metadata } = statusRencanaSekarang(d);
    const terpilihRhk = items.filter((it, i) => rhkTerpilih(it, i));
    const terpilihMeta = metadata.filter((m) => metaTerpilih(m));

    const metadataTersaring = metadata.filter((m) => {
      if (keadaan.rencanaFilter === "perlu") return Boolean(m.berbeda);
      if (keadaan.rencanaFilter === "hanyaPortal") return Boolean(m.osdm && !m.jk);
      if (keadaan.rencanaFilter === "hanyaDb") return Boolean(!m.osdm && m.jk);
      return true;
    });

    const tersaring = items.filter((it) => {
      if (keadaan.rencanaFilter === "perlu") return it.status === "beda" || it.status === "hanyaPortal";
      if (keadaan.rencanaFilter === "hanyaPortal") return it.status === "hanyaPortal";
      if (keadaan.rencanaFilter === "hanyaDb") return it.status === "hanyaDb";
      return true;
    });

    const metaRows = metadataTersaring
      .map(
        (m) => `<tr class="${m.berbeda ? "baris-beda" : ""}">
          <td class="kol-pilih">
            <label class="centang-kolom">
              <input type="checkbox" data-aksi="rencana-meta-cek" data-field="${esc(m.field)}" ${metaTerpilih(m) ? "checked" : ""} ${!m.osdm ? "disabled" : ""}>
              <span>${esc(m.label)}</span>
            </label>
          </td>
          <td class="kol-nilai"><div class="teks-penuh">${esc(m.osdm || "(tidak terbaca di OSDM)")}</div></td>
          <td class="kol-nilai"><div class="teks-penuh">${esc(m.jk || "(kosong di Jejak Kinerja)")}</div></td>
        </tr>`,
      )
      .join("");

    const kartuMeta = metadataTersaring.length
      ? `<div class="real-kartu-besar">
      <div class="baris antara">
        <div class="baris-ketat">
          <strong>Identitas, Perilaku BerAKHLAK &amp; Lampiran</strong>
          <span class="jk-tag jk-tag-gray">${esc(portalRencana.pendekatan)}${portalRencana.periode ? ` · ${esc(portalRencana.periode)}` : ""}</span>
        </div>
      </div>
      <div class="tabel-bungkus">
        <table class="tabel-banding">
          <thead>
            <tr>
              <th>Bagian</th>
              <th>Portal OSDM</th>
              <th>Jejak Kinerja</th>
            </tr>
          </thead>
          <tbody>${metaRows}</tbody>
        </table>
      </div>
    </div>`
      : "";

    const kartuRhk = tersaring.length
      ? tersaring
          .map((item) => {
            const idxAsli = items.indexOf(item);
            const key = kunciItemRencana(item, idxAsli);
            const bisaDipilih = item.status !== "hanyaDb";
            const cek = rhkTerpilih(item, idxAsli);
            const lencana =
              item.status === "sesuai"
                ? `<span class="jk-tag jk-tag-green">✓ Sesuai</span>`
                : item.status === "beda"
                  ? `<span class="jk-tag jk-tag-yellow">Beda</span>`
                  : item.status === "hanyaPortal"
                    ? `<span class="jk-tag jk-tag-blue">Hanya OSDM</span>`
                    : `<span class="jk-tag jk-tag-gray">Hanya Jejak Kinerja</span>`;
            const setIndBaru = new Set((item.indikatorBaru || []).map((x) => L.normal(x)));
            const kodeLabel = item.portalCode || item.rhkCode || "-";
            const targetOsdm = item.targetDeskripsi ? ` · Target: ${item.targetDeskripsi}` : "";
            return `<div class="real-kartu-besar">
              <div class="baris antara">
                <div class="baris-ketat">
                  ${bisaDipilih ? `<input type="checkbox" data-aksi="rencana-rhk-cek" data-key="${esc(key)}" aria-label="Pilih ${esc(kodeLabel)}" ${cek ? "checked" : ""}>` : ""}
                  <strong>${esc(kodeLabel)}</strong>
                  <span class="jk-tag jk-tag-gray">${esc(item.jenis)}</span>
                  ${lencana}
                  ${item.penugasanDari?.length ? `<span class="jk-tag jk-tag-blue">Penugasan: ${esc(item.penugasanDari.join(", "))}</span>` : ""}
                </div>
                ${item.status === "hanyaDb" ? `<span class="teks-redup">Tidak dihapus otomatis</span>` : ""}
              </div>
              <div class="tabel-bungkus">
                <table class="tabel-banding">
                  <thead>
                    <tr>
                      <th>Bidang</th>
                      <th>Portal OSDM</th>
                      <th>Jejak Kinerja</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr class="${item.bedaJudul || item.status === "hanyaPortal" ? "baris-beda" : ""}">
                      <td class="kol-pilih">Judul RHK</td>
                      <td class="kol-nilai"><div class="teks-penuh">${esc(item.portalTitle || "(tidak ada di tabel OSDM)")}</div></td>
                      <td class="kol-nilai"><div class="teks-penuh">${esc(item.rhkTitleDb || "(belum ada)")}</div></td>
                    </tr>
                    <tr class="${item.indikatorBaru.length || item.indikatorHanyaDb.length ? "baris-beda" : ""}">
                      <td class="kol-pilih">Indikator${esc(targetOsdm)}</td>
                      <td class="kol-nilai">${renderDaftarIndikatorBanding(item.indikatorPortal, setIndBaru)}</td>
                      <td class="kol-nilai">${renderDaftarIndikatorBanding(item.indikatorDb, null)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>`;
          })
          .join("")
      : !metadataTersaring.length
        ? `<div class="kartu-tanpa-isi"><p class="teks-redup">${keadaan.rencanaFilter === "perlu" ? "Semua data Rencana SKP sudah sama antara Portal OSDM dan Jejak Kinerja." : "Tidak ada data Rencana SKP yang cocok dengan filter ini."}</p></div>`
        : "";

    const adaTerpilih = terpilihRhk.length > 0 || terpilihMeta.length > 0;
    const adaPerlu = items.some((it) => it.status === "beda" || it.status === "hanyaPortal") || metadata.some((m) => m.berbeda);
    const bisaSinkron = adaTerpilih;
    const tombolAksi = d.rencanaAktif
      ? `<div class="baris-ketat">
          <button type="button" class="jk-btn jk-btn-white jk-btn-xs" data-aksi="rencana-impor-penuh" ${tipAttr("Ganti seluruh Rencana SKP tahun ini dengan data dari OSDM (versi lama diarsipkan)", keadaan.sedangImpor)} ${keadaan.sedangImpor ? "disabled" : ""}>Impor Semua</button>
          <button type="button" class="jk-btn jk-btn-blue jk-btn-xs" data-aksi="rencana-sinkron-terpilih" ${tipAttr("Perbarui hanya RHK dan metadata yang dicentang tanpa mengarsipkan versi lama", !bisaSinkron || keadaan.sedangImpor)} ${!bisaSinkron || keadaan.sedangImpor ? "disabled" : ""}>Impor Terpilih</button>
        </div>`
      : `<button type="button" class="jk-btn jk-btn-blue jk-btn-xs" data-aksi="rencana-impor-penuh" ${tipAttr("Simpan seluruh RHK, indikator, BerAKHLAK, dan lampiran dari OSDM sebagai Rencana SKP aktif", keadaan.sedangImpor)} ${keadaan.sedangImpor ? "disabled" : ""}>Impor ${portalRencana.rhk.length} RHK ke ${esc(portalRencana.tahun)}</button>`;

    return `<div class="toolbar-besar">
      <div class="baris-ketat">
        <label class="baris-ketat teks-sekunder">Filter
          <select class="jk-select" data-aksi="rencana-filter">
            <option value="semua" ${keadaan.rencanaFilter === "semua" ? "selected" : ""}>Semua (${items.length})</option>
            <option value="perlu" ${keadaan.rencanaFilter === "perlu" ? "selected" : ""}>Beda / Perlu aksi</option>
            <option value="hanyaPortal" ${keadaan.rencanaFilter === "hanyaPortal" ? "selected" : ""}>Hanya di OSDM</option>
            <option value="hanyaDb" ${keadaan.rencanaFilter === "hanyaDb" ? "selected" : ""}>Hanya di Jejak Kinerja</option>
          </select>
        </label>
        <button type="button" class="jk-btn ${adaPerlu ? "jk-btn-white" : "jk-btn-hint"} jk-btn-xs" data-aksi="rencana-pilih-perlu" ${tipAttr("Centang semua bagian yang berbeda atau baru dari OSDM", !adaPerlu)} ${!adaPerlu ? "disabled" : ""}>Pilih beda/baru</button>
        <button type="button" class="jk-btn ${adaTerpilih ? "jk-btn-white" : "jk-btn-hint"} jk-btn-xs" data-aksi="rencana-kosongkan" ${tipAttr("Hapus semua centangan", !adaTerpilih)} ${!adaTerpilih ? "disabled" : ""}>Kosongkan</button>
      </div>
      ${tombolAksi}
    </div>
    ${portalRencana.dariEvalPeriodik ? `<div class="jk-callout jk-callout-yellow"><div class="jk-callout-isi">Sumber dari halaman Evaluasi: RHK tahunan atau BerAKHLAK &amp; Lampiran mungkin belum lengkap.</div></div>` : ""}
    ${kartuMeta}
    ${kartuRhk}`;
  }

  // ---------- Dialog Peringatan & Eksekusi Impor Aman ----------
  function mintaKonfirmasiImpor({ judul, pesan, detail = [], labelYa = "Ya, Lanjutkan Impor", jalankan }) {
    keadaan.peringatanImpor = { judul, pesan, detail, labelYa, jalankan };
    gambar();
  }

  async function jalankanKonfirmasiImpor() {
    const p = keadaan.peringatanImpor;
    if (!p || keadaan.sedangImpor) return;
    keadaan.sedangImpor = true;
    gambar();
    try {
      await p.jalankan();
    } finally {
      keadaan.sedangImpor = false;
      keadaan.progresImpor = null;
      keadaan.peringatanImpor = null;
      gambar();
    }
  }

  function rakitBarisDariModal(form, d) {
    const tanggal = L.normalisasiTanggal(form.tanggal);
    if (!tanggal) return { galat: "Tanggal di formulir portal tidak valid." };
    if (!form.namaAktivitas) return { galat: "Nama Aktivitas di formulir portal masih kosong." };
    const { nilai } = pilihanRhkImporModal(form, d);
    const isHoliday = nilai === "__libur__";
    const rhkId = nilai === "__libur__" || nilai === "__menunggu__" ? null : nilai;
    const deskripsi = (form.deskripsiTeks || form.namaAktivitas).slice(0, 2000);
    const qtyRaw = String(form.kuantitas ?? "").trim();
    const kuantitas = !isHoliday && qtyRaw !== "" && !Number.isNaN(Number(qtyRaw)) ? Number(qtyRaw) : null;
    const satuan = !isHoliday && form.satuan ? form.satuan.slice(0, 50) : null;
    const linkBukti = !isHoliday ? tautanSah(form.linkBukti) : null;
    return {
      baris: {
        tanggal,
        rhkId,
        indikatorTeks: !isHoliday && form.indikatorText ? form.indikatorText.trim().slice(0, 500) : null,
        isHoliday,
        namaAktivitas: form.namaAktivitas.slice(0, 300),
        deskripsi,
        kuantitas,
        satuan,
        linkBukti,
      },
    };
  }

  async function mintaImporModal(perbaruiId = null) {
    if (keadaan.sedangImpor || keadaan.status !== "siap") return;
    await segarkanDeteksiPortal();
    const form = keadaan.portal.form;
    if (!form) return info("Formulir portal tidak terbuka.");
    const { baris, galat } = rakitBarisDariModal(form, keadaan.data);
    if (galat) return info(galat);

    mintaKonfirmasiImpor({
      judul: perbaruiId ? "Perbarui Log di Jejak Kinerja" : "Impor Log dari Formulir",
      pesan: perbaruiId
        ? "Catatan log di Jejak Kinerja akan ditimpa sesuai isi formulir portal OSDM."
        : "Catatan log dari formulir portal OSDM akan disimpan ke Jejak Kinerja dan ditandai sudah di portal.",
      detail: [
        `Tanggal: ${baris.tanggal}`,
        `Aktivitas: ${baris.namaAktivitas}`,
        baris.isHoliday ? "Jenis: Hari Libur / Cuti" : baris.rhkId ? `RHK: ${rhkDari(baris.rhkId)?.code || "Terpilih"}` : "Status RHK: Menunggu RHK",
      ],
      labelYa: perbaruiId ? "Ya, Perbarui Jejak Kinerja" : "Ya, Impor Log",
      jalankan: async () => {
        const payload = { aksi: "imporLog", sumber: "modal", baris: [baris] };
        if (perbaruiId) payload.perbaruiId = perbaruiId;
        const r = await kirim(payload);
        if (!r.ok) return info(r.data?.galat || "Gagal mengimpor log dari formulir portal.");
        keadaan.targetTanggal = baris.tanggal;
        keadaan.tw = L.twDari(baris.tanggal);
        await muat(true);
        if (perbaruiId) info("Log Jejak Kinerja diperbarui dari formulir portal.");
        else if (r.data?.dilewatiDuplikat) info("Log sudah ada di Jejak Kinerja (dilewati).");
        else info(r.data?.menungguRhk ? "Log diimpor ke Jejak Kinerja (Menunggu RHK)." : "Log berhasil diimpor ke Jejak Kinerja.");
      },
    });
  }

  async function bukaPindaiKalender() {
    await segarkanDeteksiPortal();
    const all = keadaan.portal.allEvents;
    if (!all.length) {
      return info("Belum ada event kalender OSDM terbaca di halaman ini. Pastikan halaman Log Harian sudah termuat penuh.");
    }
    const bulanAwal = keadaan.portal.tanggalKalender ? keadaan.portal.tanggalKalender.slice(5, 7) : "";
    perbaruiPratinjauKalender(bulanAwal, "");
    gambar();
  }

  function perbaruiPratinjauKalender(bulan, defaultRhkId) {
    const disaring = L.saringEventKalender(keadaan.portal.allEvents, logRingkas(), { bulan });
    keadaan.imporKalender = {
      bulan,
      defaultRhkId,
      aktifKey: disaring[0]?.portalId || null,
      entri: disaring.map((e) => ({ ...e, terpilih: !e.sudahAda, customRhkId: null })),
    };
  }

  function ambilBarisKalenderLengkap(e, defaultRhkId) {
    const det = e?.portalId ? keadaan.detailPortalCache[e.portalId] : null;
    const isHoliday = det ? Boolean(det.isHoliday) : e.isHoliday;
    const deskripsi = det?.deskripsiTeks || e.deskripsi;
    const rhkTerpilih = isHoliday ? null : e.customRhkId !== null && e.customRhkId !== undefined ? e.customRhkId || null : det?.rhkId || defaultRhkId || null;
    const qtyNum = det && det.kuantitas !== undefined && det.kuantitas !== null && String(det.kuantitas).trim() !== "" && !Number.isNaN(Number(det.kuantitas)) ? Number(det.kuantitas) : null;
    const kuantitas = isHoliday ? null : det ? qtyNum : 1;
    const satuan = isHoliday ? null : det ? (det.satuan ? det.satuan.slice(0, 50) : null) : "Kegiatan";
    const linkBukti = !isHoliday ? tautanSah(det?.linkBukti) : null;
    return {
      tanggal: det?.tanggal || e.tanggal,
      rhkId: rhkTerpilih,
      indikatorTeks: !isHoliday && det?.indikatorText ? det.indikatorText.trim().slice(0, 500) : null,
      isHoliday,
      namaAktivitas: (det?.namaAktivitas || e.namaAktivitas).slice(0, 300),
      deskripsi: (deskripsi || det?.namaAktivitas || e.namaAktivitas).slice(0, 2000),
      kuantitas,
      satuan,
      linkBukti,
    };
  }

  function mintaImporKalender() {
    if (keadaan.sedangImpor || !keadaan.imporKalender) return;
    const { defaultRhkId, entri } = keadaan.imporKalender;
    const dipilih = entri.filter((e) => e.terpilih);
    if (!dipilih.length) return info("Pilih minimal satu log untuk diimpor.");

    const entriBaru = dipilih.filter((e) => !e.sudahAda || !e.duplikatId);
    const entriPerbarui = dipilih.filter((e) => e.sudahAda && e.duplikatId);
    const barisSiap = dipilih.map((e) => ambilBarisKalenderLengkap(e, defaultRhkId));
    const kerjaTanpaRhk = barisSiap.filter((b) => !b.isHoliday && !b.rhkId).length;
    const masihTerpotong = dipilih.filter(
      (e) =>
        !keadaan.detailPortalCache[e.portalId] &&
        L.idLogKerjaDariEvent(e.portalId) &&
        (L.indikasiTerpotongKalender(e.deskripsi) || /\.\.\.$|…$/.test(e.namaAktivitas)),
    ).length;
    const perbaruiTanpaDetail = entriPerbarui.some(
      (e) => !e.isHoliday && (!e.portalId || !keadaan.detailPortalCache[e.portalId]),
    );
    const detail = [`Jumlah log terpilih: ${dipilih.length} entri`];
    if (entriBaru.length > 0) detail.push(`Log baru (ditambahkan): ${entriBaru.length} log`);
    if (entriPerbarui.length > 0) detail.push(`Log sudah ada (diperbarui dari OSDM): ${entriPerbarui.length} log`);
    if (kerjaTanpaRhk > 0) detail.push(`${kerjaTanpaRhk} log kerja akan berstatus Menunggu RHK (petakan di /log/petakan).`);
    if (masihTerpotong > 0) {
      detail.push(
        `${masihTerpotong} entri belum diambil detail penuhnya (masih cuplikan kalender OSDM); klik "Ambil detail utuh" sebelum mengimpor agar RHK, Output SKP, kuantitas, satuan, dan tautan bukti ikut terbawa.`,
      );
    }
    if (perbaruiTanpaDetail) {
      detail.push(
        "Untuk log yang sudah ada tetapi belum diambil detail utuhnya, hanya tanggal, aktivitas, deskripsi, dan RHK (bila dipilih) yang diperbarui agar kuantitas, satuan, dan tautan lama tidak kosong.",
      );
    }

    const pesan =
      entriPerbarui.length > 0 && entriBaru.length > 0
        ? "Log baru akan disimpan dan log yang sudah ada akan diperbarui sesuai data OSDM, lalu ditandai sudah di portal."
        : entriPerbarui.length > 0
          ? "Data log terpilih yang sudah ada di Jejak Kinerja akan diperbarui sesuai data OSDM dan ditandai sudah di portal."
          : "Data log terpilih dari kalender OSDM akan disimpan ke database Jejak Kinerja dan ditandai sudah di portal.";

    mintaKonfirmasiImpor({
      judul: "Impor Massal Log Kalender",
      pesan,
      detail,
      labelYa: `Ya, Impor ${dipilih.length} Log`,
      jalankan: async () => {
        let tersimpan = 0;
        let diperbarui = 0;
        let dilewatiDuplikat = 0;
        let menungguRhk = 0;
        let gagal = 0;
        let galatPertama = "";

        if (entriBaru.length > 0) {
          const barisBaru = entriBaru.map((e) => ambilBarisKalenderLengkap(e, defaultRhkId));
          const r = await kirim({ aksi: "imporLog", sumber: "kalender", baris: barisBaru });
          if (!r.ok) {
            gagal += entriBaru.length;
            galatPertama = r.data?.galat || "Gagal mengimpor log baru.";
          } else {
            tersimpan += r.data?.tersimpan ?? 0;
            dilewatiDuplikat += r.data?.dilewatiDuplikat ?? 0;
            menungguRhk += r.data?.menungguRhk ?? 0;
          }
        }

        if (entriPerbarui.length > 0) {
          keadaan.progresImpor = { selesai: 0, total: entriPerbarui.length };
          gambar();
          for (const e of entriPerbarui) {
            const baris = ambilBarisKalenderLengkap(e, defaultRhkId);
            const adaDetail = Boolean(e.portalId && keadaan.detailPortalCache[e.portalId]);
            const payload = {
              aksi: "imporLog",
              sumber: "kalender",
              perbaruiId: e.duplikatId,
              baris: [baris],
            };
            if (!adaDetail && !baris.isHoliday) {
              payload.kolom = ["tanggal", "namaAktivitas", "deskripsi", ...(baris.rhkId ? ["rhkId"] : [])];
            }
            const r = await kirim(payload);
            if (!r.ok) {
              gagal++;
              if (!galatPertama) galatPertama = r.data?.galat || "Gagal memperbarui log.";
            } else {
              diperbarui += r.data?.diperbarui ?? 1;
              menungguRhk += r.data?.menungguRhk ?? 0;
            }
            keadaan.progresImpor.selesai++;
            gambar();
          }
        }

        if (tersimpan === 0 && diperbarui === 0 && gagal > 0) {
          return info(galatPertama || "Gagal mengimpor log kalender.");
        }

        keadaan.imporKalender = null;
        await muat(true);
        const bagian = [];
        if (tersimpan > 0 || (!diperbarui && !gagal)) bagian.push(`${tersimpan} log diimpor`);
        if (diperbarui > 0) bagian.push(`${diperbarui} log diperbarui`);
        if (dilewatiDuplikat > 0) bagian.push(`${dilewatiDuplikat} duplikat dilewati`);
        if (menungguRhk > 0) bagian.push(`${menungguRhk} Menunggu RHK (/log/petakan)`);
        if (gagal > 0) bagian.push(`${gagal} gagal (${galatPertama})`);
        info(bagian.join(" · ") + ".");
      },
    });
  }

  // ---------- Baca Detail Utuh Read-Only dari OSDM (DOMParser aman) ----------
  async function ambilDetailLogOsdm(portalId) {
    const idKerja = L.idLogKerjaDariEvent(portalId);
    if (!idKerja) return null;
    if (keadaan.detailPortalCache[portalId]) return keadaan.detailPortalCache[portalId];
    const url = `${location.origin}/skp/pegawai/logharian/getDataAjax?t_harian_log_id=${encodeURIComponent(idKerja)}`;
    const res = await fetch(url, { credentials: "same-origin", headers: { "X-Requested-With": "XMLHttpRequest" } });
    if (!res.ok) return null;
    const html = await res.text();
    const doc = new DOMParser().parseFromString(html, "text/html");
    const q = (id) => doc.getElementById(id);
    const tgl = L.normalisasiTanggal(q("update_tanggal")?.value || q("update_tanggal")?.getAttribute("value") || "") || "";
    const akt = (q("update_aktivitas")?.value || q("update_aktivitas")?.getAttribute("value") || "").trim();
    const deskHtml = q("update_deskripsi")?.value || q("update_deskripsi")?.textContent || "";
    const deskTeks = L.htmlKeTeks(deskHtml);
    const sel = q("update_indikator");
    let indVal = "";
    let indTeks = "";
    let indGroup = "";
    if (sel) {
      const dropdownRhk = ekstrakDropdownRhkDariSelect(sel);
      if (dropdownRhk.length) keadaan.portal.dropdownRhk = dropdownRhk;
      const optSelected = Array.from(sel.options || []).find((o) => o.selected || o.hasAttribute("selected")) || sel.options?.[sel.selectedIndex];
      indVal = optSelected?.value || sel.value || "";
      indTeks = indVal ? (optSelected?.textContent || "").trim() : "";
      indGroup = indVal ? bacaOptgroup(optSelected) : "";
    }
    const qty = (q("update_kuantitas_output")?.value || q("update_kuantitas_output")?.getAttribute("value") || "").trim();
    const sat = (q("update_satuan_output")?.value || q("update_satuan_output")?.getAttribute("value") || "").trim();
    const link = (q("update_link")?.value || q("update_link")?.getAttribute("value") || "").trim();
    const cocokRhk = indVal ? L.cocokkanRhkDariTeks(indTeks, keadaan.data?.rhk || [], indGroup) : null;
    const isHoliday = !indVal && /^(libur|cuti)\b/i.test(akt);
    const hasil = {
      tanggal: tgl,
      namaAktivitas: akt,
      deskripsiHtml: deskHtml,
      deskripsiTeks: deskTeks,
      indikatorValue: indVal,
      indikatorText: indTeks,
      indikatorGroup: indGroup,
      rhkId: cocokRhk ? cocokRhk.id : null,
      kuantitas: qty,
      satuan: sat,
      linkBukti: link,
      isHoliday,
    };
    keadaan.detailPortalCache[portalId] = hasil;
    return hasil;
  }

  async function ambilBanyakDetailLogOsdm(portalIds) {
    if (keadaan.sedangAmbilDetail) return;
    const unik = [...new Set((portalIds || []).filter((id) => L.idLogKerjaDariEvent(id) && !keadaan.detailPortalCache[id]))];
    if (!unik.length) return info("Semua detail log kerja OSDM yang dipilih sudah termuat.");
    keadaan.sedangAmbilDetail = true;
    keadaan.progresDetail = { selesai: 0, total: unik.length };
    gambar();
    try {
      for (const pid of unik) {
        await ambilDetailLogOsdm(pid).catch(() => null);
        keadaan.progresDetail.selesai++;
        gambar();
        if (keadaan.progresDetail.selesai < unik.length) await tunggu(120);
      }
      info(`Detail utuh ${keadaan.progresDetail.selesai} log berhasil diambil dari OSDM.`);
    } finally {
      keadaan.sedangAmbilDetail = false;
      gambar();
    }
  }

  async function ambilDetailRealisasiOsdm(hasilKerjaId, aksiRealisasi = null) {
    if (!/^\d+$/.test(String(hasilKerjaId || ""))) return null;
    const kunci = kunciRealDetail(hasilKerjaId);
    if (keadaan.realDetailCache[kunci]) return keadaan.realDetailCache[kunci];
    const bridge = await bacaBridge({ realisasiFnNama: aksiRealisasi || undefined });
    const kandidatUrl = L.kandidatUrlDetailRealisasi({
      origin: location.origin,
      pathname: location.pathname,
      hasilKerjaId,
      sumberFn: bridge?.realisasiFnSumber || "",
    });
    for (const url of kandidatUrl) {
      let res;
      try {
        res = await fetch(url, { credentials: "same-origin", headers: { "X-Requested-With": "XMLHttpRequest" } });
      } catch {
        continue;
      }
      if (!res.ok) continue;
      const html = await res.text();
      const doc = new DOMParser().parseFromString(html, "text/html");
      const teksEl = fieldTeksRealisasi(doc);
      if (!teksEl) continue;
      const linkEl = fieldLinkRealisasi(doc);
      const teksRaw = (teksEl.value || teksEl.textContent || "").trim();
      const linkBukti = (linkEl?.value || linkEl?.getAttribute("value") || "").trim();
      keadaan.realDetailCache[kunci] = { teksRaw, linkBukti };
      return keadaan.realDetailCache[kunci];
    }
    return null;
  }

  async function ambilSemuaDetailRealisasiOsdm() {
    if (keadaan.sedangAmbilDetail) return;
    const peta = new Map();
    for (const x of keadaan.portal.tabelRhk) {
      if (x.hasilKerjaId && !keadaan.realDetailCache[kunciRealDetail(x.hasilKerjaId)] && !peta.has(x.hasilKerjaId)) {
        peta.set(x.hasilKerjaId, x.aksiRealisasi || null);
      }
    }
    const daftar = Array.from(peta.entries());
    if (!daftar.length) return info("Semua teks realisasi dari modal OSDM sudah termuat.");
    keadaan.sedangAmbilDetail = true;
    keadaan.progresDetail = { selesai: 0, total: daftar.length };
    gambar();
    try {
      for (const [id, aksiFn] of daftar) {
        await ambilDetailRealisasiOsdm(id, aksiFn).catch(() => null);
        keadaan.progresDetail.selesai++;
        gambar();
        if (keadaan.progresDetail.selesai < daftar.length) await tunggu(120);
      }
      info(`Detail ${keadaan.progresDetail.selesai} realisasi OSDM berhasil dimuat.`);
    } finally {
      keadaan.sedangAmbilDetail = false;
      gambar();
    }
  }

  function mintaImporDariBanding() {
    const d = keadaan.data;
    const aktif = konteksBandingAktif(d);
    if (!aktif.osdm) return info("Tidak ada data OSDM pada item ini.");
    const kolomAktif = Object.keys(keadaan.kolomDipilih).filter((k) => keadaan.kolomDipilih[k]);
    if (!kolomAktif.length) return info("Pilih minimal satu kolom untuk disimpan ke Jejak Kinerja.");
    if (!aktif.jk && (!keadaan.kolomDipilih.tanggal || !keadaan.kolomDipilih.namaAktivitas)) {
      return info("Log baru mewajibkan kolom Tanggal dan Nama Aktivitas dicentang.");
    }

    const osdm = aktif.osdm;
    const jk = aktif.jk;
    const rhkPilihan = pilihanRhkImporModal(osdm, d).nilai;
    const rhkBaruId = rhkPilihan === "__libur__" || rhkPilihan === "__menunggu__" ? null : rhkPilihan;
    const isHolidayBaru = rhkPilihan === "__libur__";

    const selTanggal = keadaan.kolomDipilih.tanggal ? L.normalisasiTanggal(osdm.tanggal) : jk?.tanggal;
    const selNama = keadaan.kolomDipilih.namaAktivitas ? String(osdm.namaAktivitas || "").trim() : jk?.namaAktivitas;
    const selDesk = keadaan.kolomDipilih.deskripsi
      ? L.htmlKeTeks(osdm.deskripsiHtml || osdm.deskripsiTeks || osdm.deskripsi || "") || selNama
      : jk?.deskripsi || selNama;
    if (!selTanggal) return info("Tanggal tidak valid.");
    if (!selNama) return info("Nama Aktivitas masih kosong.");

    const selIsHoliday = keadaan.kolomDipilih.rhkId ? isHolidayBaru : Boolean(jk?.isHoliday);
    const selRhkId = keadaan.kolomDipilih.rhkId ? rhkBaruId : jk?.rhkId || null;
    const selIndikatorTeks = selIsHoliday
      ? null
      : keadaan.kolomDipilih.indikatorTeks
        ? osdm.indikatorText
          ? String(osdm.indikatorText).trim().slice(0, 500)
          : null
        : jk?.indikatorTeks
          ? String(jk.indikatorTeks).trim().slice(0, 500)
          : null;
    const qtyNum = osdm.kuantitas !== undefined && osdm.kuantitas !== null && String(osdm.kuantitas).trim() !== "" && !Number.isNaN(Number(osdm.kuantitas)) ? Number(osdm.kuantitas) : null;
    const selKuantitas = selIsHoliday ? null : keadaan.kolomDipilih.kuantitas ? qtyNum : jk?.kuantitas ?? null;
    const selSatuan = selIsHoliday ? null : keadaan.kolomDipilih.satuan ? (osdm.satuan ? String(osdm.satuan).slice(0, 50) : null) : jk?.satuan || null;
    const rawLink = osdm.linkBukti ? String(osdm.linkBukti).trim() : "";
    const linkSah = /^https:\/\//i.test(rawLink) ? rawLink.slice(0, 500) : null;
    const selLink = selIsHoliday ? null : keadaan.kolomDipilih.linkBukti ? linkSah : null;

    const baris = {
      tanggal: selTanggal,
      rhkId: selRhkId,
      indikatorTeks: selIndikatorTeks,
      isHoliday: selIsHoliday,
      namaAktivitas: selNama.slice(0, 300),
      deskripsi: String(selDesk || selNama).slice(0, 2000),
      kuantitas: selKuantitas,
      satuan: selSatuan,
      linkBukti: selLink,
    };

    const rincianLabel = {
      tanggal: "Tanggal",
      namaAktivitas: "Nama Aktivitas",
      deskripsi: "Deskripsi",
      rhkId: "SKP / RHK",
      indikatorTeks: "Output / Indikator SKP",
      kuantitas: "Kuantitas Output",
      satuan: "Satuan",
      linkBukti: "Link / Tautan",
    };

    mintaKonfirmasiImpor({
      judul: jk ? "Perbarui Kolom Log Tersimpan" : "Impor Log Pilihan ke Jejak Kinerja",
      pesan: jk
        ? "Hanya kolom yang Anda centang di Jejak Kinerja akan diperbarui dari data OSDM."
        : "Log baru akan disimpan ke Jejak Kinerja memakai kolom yang Anda centang.",
      detail: [
        `Tanggal: ${baris.tanggal}`,
        `Aktivitas: ${baris.namaAktivitas}`,
        `Kolom dipilih: ${kolomAktif.map((k) => rincianLabel[k] || k).join(", ")}`,
      ],
      labelYa: jk ? "Ya, Perbarui Jejak Kinerja" : "Ya, Impor Log",
      jalankan: async () => {
        const payload = { aksi: "imporLog", sumber: aktif.portalId ? "kalender" : "modal", baris: [baris] };
        if (jk) {
          payload.perbaruiId = jk.id;
          payload.kolom = kolomAktif;
        }
        const r = await kirim(payload);
        if (!r.ok) return info(r.data?.galat || "Gagal menyimpan log pilihan ke Jejak Kinerja.");
        keadaan.targetTanggal = baris.tanggal;
        keadaan.tw = L.twDari(baris.tanggal);
        await muat(true);
        info(jk ? "Kolom log terpilih di Jejak Kinerja berhasil diperbarui." : "Log berhasil diimpor ke Jejak Kinerja.");
      },
    });
  }

  async function isiFormDariBanding() {
    const aktif = konteksBandingAktif(keadaan.data);
    if (!aktif.jk) return info("Tidak ada data log Jejak Kinerja pada item ini.");
    const kolomAktif = Object.keys(keadaan.kolomDipilih).filter((k) => keadaan.kolomDipilih[k]);
    if (!kolomAktif.length) return info("Pilih minimal satu kolom untuk diisikan ke formulir OSDM.");
    const ok = await isiLog(aktif.jk, new Set(kolomAktif));
    if (ok && keadaan.jendelaBesar) setJendelaBesar(false);
  }

  function mintaImporRealisasiBesar(key) {
    const d = keadaan.data;
    const { tabelRhk } = keadaan.portal;
    const semua = L.statusSinkronRealisasi({ portalItems: tabelRhk, daftarRhk: d.rhk, realisasiDb: d.realisasi }).items.map(gabungRealisasiDenganDetail);
    const item = semua.find((x, i) => (x.rhkId || `portal-${i}`) === key);
    if (!item || !item.rhkId) return info("RHK pada baris ini belum ada di Jejak Kinerja. Klik Impor RHK dari tabel OSDM dulu.");
    const kol = pilihanKolomRealisasi(key);
    const payloadItem = { rhkId: item.rhkId };
    const bagian = [];
    if (kol.teks && item.teksPortal) {
      payloadItem.teks = item.teksPortal;
      bagian.push("Narasi Realisasi");
    }
    if (kol.linkBukti && item.linkPortal) {
      if (!/^https:\/\//i.test(item.linkPortal)) return info("Link bukti harus diawali https:// untuk disimpan ke Jejak Kinerja.");
      payloadItem.linkBukti = item.linkPortal.slice(0, 500);
      bagian.push("Link Bukti");
    }
    if (!bagian.length) return info("Tidak ada kolom OSDM yang dipilih atau terisi untuk diimpor.");

    mintaKonfirmasiImpor({
      judul: `Perbarui ${item.rhkCode || "RHK"} (${d.tw})`,
      pesan: "Data terpilih dari OSDM akan disimpan ke Jejak Kinerja.",
      detail: [`RHK: ${item.rhkCode || "-"}`, `Kolom dipilih: ${bagian.join(", ")}`],
      labelYa: "Ya, Simpan Pilihan",
      jalankan: async () => {
        const r = await kirim({ aksi: "imporRealisasi", tahun: d.tahun, periode: d.tw, items: [payloadItem] });
        if (!r.ok) return info(r.data?.galat || "Gagal menyimpan realisasi ke Jejak Kinerja.");
        await muat(true);
        info(`${bagian.join(" & ")} ${item.rhkCode} diperbarui di Jejak Kinerja.`);
      },
    });
  }

  async function isiRealisasiDariBesar(key) {
    const d = keadaan.data;
    const { tabelRhk } = keadaan.portal;
    const semua = L.statusSinkronRealisasi({ portalItems: tabelRhk, daftarRhk: d.rhk, realisasiDb: d.realisasi }).items.map(gabungRealisasiDenganDetail);
    const item = semua.find((x, i) => (x.rhkId || `portal-${i}`) === key);
    if (!item || !item.rhkId) return info("Data realisasi Jejak Kinerja untuk RHK ini tidak ditemukan.");
    const kol = pilihanKolomRealisasi(key);
    if (!kol.teks && !kol.linkBukti) return info("Pilih minimal Narasi atau Link Bukti.");

    let modal = modalRealisasiTerbuka();
    const cocokModal = (m) => {
      if (!m) return false;
      const judul = fieldHasilKerjaRealisasi(m)?.value ?? "";
      const rhkModal = L.cocokkanRhkRealisasi(judul, d.rhk);
      return rhkModal && rhkModal.id === item.rhkId;
    };
    if (!cocokModal(modal) && item.hasilKerjaId) {
      aksiHalaman({ aksi: "buka_realisasi", hasilKerjaId: item.hasilKerjaId, fnNama: item.aksiRealisasi || undefined });
      for (let t = 0; t < 3000; t += 120) {
        await tunggu(120);
        const m = modalRealisasiTerbuka();
        if (m && fieldTeksRealisasi(m) && cocokModal(m)) {
          modal = m;
          break;
        }
      }
    }
    if (!modal || !cocokModal(modal)) {
      return info(`Buka formulir realisasi ${item.rhkCode} di tabel portal, lalu coba lagi.`);
    }
    if (kol.teks && item.teksDb) setNilai(fieldTeksRealisasi(modal), item.teksDb);
    if (kol.linkBukti && item.linkDb) setNilai(fieldLinkRealisasi(modal), item.linkDb);
    setJendelaBesar(false);
    info(`Realisasi ${item.rhkCode} terisi ke formulir OSDM. Periksa, lalu tekan Simpan di portal.`);
  }

  async function mintaTambahRhkGabung(daftarPortalRhk = null) {
    if (keadaan.sedangImpor) return;
    await segarkanDeteksiPortal();
    const { tabelRhk, dropdownRhk, pegawai, tahunPortal } = keadaan.portal;
    const d = keadaan.data;
    let sumber = [];
    if (Array.isArray(daftarPortalRhk) && daftarPortalRhk.length) {
      sumber = daftarPortalRhk;
    } else if (tabelRhk.length) {
      sumber = L.ringkasSinkronDropdownRhk(tabelRhk, d?.rhk).kandidatGabung;
    } else if (dropdownRhk.length) {
      sumber = L.ringkasSinkronDropdownRhk(dropdownRhk, d?.rhk).kandidatGabung;
    }
    if (!sumber.length) return info("Semua RHK & Output dari OSDM sudah ada di Rencana SKP aktif.");
    const tahun = d?.tahun || tahunPortal || new Date().getFullYear();
    const ringkas = L.ringkasSinkronDropdownRhk(sumber, d?.rhk);

    mintaKonfirmasiImpor({
      judul: `Sinkronkan ${sumber.length} RHK & Output`,
      pesan: "RHK dan Output/Indikator dari OSDM yang belum ada di Jejak Kinerja akan ditambahkan ke Rencana SKP aktif tanpa mengarsipkan RHK yang sudah ada.",
      detail: [
        `Tahun Rencana SKP: ${tahun}`,
        ...(ringkas.rhkBaru ? [`RHK baru: ${ringkas.rhkBaru}`] : []),
        ...(ringkas.rhkKurangOutput ? [`RHK dilengkapi output-nya: ${ringkas.rhkKurangOutput}`] : []),
        ...sumber.slice(0, 4).map((r) => `• ${r.jenis}: ${r.shortTitle || r.title} (${(r.indikator || []).length} output)`),
        ...(sumber.length > 4 ? [`…dan ${sumber.length - 4} RHK lainnya`] : []),
      ],
      labelYa: "Ya, Tambahkan",
      jalankan: async () => {
        const r = await kirim({
          aksi: "imporRhk",
          mode: "gabung",
          tahun,
          ...(pegawai ? { pegawai } : {}),
          rhk: sumber.map((x) => ({
            code: x.code,
            jenis: x.jenis,
            title: x.title,
            shortTitle: x.shortTitle,
            penugasanDari: x.penugasanDari || [],
            indikator: x.indikator || [],
          })),
        });
        if (!r.ok) return info(r.data?.galat || "Gagal menambahkan RHK & Output baru dari OSDM.");
        keadaan.modalRhkPilihan = null;
        await muat(true);
        const tambahRhk = r.data?.ditambahkan ?? 0;
        const tambahInd = r.data?.indikatorDitambahkan ?? 0;
        const bagian = [];
        if (tambahRhk) bagian.push(`${tambahRhk} RHK baru`);
        if (tambahInd) bagian.push(`${tambahInd} output baru`);
        info(bagian.length ? `${bagian.join(" dan ")} ditambahkan ke Rencana SKP aktif.` : "Semua RHK & Output OSDM sudah lengkap di Jejak Kinerja.");
      },
    });
  }

  function rakitRhkPayloadDariPortal(sumberPortal, petaRhkId = null) {
    return sumberPortal.map((x) => ({
      ...(petaRhkId && petaRhkId.get(x.code) ? { rhkId: petaRhkId.get(x.code) } : {}),
      code: x.code,
      jenis: x.jenis,
      title: x.title,
      shortTitle: x.shortTitle,
      penugasanDari: x.penugasanDari || [],
      rhkPimpinan: x.rhkPimpinan || null,
      indikator: x.indikator || [],
      ...(Array.isArray(x.indikatorTerstruktur) ? { indikatorTerstruktur: x.indikatorTerstruktur } : {}),
      ...(x.targetDeskripsi ? { targetDeskripsi: x.targetDeskripsi } : {}),
    }));
  }

  async function mintaSinkronRencanaTerpilih() {
    if (keadaan.sedangImpor) return;
    await segarkanDeteksiPortal();
    const portalRencana = keadaan.portal.rencana;
    if (!portalRencana?.rhk?.length) return info("Tabel Rencana SKP OSDM tidak ditemukan di halaman ini.");

    const d = keadaan.data;
    const analisis = statusRencanaSekarang(d);
    const { items, metadata } = analisis;
    const itemDipilih = items.filter((it, idx) => rhkTerpilih(it, idx));
    const metaDipilih = metadata.filter((m) => metaTerpilih(m)).map((m) => m.field);

    if (!itemDipilih.length && !metaDipilih.length) {
      return info("Pilih minimal satu RHK atau bagian metadata untuk disinkronkan.");
    }

    const petaPortalByCode = new Map(portalRencana.rhk.map((r) => [r.code, r]));
    const petaRhkId = new Map();
    const rhkTerpilihPortal = [];
    for (const it of itemDipilih) {
      const asal = petaPortalByCode.get(it.portalCode);
      if (!asal) continue;
      if (it.rhkId) petaRhkId.set(asal.code, it.rhkId);
      rhkTerpilihPortal.push(asal);
    }

    const tahun = portalRencana.tahun || d?.tahun || new Date().getFullYear();
    const labelMeta = metadata.filter((m) => metaDipilih.includes(m.field)).map((m) => m.label);
    const jmlUpdate = itemDipilih.filter((x) => x.status === "beda" || x.status === "sesuai").length;
    const jmlBaru = itemDipilih.filter((x) => x.status === "hanyaPortal").length;

    mintaKonfirmasiImpor({
      judul: `Impor Terpilih Rencana SKP ${tahun}`,
      pesan:
        "Perubahan RHK dan metadata terpilih akan disimpan in-place ke Rencana SKP aktif tanpa mengarsipkan versi lama (log harian & realisasi tetap terhubung).",
      detail: [
        `Tahun Rencana SKP: ${tahun} (${portalRencana.pendekatan})`,
        ...(jmlUpdate ? [`Perbarui in-place: ${jmlUpdate} RHK`] : []),
        ...(jmlBaru ? [`Tambah baru: ${jmlBaru} RHK`] : []),
        ...(labelMeta.length ? [`Perbarui metadata: ${labelMeta.join(", ")}`] : []),
        ...(analisis.ringkas.hanyaDb ? [`${analisis.ringkas.hanyaDb} RHK hanya di Jejak Kinerja tidak akan dihapus.`] : []),
      ],
      labelYa: "Ya, Impor Terpilih",
      jalankan: async () => {
        const r = await kirim({
          aksi: "imporRhk",
          mode: "sinkron",
          tahun,
          periode: portalRencana.periode,
          pendekatan: portalRencana.pendekatan,
          pegawai: portalRencana.pegawai,
          pejabatPenilai: portalRencana.pejabatPenilai,
          perilaku: portalRencana.perilaku,
          lampiran: portalRencana.lampiran,
          perbaruiMetadata: metaDipilih,
          rhk: rakitRhkPayloadDariPortal(rhkTerpilihPortal, petaRhkId),
        });
        if (!r.ok) return info(r.data?.galat || "Gagal menyinkronkan Rencana SKP dari OSDM.");
        await muat(true);
        const bagian = [];
        if (r.data?.diperbarui) bagian.push(`${r.data.diperbarui} RHK diperbarui`);
        if (r.data?.ditambahkan) bagian.push(`${r.data.ditambahkan} RHK ditambahkan`);
        if (r.data?.metadataDiperbarui?.length) bagian.push(`${r.data.metadataDiperbarui.length} metadata diperbarui`);
        info(bagian.length ? `${bagian.join(", ")}.` : "Rencana SKP berhasil disinkronkan.");
      },
    });
  }

  async function mintaImporRencanaPenuh() {
    if (keadaan.sedangImpor) return;
    await segarkanDeteksiPortal();
    const portalRencana = keadaan.portal.rencana;
    if (!portalRencana?.rhk?.length) {
      return mintaImporRhk();
    }
    const tahun = portalRencana.tahun || keadaan.data?.tahun || new Date().getFullYear();
    const utama = portalRencana.rhk.filter((r) => r.jenis === "Utama").length;
    const tambahan = portalRencana.rhk.filter((r) => r.jenis === "Tambahan").length;
    const detail = [
      `Tahun Rencana SKP: ${tahun} (${portalRencana.pendekatan})`,
      `Total RHK terbaca: ${portalRencana.rhk.length} (${utama} Utama, ${tambahan} Tambahan)`,
      ...(portalRencana.perilaku.length ? [`Perilaku kerja: ${portalRencana.perilaku.length} aspek BerAKHLAK`] : []),
      "Jika Rencana SKP aktif tahun ini sudah ada, versi lama akan diarsipkan dan log/realisasi berkode sama dipindahkan otomatis.",
    ];
    if (portalRencana.dariEvalPeriodik) {
      detail.push("Catatan: halaman Evaluasi mungkin hanya memuat sebagian RHK tahunan.");
    }
    mintaKonfirmasiImpor({
      judul: "Impor Semua Rencana SKP",
      pesan: `Seluruh daftar RHK, indikator, pejabat penilai, perilaku kerja, dan lampiran dari OSDM akan disimpan sebagai Rencana SKP aktif tahun ${tahun}.`,
      detail,
      labelYa: `Ya, Impor ${portalRencana.rhk.length} RHK`,
      jalankan: async () => {
        const r = await kirim({
          aksi: "imporRhk",
          mode: "ganti",
          tahun,
          periode: portalRencana.periode,
          pendekatan: portalRencana.pendekatan,
          pegawai: portalRencana.pegawai,
          pejabatPenilai: portalRencana.pejabatPenilai,
          perilaku: portalRencana.perilaku,
          lampiran: portalRencana.lampiran,
          rhk: rakitRhkPayloadDariPortal(portalRencana.rhk),
        });
        if (!r.ok) return info(r.data?.galat || "Gagal mengimpor Rencana SKP dari OSDM.");
        await muat(true);
        info(`${r.data?.jumlahRhk ?? portalRencana.rhk.length} RHK berhasil diimpor dari portal OSDM.`);
      },
    });
  }

  async function mintaImporRhk() {
    if (keadaan.sedangImpor) return;
    await segarkanDeteksiPortal();
    if (keadaan.portal.rencana?.rhk?.length) {
      return mintaImporRencanaPenuh();
    }
    const { tabelRhk, pegawai, tahunPortal } = keadaan.portal;
    if (!tabelRhk.length) return info("Tabel RHK OSDM tidak ditemukan di halaman ini.");
    const tahun = keadaan.data?.tahun || tahunPortal || new Date().getFullYear();
    const detail = [
      `Tahun Rencana SKP: ${tahun}`,
      `Total RHK terbaca: ${tabelRhk.length} (${tabelRhk.filter((r) => r.jenis === "Utama").length} Utama, ${tabelRhk.filter((r) => r.jenis === "Tambahan").length} Tambahan)`,
      "Jika Rencana SKP aktif tahun ini sudah ada, versi lama akan diarsipkan dan log/realisasi berkode sama dipindahkan otomatis.",
    ];
    if (L.adalahHalamanEvaluasi(location.pathname + location.search, judulHalamanPortal())) {
      detail.push("Catatan: halaman Evaluasi mungkin hanya memuat sebagian RHK tahunan; gunakan \"Tambah RHK baru\" jika hanya ingin melengkapi RHK yang kurang.");
    }
    mintaKonfirmasiImpor({
      judul: "Impor RHK dari Tabel OSDM",
      pesan: "Daftar RHK dan indikator dari halaman OSDM akan disimpan sebagai Rencana SKP aktif di Jejak Kinerja.",
      detail,
      labelYa: `Ya, Impor ${tabelRhk.length} RHK`,
      jalankan: async () => {
        const r = await kirim({
          aksi: "imporRhk",
          mode: "ganti",
          tahun,
          ...(pegawai ? { pegawai } : {}),
          rhk: tabelRhk.map((x) => ({
            code: x.code,
            jenis: x.jenis,
            title: x.title,
            shortTitle: x.shortTitle,
            penugasanDari: x.penugasanDari,
            indikator: x.indikator,
          })),
        });
        if (!r.ok) return info(r.data?.galat || "Gagal mengimpor RHK dari OSDM.");
        await muat(true);
        info(`${r.data?.jumlahRhk ?? tabelRhk.length} RHK berhasil diimpor dari portal OSDM.`);
      },
    });
  }

  async function mintaImporRealisasiModal(rhkId) {
    if (keadaan.sedangImpor || keadaan.status !== "siap") return;
    const modal = modalRealisasiTerbuka();
    const teks = (fieldTeksRealisasi(modal)?.value || "").trim();
    const linkRaw = (fieldLinkRealisasi(modal)?.value || "").trim();
    const linkSah = /^https:\/\//i.test(linkRaw) ? linkRaw.slice(0, 500) : null;
    const rhk = rhkDari(rhkId);
    if (!modal || !rhk || (!teks && !linkSah)) return info("Isian realisasi maupun tautan bukti di modal OSDM masih kosong.");

    const d = keadaan.data;
    const itemPayload = { rhkId: rhk.id };
    if (teks) itemPayload.teks = teks;
    if (linkSah) itemPayload.linkBukti = linkSah;

    mintaKonfirmasiImpor({
      judul: `Impor Realisasi ${rhk.code} (${d.tw})`,
      pesan: `Isian realisasi ${d.tw} tahun ${d.tahun} untuk ${rhk.code} di database Jejak Kinerja akan disimpan/ditimpa dari modal OSDM.`,
      detail: [
        `RHK: ${rhk.code} · ${rhk.shortTitle || rhk.title}`,
        ...(teks ? [`Panjang narasi: ${teks.length} karakter`] : []),
        ...(linkSah ? [`Link bukti: ${linkSah}`] : []),
      ],
      labelYa: "Ya, Simpan Realisasi",
      jalankan: async () => {
        const r = await kirim({ aksi: "imporRealisasi", tahun: d.tahun, periode: d.tw, items: [itemPayload] });
        if (!r.ok) return info(r.data?.galat || "Gagal mengimpor realisasi.");
        await muat(true);
        info(`Realisasi ${rhk.code} (${d.tw}) disimpan ke Jejak Kinerja.`);
      },
    });
  }

  async function mintaImporRealisasiTabel() {
    if (keadaan.sedangImpor || keadaan.status !== "siap") return;
    await segarkanDeteksiPortal();
    const d = keadaan.data;
    const { items } = L.statusSinkronRealisasi({
      portalItems: keadaan.portal.tabelRhk,
      daftarRhk: d.rhk,
      realisasiDb: d.realisasi,
    });
    const gabungan = items.map(gabungRealisasiDenganDetail);
    const kandidat = [];
    for (const x of gabungan) {
      if (!x.rhkId) continue;
      const teksBerubah = Boolean(x.teksPortal && (x.status === "hanyaPortal" || x.status === "beda"));
      const linkSah = /^https:\/\//i.test(String(x.linkPortal || "").trim()) ? String(x.linkPortal).trim().slice(0, 500) : null;
      const linkBerubah = Boolean(linkSah && x.bedaLink);
      if (!teksBerubah && !linkBerubah) continue;
      const itemPayload = { rhkId: x.rhkId };
      if (teksBerubah) itemPayload.teks = x.teksPortal;
      if (linkBerubah) itemPayload.linkBukti = linkSah;
      kandidat.push({ ...x, itemPayload, teksBerubah, linkBerubah });
    }
    if (!kandidat.length) return info(`Semua realisasi ${d.tw} yang terbaca di tabel OSDM sudah sesuai dengan Jejak Kinerja.`);

    const adaTimpa = kandidat.filter((x) => x.status === "beda").length;
    const jumlahLink = kandidat.filter((x) => x.linkBerubah).length;
    const jumlahBelumDiDb = gabungan.filter((x) => !x.rhkId).length;
    const detail = [
      `Periode: ${d.tw} ${d.tahun}`,
      `Total diimpor: ${kandidat.length} RHK (${kandidat.length - adaTimpa} baru/pembaruan link${adaTimpa ? `, ${adaTimpa} menimpa narasi tersimpan` : ""}${jumlahLink ? `, ${jumlahLink} link bukti` : ""})`,
    ];
    if (jumlahBelumDiDb > 0) {
      detail.push(`${jumlahBelumDiDb} RHK OSDM belum ada di Rencana SKP Jejak Kinerja (pakai tombol "Tambah RHK baru" terlebih dahulu agar ikut tersinkron).`);
    }
    mintaKonfirmasiImpor({
      judul: `Impor Realisasi ${d.tw} dari OSDM`,
      pesan: `Narasi realisasi dan tautan bukti yang terbaca pada tabel OSDM akan disimpan ke database Jejak Kinerja.`,
      detail,
      labelYa: `Ya, Impor ${kandidat.length} Realisasi`,
      jalankan: async () => {
        const r = await kirim({
          aksi: "imporRealisasi",
          tahun: d.tahun,
          periode: d.tw,
          items: kandidat.map((k) => k.itemPayload),
        });
        if (!r.ok) return info(r.data?.galat || "Gagal mengimpor realisasi tabel OSDM.");
        await muat(true);
        info(`${r.data?.tersimpan ?? kandidat.length} realisasi ${d.tw} diimpor ke Jejak Kinerja.`);
      },
    });
  }

  // ---------- Aksi panel ----------
  panel.addEventListener("click", (e) => {
    if (!e.isTrusted) return;
    const diDalamPeriode = Boolean(e.target.closest(".pilih-periode"));
    const el = e.target.closest("[data-aksi]");
    if (keadaan.periodeBuka && !diDalamPeriode) {
      keadaan.periodeBuka = false;
      if (!el) {
        gambar();
        return;
      }
    }
    if (!el) return;
    const a = el.dataset.aksi;
    if (a === "tutup") setPanel(false);
    else if (a === "toggle-periode") {
      keadaan.periodeBuka = !keadaan.periodeBuka;
      gambar();
    } else if (a === "pilih-periode" && el.dataset.tw) {
      keadaan.periodeBuka = false;
      if (el.dataset.tw === keadaan.data?.tw) {
        gambar();
        return;
      }
      keadaan.twManual = true;
      keadaan.tw = el.dataset.tw;
      keadaan.imporKalender = null;
      keadaan.peringatanImpor = null;
      muat(false);
    } else if (a === "tutup-info") {
      info("");
    } else if (a === "toggle-sinkron") {
      keadaan.sinkronBuka = !keadaan.sinkronBuka;
      gambar();
    } else if (a === "toggle-besar") setJendelaBesar(!keadaan.jendelaBesar);
    else if (a === "buka-banding-modal") {
      keadaan.bandingTarget = { jenis: "modal" };
      setJendelaBesar(true);
    } else if (a === "banding-pilih") {
      const jenis = el.dataset.jenis;
      keadaan.modalRhkPilihan = null;
      keadaan.bandingTarget = { jenis, id: el.dataset.id, portalId: el.dataset.portalId };
      let targetPid = el.dataset.portalId || null;
      if (!targetPid && jenis === "log" && el.dataset.id) {
        const l = logs().find((x) => x.id === el.dataset.id);
        targetPid = l ? cariEventKalenderUntukLog(l)?.portalId || null : null;
      }
      if (targetPid && L.idLogKerjaDariEvent(targetPid) && !keadaan.detailPortalCache[targetPid]) {
        ambilDetailLogOsdm(targetPid).then(() => gambar());
      }
      gambar();
    } else if (a === "ambil-detail-satu" && el.dataset.portalId) {
      ambilBanyakDetailLogOsdm([el.dataset.portalId]);
    } else if (a === "ambil-detail-semua") {
      const daftarJk = logs();
      const evTw = L.saringEventKalender(keadaan.portal.allEvents, daftarJk).filter((ev) => (keadaan.data.tw === "Tahunan" || L.twDari(ev.tanggal) === keadaan.data.tw) && ev.tanggal.startsWith(String(keadaan.data.tahun)));
      ambilBanyakDetailLogOsdm(evTw.map((e) => e.portalId));
    } else if (a === "ambil-detail-kalender" && keadaan.imporKalender) {
      const targetIds = keadaan.imporKalender.entri.filter((e) => e.terpilih).map((e) => e.portalId);
      ambilBanyakDetailLogOsdm(targetIds);
    } else if (a === "ambil-detail-realisasi") {
      ambilSemuaDetailRealisasiOsdm();
    } else if (a === "kolom-semua") {
      Object.keys(keadaan.kolomDipilih).forEach((k) => {
        keadaan.kolomDipilih[k] = true;
      });
      gambar();
    } else if (a === "kolom-beda") {
      const aktif = konteksBandingAktif(keadaan.data);
      const rincian = L.rincianBandingLog(aktif.jk, aktif.osdm, keadaan.data.rhk);
      rincian.forEach((r) => {
        keadaan.kolomDipilih[r.field] = Boolean(r.berbeda);
      });
      gambar();
    } else if (a === "banding-ke-db") mintaImporDariBanding();
    else if (a === "banding-ke-osdm") isiFormDariBanding();
    else if (a === "impor-fokus" && keadaan.imporKalender) {
      if (e.target.closest("input[type='checkbox']")) return;
      keadaan.imporKalender.aktifKey = el.dataset.portalId || null;
      gambar();
    } else if (a === "real-besar-ke-db") mintaImporRealisasiBesar(el.dataset.key);
    else if (a === "real-besar-ke-osdm") isiRealisasiDariBesar(el.dataset.key);
    else if (a === "buka-langganan") kirim({ aksi: "bukaApp", jalur: "/langganan" });
    else if (a === "buka-log") kirim({ aksi: "bukaApp", jalur: "/log" });
    else if (a === "muat-ulang") muat(true);
    else if (a === "tab") {
      keadaan.tabManual = true;
      keadaan.tab = el.dataset.tab;
      gambar();
    } else if (a === "sebelum") pindah(-1);
    else if (a === "sesudah") pindah(1);
    else if (a === "pilih-log") {
      const idx = Number(el.dataset.idx);
      if (Number.isInteger(idx) && idx >= 0 && idx < logs().length) {
        keadaan.idx = idx;
        keadaan.konfirmasi = null;
        gambar();
      }
    } else if (a === "isi-indeks") {
      const idx = Number(el.dataset.idx);
      if (Number.isInteger(idx) && idx >= 0 && idx < logs().length) {
        keadaan.idx = idx;
        keadaan.konfirmasi = null;
        gambar();
        isiLog(logs()[idx]);
      }
    } else if (a === "isi") isiLog();
    else if (a === "tandai-ya") tandai(true);
    else if (a === "tandai-belum") {
      keadaan.konfirmasi = null;
      info("Log belum ditandai.");
    } else if (a === "isi-realisasi") isiRealisasi(el.dataset.rhk);
    else if (a === "salin") salinRealisasi(el.dataset.rhk);
    else if (a === "impor-modal") mintaImporModal(null);
    else if (a === "perbarui-modal") mintaImporModal(el.dataset.id || null);
    else if (a === "pindai-kalender") bukaPindaiKalender();
    else if (a === "tutup-impor-kalender") {
      keadaan.imporKalender = null;
      gambar();
    } else if (a === "impor-pilih-baru" && keadaan.imporKalender) {
      keadaan.imporKalender.entri.forEach((x) => {
        x.terpilih = !x.sudahAda;
      });
      gambar();
    } else if (a === "impor-pilih-semua" && keadaan.imporKalender) {
      keadaan.imporKalender.entri.forEach((x) => {
        x.terpilih = true;
      });
      gambar();
    } else if (a === "impor-kosongkan" && keadaan.imporKalender) {
      keadaan.imporKalender.entri.forEach((x) => {
        x.terpilih = false;
      });
      gambar();
    } else if (a === "simpan-impor-kalender") mintaImporKalender();
    else if (a === "impor-rhk") mintaImporRhk();
    else if (a === "rencana-sinkron-terpilih") mintaSinkronRencanaTerpilih();
    else if (a === "rencana-impor-penuh") mintaImporRencanaPenuh();
    else if (a === "rencana-pilih-perlu") {
      const analisis = statusRencanaSekarang(keadaan.data);
      if (analisis) {
        keadaan.rencanaPilihRhk = {};
        keadaan.rencanaPilihMeta = {};
        analisis.items.forEach((it, idx) => {
          if (it.status !== "hanyaDb") {
            keadaan.rencanaPilihRhk[kunciItemRencana(it, idx)] = it.status === "beda" || it.status === "hanyaPortal";
          }
        });
        analisis.metadata.forEach((m) => {
          keadaan.rencanaPilihMeta[m.field] = Boolean(m.berbeda);
        });
        gambar();
      }
    } else if (a === "rencana-kosongkan") {
      const analisis = statusRencanaSekarang(keadaan.data);
      if (analisis) {
        keadaan.rencanaPilihRhk = {};
        keadaan.rencanaPilihMeta = {};
        analisis.items.forEach((it, idx) => {
          keadaan.rencanaPilihRhk[kunciItemRencana(it, idx)] = false;
        });
        analisis.metadata.forEach((m) => {
          keadaan.rencanaPilihMeta[m.field] = false;
        });
        gambar();
      }
    } else if (a === "tambah-rhk-gabung") mintaTambahRhkGabung();
    else if (a === "sinkron-rhk-dropdown") {
      const { kandidatGabung } = L.ringkasSinkronDropdownRhk(keadaan.portal.dropdownRhk, keadaan.data?.rhk);
      mintaTambahRhkGabung(kandidatGabung);
    } else if (a === "tambah-rhk-dropdown-satu") {
      const judul = L.normal(el.dataset.rhkTitle || "");
      const target = keadaan.portal.dropdownRhk.find((r) => {
        const nr = L.normal(r.title);
        return nr === judul || (judul.length >= 20 && (nr.includes(judul) || judul.includes(nr)));
      });
      if (target) mintaTambahRhkGabung([target]);
      else info("RHK OSDM tidak ditemukan pada daftar dropdown. Buka atau ambil detail log OSDM dulu.");
    } else if (a === "tambah-rhk-satuan") {
      const target = keadaan.portal.tabelRhk.find((r) => r.code === el.dataset.portalCode);
      if (target) mintaTambahRhkGabung([target]);
    }
    else if (a === "impor-realisasi-modal") mintaImporRealisasiModal(el.dataset.rhk);
    else if (a === "impor-realisasi-tabel") mintaImporRealisasiTabel();
    else if (a === "konfirmasi-impor-ya") jalankanKonfirmasiImpor();
    else if (a === "konfirmasi-impor-batal") {
      keadaan.peringatanImpor = null;
      info("Impor dibatalkan.");
    }
  });
  panel.addEventListener("change", (e) => {
    if (!e.isTrusted) return;
    const el = e.target;
    if (el.dataset.aksi === "tw") {
      keadaan.twManual = true;
      keadaan.tw = el.value;
      keadaan.imporKalender = null;
      keadaan.peringatanImpor = null;
      muat(false);
    } else if (el.dataset.aksi === "lewati") {
      keadaan.lewatiSudah = el.checked;
      chrome.storage.local.set({ lewatiSudah: el.checked });
      gambar();
    } else if (el.dataset.aksi === "impor-modal-rhk") {
      keadaan.modalRhkPilihan = el.value;
    } else if (el.dataset.aksi === "toggle-kolom") {
      keadaan.kolomDipilih[el.dataset.field] = el.checked;
    } else if (el.dataset.aksi === "rhk-impor-baris" && keadaan.imporKalender) {
      const target = keadaan.imporKalender.entri.find((x) => x.portalId === el.dataset.portalId);
      if (target) target.customRhkId = el.value;
    } else if (el.dataset.aksi === "log-filter") {
      keadaan.logFilter = el.value;
      gambar();
    } else if (el.dataset.aksi === "real-filter") {
      keadaan.realFilter = el.value;
      gambar();
    } else if (el.dataset.aksi === "real-kolom") {
      const key = el.dataset.key;
      const cur = pilihanKolomRealisasi(key);
      keadaan.realKolom[key] = { ...cur, [el.dataset.field]: el.checked };
      gambar();
    } else if (el.dataset.aksi === "rencana-filter") {
      keadaan.rencanaFilter = el.value;
      gambar();
    } else if (el.dataset.aksi === "rencana-rhk-cek" && el.dataset.key) {
      keadaan.rencanaPilihRhk[el.dataset.key] = el.checked;
      gambar();
    } else if (el.dataset.aksi === "rencana-meta-cek" && el.dataset.field) {
      keadaan.rencanaPilihMeta[el.dataset.field] = el.checked;
      gambar();
    } else if (el.dataset.aksi === "bulan-impor" && keadaan.imporKalender) {
      perbaruiPratinjauKalender(el.value, keadaan.imporKalender.defaultRhkId);
      gambar();
    } else if (el.dataset.aksi === "rhk-impor-kalender" && keadaan.imporKalender) {
      keadaan.imporKalender.defaultRhkId = el.value;
    } else if (el.dataset.aksi === "pilih-impor" && keadaan.imporKalender) {
      const idx = Number(el.dataset.idx);
      if (keadaan.imporKalender.entri[idx]) {
        keadaan.imporKalender.entri[idx].terpilih = el.checked;
        gambar();
      }
    }
  });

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

  function info(teks) {
    if (timerInfo) {
      clearTimeout(timerInfo);
      timerInfo = null;
    }
    keadaan.info = teks;
    gambar();
    if (teks) {
      timerInfo = setTimeout(() => {
        timerInfo = null;
        if (keadaan.info === teks) {
          keadaan.info = "";
          gambar();
        }
      }, 6000);
    }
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
    const { tahunPortal, twPortal, tabPortal } = bacaTabelPortal();
    const twKirim = keadaan.twManual ? keadaan.tw : keadaan.tw || twPortal;
    const r = await kirim({ aksi: "data", tw: twKirim, tahun: tahunPortal, izinTanpaRencana: true, paksa });
    if (r.ok) {
      keadaan.data = r.data;
      keadaan.tw = r.data.tw;
      keadaan.rencanaPilihRhk = {};
      keadaan.rencanaPilihMeta = {};
      if (!keadaan.tabManual) {
        if (!r.data.rencanaAktif) keadaan.tab = "rencana";
        else if (tabPortal === "realisasi") keadaan.tab = "realisasi";
      }
      segarCocokCacheDetail();
      const targetIdx = keadaan.targetTanggal ? L.indeksUntukTanggal(r.data.logs, keadaan.targetTanggal) : -1;
      keadaan.targetTanggal = null;
      keadaan.idx = targetIdx !== -1 ? targetIdx : L.indeksAwal(r.data.logs);
      keadaan.status = "siap";
      await segarkanDeteksiPortal();
      if (twKirim && r.data.tw && r.data.tw !== twKirim) {
        info(`Periode ${twKirim} belum didukung server; menampilkan ${r.data.tw}.`);
      }
    } else if (r.status === 401) keadaan.status = "masuk";
    else if (r.status === 402) keadaan.status = "langganan";
    else if (r.status === 409) {
      keadaan.status = "rencana";
      await segarkanDeteksiPortal();
    } else {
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
    const i = L.indeksBerikutnyaSetelahTandai(logs(), keadaan.idx);
    if (i !== -1) keadaan.idx = i;
    const semuaSudah = logs().every((x) => Boolean(x.diinputPortalAt));
    const labelPeriode = keadaan.data?.tw === "Tahunan" ? "tahun ini" : "triwulan ini";
    info(semuaSudah ? `Log ditandai. Semua log ${labelPeriode} sudah di portal.` : "Log ditandai sudah masuk portal.");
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
  function judulHalamanPortal() {
    const kandidat = document.querySelectorAll("h1, h2, h3, h4, .card-header, .breadcrumb");
    const bagian = [];
    for (const el of kandidat) {
      if (el.closest("nav, aside, .sidebar, .navbar, #accordionSidebar, #jk-ekstensi")) continue;
      const t = (el.textContent || "").replace(/\s+/g, " ").trim();
      if (t) bagian.push(t);
    }
    return bagian.join(" | ");
  }
  function fieldHasilKerjaRealisasi(root) {
    return root?.querySelector("#isi_realisasi_hasil_kerja, [name='hasil_kerja'], [id*='hasil_kerja']") || null;
  }
  function fieldTeksRealisasi(root) {
    return root?.querySelector("#isi_realisasi_realisasi, textarea[name='realisasi'], textarea[id*='realisasi']") || null;
  }
  function fieldLinkRealisasi(root) {
    return root?.querySelector("#isi_realisasi_link, input[name='link'], input[id*='realisasi_link']") || null;
  }
  function modalRealisasiTerbuka() {
    const langsung = modalTerbuka("#modalRealisasi");
    if (langsung) return langsung;
    const semuaModal = document.querySelectorAll(".modal");
    for (const m of semuaModal) {
      if (!terlihat(m)) continue;
      if (m.querySelector("#isi_realisasi_realisasi, textarea[name='realisasi']")) return m;
    }
    return null;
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

  async function isiLog(logTarget = null, kolomSet = null) {
    if (keadaan.status !== "siap") return false;
    const l = logTarget || logAktif();
    if (!l) return false;
    let modal = modalTerbuka("#modalUbah") || modalTerbuka("#modalTambah");
    if (!modal) {
      aksiHalaman({ aksi: "buka_tambah", tanggal: l.tanggal });
      modal = await tungguModal("#modalTambah");
    }
    if (!modal) {
      info("Formulir log tidak terbuka. Klik tombol Tambah Log di portal, lalu coba lagi.");
      return false;
    }
    const p = modal.id === "modalUbah" ? "update" : "create";
    const q = (s) => modal.querySelector(`#${p}_${s}`);
    const boleh = (k) => !kolomSet || kolomSet.has(k);

    if (boleh("tanggal")) setNilai(q("tanggal"), l.tanggal);
    if (boleh("namaAktivitas")) setNilai(q("aktivitas"), l.namaAktivitas);
    if (boleh("deskripsi")) {
      const deskripsi = q("deskripsi");
      setNilai(deskripsi, l.deskripsi);
      const html = L.teksKeHtml(l.deskripsi);
      aksiHalaman({ aksi: "summernote", selector: `#${p}_deskripsi`, html });
      const editable = modal.querySelector(".note-editable");
      if (editable) editable.innerHTML = html;
    }

    const libur = Boolean(l.isHoliday);
    if (boleh("kuantitas")) setNilai(q("kuantitas_output"), libur || l.kuantitas == null ? "" : String(l.kuantitas));
    if (boleh("satuan")) setNilai(q("satuan_output"), libur ? "" : l.satuan || "");
    if (boleh("linkBukti")) setNilai(q("link"), libur ? "" : l.tautanBukti || "");

    const pilih = q("indikator");
    let catatan = "";
    if (pilih && boleh("rhkId")) {
      if (libur) {
        setNilai(pilih, "");
        aksiHalaman({ aksi: "select2", selector: `#${p}_indikator`, value: "" });
      } else if (!l.rhkId) {
        catatan = " Log ini berstatus Menunggu RHK; pilih RHK secara manual di dropdown portal.";
      } else {
        const rhk = rhkDari(l.rhkId);
        const opsi = Array.from(pilih.options).map((o) => ({ value: o.value, text: o.text, group: bacaOptgroup(o) }));
        const ingat = await ingatanRhk();
        const cocok = rhk ? L.cocokkanOpsiRhk(opsi, rhk, ingat[rhk.code], l.indikatorTeks) : null;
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
    await segarkanDeteksiPortal();
    const fmtIsi = L.periksaFormatLogPortal(l);
    const pengingatFormat = fmtIsi.peringatan.length
      ? ` Periksa format (${fmtIsi.peringatan[0].bidang ? `${fmtIsi.peringatan[0].bidang}: ` : ""}${fmtIsi.peringatan[0].pesan})`
      : "";
    info(`Formulir terisi (${l.tanggal}). Periksa, lalu tekan Simpan di portal.${catatan}${pengingatFormat}`);
    return true;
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
    const modal = modalRealisasiTerbuka();
    const item = keadaan.data?.realisasi.find((x) => x.rhkId === rhkId);
    if (!modal || !item) return info("Formulir realisasi tidak terbuka.");
    setNilai(fieldTeksRealisasi(modal), item.teks);
    if (item.tautanBukti) setNilai(fieldLinkRealisasi(modal), item.tautanBukti);
    const fmt = L.periksaFormatTeksPortal(item.teks, { jenis: "realisasi", wajib: true, labelBidang: "Realisasi" });
    const pengingat = fmt.peringatan.length ? ` Periksa format: ${fmt.peringatan[0].pesan}` : "";
    info(`Realisasi ${item.rhkCode} terisi. Periksa, lalu tekan Simpan di portal.${pengingat}`);
  }

  async function salinRealisasi(rhkId) {
    const item = keadaan.data?.realisasi.find((x) => x.rhkId === rhkId);
    if (!item) return;
    try {
      await navigator.clipboard.writeText(item.teks);
      const fmt = L.periksaFormatTeksPortal(item.teks, { jenis: "realisasi", wajib: true, labelBidang: "Realisasi" });
      const pengingat = fmt.peringatan.length ? ` (periksa format portal: ${fmt.peringatan[0].pesan})` : "";
      info(`Teks realisasi ${item.rhkCode} tersalin.${pengingat}`);
    } catch {
      info("Browser menolak menyalin. Gunakan tombol Isi realisasi.");
    }
  }

  // Perbarui deteksi modal & tabel secara debounced, mengabaikan mutasi di luar komponen SKP (mis. jam halaman).
  let jadwal = null;
  function jadwalkanSegarkan() {
    if (!keadaan.panelBuka) return;
    if (keadaan.imporKalender || keadaan.peringatanImpor) return;
    clearTimeout(jadwal);
    jadwal = setTimeout(async () => {
      await segarkanDeteksiPortal();
      gambar();
    }, 120);
  }

  function relevanMutasi(m) {
    const t = m.target;
    if (!t || t === host || host.contains(t)) return false;
    if (t.closest?.("#modalUbah, #modalTambah, #modalRealisasi, [id*='modalRealisasi'], #ajax_modal_update, .calendar-events, #evoCalendar")) return true;
    for (const n of m.addedNodes || []) {
      if (n.nodeType === 1 && (n.matches?.(".modal, #modalUbah, #modalTambah, #modalRealisasi, [id*='modalRealisasi']") || n.querySelector?.("#modalUbah, #modalTambah, #modalRealisasi, [id*='modalRealisasi']"))) {
        return true;
      }
    }
    return false;
  }

  new MutationObserver((mutasi) => {
    if (!mutasi.some(relevanMutasi)) return;
    jadwalkanSegarkan();
  }).observe(document.body, { attributes: true, attributeFilter: ["class", "style"], childList: true, subtree: true });

  document.addEventListener("JK_PORTAL_BERUBAH", () => {
    if (!keadaan.jendelaBesar) keadaan.twManual = false;
    jadwalkanSegarkan();
  });
  document.addEventListener(
    "click",
    (e) => {
      if (e.target.closest?.(".day[data-date-val], [data-date-val], .calendar-day")) {
        setTimeout(jadwalkanSegarkan, 50);
      }
    },
    true,
  );
  document.addEventListener(
    "change",
    (e) => {
      const el = e.target;
      if (!el || host.contains(el)) return;
      if (el.closest?.("#modalUbah, #modalTambah, #modalRealisasi, [id*='modalRealisasi']")) {
        jadwalkanSegarkan();
      }
    },
    true,
  );
  document.addEventListener(
    "focusout",
    (e) => {
      const el = e.target;
      if (!el || host.contains(el)) return;
      if (el.closest?.("#modalUbah .note-editable, #modalTambah .note-editable")) {
        jadwalkanSegarkan();
      }
    },
    true,
  );

  // ---------- Pintasan ----------
  document.addEventListener(
    "keydown",
    (e) => {
      if (e.key === "Escape" && !e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey && keadaan.panelBuka) {
        if (keadaan.periodeBuka) {
          e.preventDefault();
          keadaan.periodeBuka = false;
          gambar();
          return;
        }
        if (keadaan.jendelaBesar) {
          e.preventDefault();
          setJendelaBesar(false);
          return;
        }
      }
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

  chrome.storage.onChanged.addListener((perubahan, area) => {
    if (area === "local" && perubahan.tema) {
      host.dataset.tema = perubahan.tema.newValue || "sistem";
    }
  });

  chrome.storage.local.get(["lewatiSudah", "panelBuka", "tema"]).then((s) => {
    host.dataset.tema = s.tema || "sistem";
    if (typeof s.lewatiSudah === "boolean") keadaan.lewatiSudah = s.lewatiSudah;
    if (s.panelBuka) setPanel(true);
    muat(false);
  });
})();
