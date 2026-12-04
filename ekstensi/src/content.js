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
    tw: L.twDariHalaman(location.pathname),
    idx: 0,
    targetTanggal: null,
    lewatiSudah: true,
    tab: L.tabDariHalaman(location.pathname) || "log",
    tabManual: false,
    panelBuka: false,
    konfirmasi: null, // { logId } setelah formulir yang diisi ditutup
    portal: {
      modalMode: null, // "tambah" | "ubah" | null
      form: null,
      tanggalKalender: null,
      activeEvents: [],
      allEvents: [],
      tabelRhk: [],
      pegawai: null,
      tahunPortal: null,
    },
    modalRhkPilihan: null, // "__libur__" | "__menunggu__" | rhkId | null
    imporKalender: null, // { bulan: string, defaultRhkId: string, entri: [...] } | null
    peringatanImpor: null, // { judul, pesan, detail: string[], labelYa, jalankan: fn } | null
    sedangImpor: false,
    info: "",
  };

  // ---------- Panel (Shadow DOM supaya gaya portal tidak bercampur) ----------
  const host = document.createElement("div");
  host.id = "jk-ekstensi";
  // Produksi memakai Shadow DOM closed; build lokal memakai open agar locator Playwright (e2e/17) dapat menguji panel.
  const modeShadow = globalThis.JK_KONFIG?.produksi ? "closed" : "open";
  const akar = host.attachShadow({ mode: modeShadow });
  akar.innerHTML = `<style>${GAYA()}</style>
    <button type="button" class="pemicu" id="pemicu" aria-expanded="false" aria-controls="panel">Jejak Kinerja</button>
    <section class="panel" id="panel" hidden aria-label="Panel Jejak Kinerja"></section>`;
  document.documentElement.appendChild(host);
  const panel = akar.getElementById("panel");
  const pemicu = akar.getElementById("pemicu");
  let htmlPanelTerakhir = "";
  pemicu.addEventListener("click", (e) => {
    if (!e.isTrusted) return;
    setPanel(!keadaan.panelBuka);
  });

  function setPanel(buka) {
    keadaan.panelBuka = buka;
    panel.hidden = !buka;
    pemicu.setAttribute("aria-expanded", String(buka));
    chrome.storage.local.set({ panelBuka: buka });
    if (buka) {
      segarkanDeteksiPortal().then(() => gambar());
    }
  }

  const esc = (s) =>
    String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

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
    const optText = selEl?.selectedOptions?.[0]?.text || "";
    const s2Text = modal.querySelector(".select2-selection__rendered")?.textContent || "";
    const indikatorText = indikatorValue ? optText || s2Text : "";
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
      kuantitas: qtyEl?.value ?? "",
      satuan: (satEl?.value || "").trim(),
      linkBukti: (linkEl?.value || "").trim(),
    };
  }

  function bacaTabelPortal() {
    const semuaTabel = Array.from(document.querySelectorAll("table"));
    const tabelHasilKerja = semuaTabel.find((t) => /HASIL\s+KERJA/i.test(t.textContent || "") || /\bA\.\s*Utama\b/i.test(t.textContent || ""));
    const tabelRhk = tabelHasilKerja
      ? L.ekstrakRhkDanRealisasiDariBaris(
          Array.from(tabelHasilKerja.querySelectorAll("tr")).map((tr) => ({
            cells: Array.from(tr.cells).map((td) => ({
              text: td.textContent || "",
              liTexts: Array.from(td.querySelectorAll("li")).map((li) => li.textContent || ""),
              links: Array.from(td.querySelectorAll("a[href]")).map((a) => a.href || ""),
              onclick: td.querySelector("[onclick]")?.getAttribute("onclick") || "",
            })),
          })),
        )
      : [];

    let pegawai = null;
    const tabelPegawai = semuaTabel.find((t) => /Pegawai\s+yang\s+Dinilai/i.test(t.textContent || ""));
    if (tabelPegawai) {
      const nilai = (label) => {
        for (const tr of tabelPegawai.querySelectorAll("tr")) {
          const cells = Array.from(tr.cells).map((c) => (c.textContent || "").replace(/\s+/g, " ").trim());
          if (cells[1] && new RegExp(`^${label}$`, "i").test(cells[1]) && cells[2]) return cells[2];
        }
        return null;
      };
      pegawai = {
        nama: nilai("Nama"),
        nip: nilai("NIP"),
        pangkatGol: nilai("Pangkat\\s*/\\s*Gol\\."),
        jabatan: nilai("Jabatan"),
        unitKerja: nilai("Unit\\s+Kerja"),
      };
    }

    const thnSelect = document.querySelector("#pilih_posisi_tahun");
    const thnVal = thnSelect ? Number(thnSelect.value) : NaN;
    const tahunPortal = !Number.isNaN(thnVal) && thnVal >= 2020 ? thnVal : new Date().getFullYear();
    return { tabelRhk, pegawai, tahunPortal };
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
      const modal = modalTerbuka("#modalUbah") || modalTerbuka("#modalTambah");
      const deskripsiSelector = modal ? `#${modal.id === "modalUbah" ? "update" : "create"}_deskripsi` : null;
      const bridge = await bacaBridge({ deskripsiSelector });
      const form = modal ? bacaFormModal(modal, bridge.deskripsiHtml) : null;
      const tanggalKalender = L.normalisasiTanggal(bridge.activeDate) || tanggalKalenderDom();
      const activeEvents = Array.isArray(bridge.activeEvents) ? bridge.activeEvents : [];
      const allEvents = Array.isArray(bridge.calendarEvents) ? bridge.calendarEvents : [];
      const { tabelRhk, pegawai, tahunPortal } = bacaTabelPortal();

      keadaan.portal = {
        modalMode: form ? form.mode : null,
        form,
        tanggalKalender,
        activeEvents,
        allEvents,
        tabelRhk,
        pegawai,
        tahunPortal,
      };
      if (!form) keadaan.modalRhkPilihan = null;

      const tglFokus = L.normalisasiTanggal(form?.tanggal) || tanggalKalender;
      if (tglFokus && keadaan.status === "siap" && !keadaan.imporKalender && !keadaan.konfirmasi && !keadaan.peringatanImpor) {
        const tahunTgl = Number(tglFokus.slice(0, 4));
        const twTgl = L.twDari(tglFokus);
        if (tahunTgl === keadaan.data?.tahun && twTgl !== keadaan.tw) {
          keadaan.tw = twTgl;
          keadaan.targetTanggal = tglFokus;
          await muat(false);
          return;
        }
        const i = L.indeksUntukTanggal(logs(), tglFokus);
        if (i !== -1) keadaan.idx = i;
      }
    } finally {
      deteksiBerjalan = false;
    }
  }

  // ---------- Render Panel ----------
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
    else if (keadaan.status === "rencana") isi = gambarBelumAdaRencana();
    else if (keadaan.status === "galat")
      isi = `<p class="galat">${esc(keadaan.galat)}</p><button type="button" data-aksi="muat-ulang">Coba lagi</button>`;
    else isi = gambarSiap();

    const htmlBaru =
      kepala +
      isi +
      `<p class="info" role="status">${esc(keadaan.info)}</p>
      <footer>Ekstensi hanya membaca/mengisi formulir. Anda sendiri yang meninjau &amp; menekan Simpan.</footer>`;
    if (htmlPanelTerakhir === htmlBaru) return;
    htmlPanelTerakhir = htmlBaru;
    panel.innerHTML = htmlBaru;
  }

  function gambarBelumAdaRencana() {
    if (keadaan.peringatanImpor) return gambarPeringatanImpor();
    const { tabelRhk, tahunPortal } = keadaan.portal;
    const dasar = `<p>Belum ada Rencana SKP aktif di Jejak Kinerja.</p>`;
    if (!tabelRhk.length) return dasar;
    const utama = tabelRhk.filter((r) => r.jenis === "Utama").length;
    const tambahan = tabelRhk.filter((r) => r.jenis === "Tambahan").length;
    return `${dasar}
      <div class="kartu tanya">
        <div class="baris antara"><strong>RHK OSDM terdeteksi</strong><span class="lencana biru">${tabelRhk.length} RHK</span></div>
        <p class="redup kecil">Tahun ${esc(tahunPortal)}: ${utama} Utama, ${tambahan} Tambahan.</p>
        <button type="button" class="kecil" data-aksi="impor-rhk" ${keadaan.sedangImpor ? "disabled" : ""}>Impor RHK dari OSDM</button>
      </div>`;
  }

  function gambarPeringatanImpor() {
    const p = keadaan.peringatanImpor;
    const detailHtml = (p.detail || []).length
      ? `<ul class="daftar-peringatan">${p.detail.map((d) => `<li>${esc(d)}</li>`).join("")}</ul>`
      : "";
    return `<div class="kartu peringatan" role="alertdialog" aria-label="Peringatan Impor">
      <p class="judul">⚠ Peringatan Impor · ${esc(p.judul)}</p>
      <p class="kecil">${esc(p.pesan)}</p>
      ${detailHtml}
      <div class="baris">
        <button type="button" data-aksi="konfirmasi-impor-ya" ${keadaan.sedangImpor ? "disabled" : ""}>
          ${keadaan.sedangImpor ? "Mengimpor…" : esc(p.labelYa || "Ya, Lanjutkan Impor")}
        </button>
        <button type="button" class="kedua" data-aksi="konfirmasi-impor-batal" ${keadaan.sedangImpor ? "disabled" : ""}>Batal</button>
      </div>
    </div>`;
  }

  function gambarSiap() {
    if (keadaan.peringatanImpor) return gambarPeringatanImpor();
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

  function pilihanRhkImporModal(form, d) {
    const tgl = L.normalisasiTanggal(form.tanggal) || "";
    const terdeteksiLibur = !form.indikatorValue && /^(libur|cuti)\b/i.test(form.namaAktivitas);
    const cocokOtomatis = form.indikatorValue ? L.cocokkanRhkDariTeks(form.indikatorText, d.rhk) : null;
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

  function kartuStatusSinkronLog(d) {
    const s = L.statusSinkronLog({
      logsTw: logs(),
      logRingkasTahun: logRingkas(),
      calendarEvents: keadaan.portal.allEvents,
      tw: d.tw,
      tahun: d.tahun,
    });
    const lencana = s.sinkron
      ? `<span class="lencana hijau">✓ Sinkron</span>`
      : `<span class="lencana">Belum sinkron</span>`;
    const detailPortal = s.adaPortal
      ? `OSDM ${esc(d.tw)}: ${s.adaDiDbPortal}/${s.totalPortalTw} di DB${s.belumDiDbPortal ? ` (${s.belumDiDbPortal} belum di DB)` : ""}`
      : "OSDM: buka kalender untuk cek silang";
    return `<div class="kartu">
      <div class="baris antara"><strong>Status Sinkron DB ↔ OSDM</strong>${lencana}</div>
      <p class="redup kecil">DB ${esc(d.tw)}: ${s.sudahDiPortalDb}/${s.totalDb} sudah di portal${s.belumDiPortalDb ? ` (${s.belumDiPortalDb} belum)` : ""}</p>
      <p class="redup kecil">${detailPortal}</p>
    </div>`;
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
    const daftarHtml = p.entri.length
      ? `<div class="daftar-impor">${p.entri
          .map(
            (e, idx) => `<label class="item-impor ${e.sudahAda ? "duplikat" : ""}">
              <input type="checkbox" data-aksi="pilih-impor" data-idx="${idx}" ${e.terpilih ? "checked" : ""}>
              <div>
                <div class="baris"><strong>${esc(e.tanggal)}</strong>
                  ${e.isHoliday ? `<span class="lencana">Libur</span>` : ""}
                  ${e.sudahAda ? `<span class="lencana hijau">Sudah ada</span>` : `<span class="lencana biru">Baru</span>`}
                </div>
                <div class="judul-kecil">${esc(e.namaAktivitas)}</div>
                <div class="redup kecil potong">${esc(e.deskripsi)}</div>
              </div>
            </label>`,
          )
          .join("")}</div>`
      : `<p class="redup">Tidak ada log kalender pada filter bulan ini.</p>`;

    return `<div class="kartu tanya">
      <div class="baris antara"><strong>Impor dari Kalender OSDM</strong>
        <button type="button" class="kecil kedua" data-aksi="tutup-impor-kalender">Tutup</button></div>
      <div class="baris">
        <label class="kecil">Filter <select data-aksi="bulan-impor">${bulanOpsi}</select></label>
      </div>
      <div class="baris">
        <label class="kecil">RHK bawaan <select data-aksi="rhk-impor-kalender">${rhkOpsi}</select></label>
      </div>
      <p class="redup kecil">${p.entri.length} log portal ditemukan · ${baru} baru · ${p.entri.length - baru} sudah ada.</p>
      ${daftarHtml}
      <div class="baris">
        <button type="button" data-aksi="simpan-impor-kalender" ${terpilih === 0 || keadaan.sedangImpor ? "disabled" : ""}>
          ${keadaan.sedangImpor ? "Mengimpor…" : `Impor ${terpilih} log terpilih`}
        </button>
      </div>
    </div>`;
  }

  function gambarDeteksiHarian(d) {
    if (keadaan.imporKalender) return gambarPratinjauKalender(d);
    const { modalMode, form, tanggalKalender, activeEvents, allEvents } = keadaan.portal;

    if (form && (modalMode === "ubah" || (modalMode === "tambah" && form.namaAktivitas))) {
      const tgl = L.normalisasiTanggal(form.tanggal) || form.tanggal;
      const cocokJk = tgl ? L.cariDuplikatLog(tgl, form.namaAktivitas, logs()) : null;
      if (!cocokJk) {
        const { opsi } = pilihanRhkImporModal(form, d);
        return `<div class="kartu tanya">
          <div class="baris antara"><strong>Log portal terdeteksi</strong><span class="lencana biru">Belum di DB</span></div>
          <p class="judul">${esc(form.namaAktivitas || "(Tanpa judul)")}</p>
          <p class="redup kecil">${esc(tgl || "Tanggal kosong")}${form.indikatorText ? ` · SKP portal: ${esc(form.indikatorText)}` : ""}</p>
          <label class="kecil">Simpan ke RHK: <select data-aksi="impor-modal-rhk">${opsi}</select></label>
          <div class="baris">
            <button type="button" class="kecil" data-aksi="impor-modal" ${keadaan.sedangImpor ? "disabled" : ""}>
              ${keadaan.sedangImpor ? "Menyimpan…" : "Impor log ini ke Jejak Kinerja"}
            </button>
          </div>
        </div>`;
      }
      const diffs = L.bandingkanLog(cocokJk, form, d.rhk);
      if (!diffs.length) {
        return `<div class="kartu"><span class="lencana hijau">✓ Formulir portal sesuai catatan Jejak Kinerja (${esc(tgl)}).</span></div>`;
      }
      return `<div class="kartu tanya">
        <div class="baris antara"><strong>Perbedaan portal vs Jejak Kinerja</strong><span class="lencana">${diffs.length} beda</span></div>
        <p class="redup kecil">${esc(diffs.map((x) => x.label).join(", "))}</p>
        <div class="baris">
          <button type="button" class="kecil" data-aksi="isi">Isi dari Jejak Kinerja</button>
          <button type="button" class="kecil kedua" data-aksi="perbarui-modal" data-id="${esc(cocokJk.id)}" ${keadaan.sedangImpor ? "disabled" : ""}>
            Perbarui Jejak Kinerja
          </button>
        </div>
      </div>`;
    }

    if (form && modalMode === "tambah") {
      const tgl = L.normalisasiTanggal(form.tanggal);
      const ada = tgl ? L.indeksUntukTanggal(logs(), tgl) !== -1 : false;
      return `<div class="kartu"><p class="kecil">Formulir Tambah Log aktif${tgl ? ` (${esc(tgl)})` : ""}.${ada ? " Catatan tanggal ini siap diisi." : ""}</p></div>`;
    }

    const eventsAktif = L.saringEventKalender(activeEvents, logRingkas());
    const ringkasHari = tanggalKalender
      ? eventsAktif.length
        ? `${eventsAktif.length} log di portal (${eventsAktif.filter((e) => !e.sudahAda).length} belum di DB)`
        : "Belum ada log di kalender pada tanggal ini"
      : "";
    const adaKalender = allEvents.length > 0 || Boolean(document.querySelector("#evoCalendar, .evo-calendar"));
    if (!adaKalender && !tanggalKalender) return "";
    return `<div class="kartu">
      <div class="baris antara"><strong>Deteksi Kalender OSDM</strong>
        ${tanggalKalender ? `<span class="redup kecil">${esc(tanggalKalender)}</span>` : ""}</div>
      ${ringkasHari ? `<p class="redup kecil">${esc(ringkasHari)}</p>` : ""}
      <div class="baris">
        <button type="button" class="kecil kedua" data-aksi="pindai-kalender">Pindai kalender OSDM → Impor</button>
      </div>
    </div>`;
  }

  function gambarLog() {
    const daftar = logs();
    if (keadaan.konfirmasi) {
      const l = daftar.find((x) => x.id === keadaan.konfirmasi.logId);
      return `<div class="kartu tanya">
        <p><strong>Sudah tersimpan di portal?</strong></p>
        <p class="redup">${esc(l?.tanggal)} · ${esc(l?.namaAktivitas)}</p>
        <div class="baris"><button type="button" data-aksi="tandai-ya">Tandai sudah masuk</button>
        <button type="button" class="kedua" data-aksi="tandai-belum">Belum</button></div></div>`;
    }

    const statusKartu = kartuStatusSinkronLog(keadaan.data);
    const blokDeteksi = gambarDeteksiHarian(keadaan.data);
    if (keadaan.imporKalender) return blokDeteksi;

    if (!daftar.length) {
      return `${statusKartu}${blokDeteksi}<p>Belum ada log terlaksana di ${esc(keadaan.data.tw)}.</p>`;
    }

    const sudah = daftar.filter((l) => l.diinputPortalAt).length;
    const l = logAktif();
    const rhk = l?.rhkId ? rhkDari(l.rhkId) : null;
    return `${statusKartu}${blokDeteksi}
      <p class="redup">${sudah} dari ${daftar.length} log sudah di portal.</p>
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

  function kartuStatusSinkronRealisasi(d) {
    const { tabelRhk } = keadaan.portal;
    if (!tabelRhk.length) {
      return `<div class="kartu">
        <div class="baris antara"><strong>Status Sinkron DB ↔ OSDM</strong><span class="lencana">${d.realisasi.length} di DB</span></div>
        <p class="redup kecil">Buka halaman Evaluasi Periodik / Rencana SKP OSDM untuk cek sinkronisasi RHK &amp; Realisasi ${esc(d.tw)}.</p>
      </div>`;
    }
    const { ringkas } = L.statusSinkronRealisasi({ portalItems: tabelRhk, daftarRhk: d.rhk, realisasiDb: d.realisasi });
    const lencana = ringkas.sinkron
      ? `<span class="lencana hijau">✓ Sinkron</span>`
      : `<span class="lencana">Belum sinkron</span>`;
    const bisaImporRealisasi = ringkas.hanyaPortal + ringkas.beda > 0;
    return `<div class="kartu">
      <div class="baris antara"><strong>Status Sinkron ${esc(d.tw)} DB ↔ OSDM</strong>${lencana}</div>
      <p class="redup kecil">${tabelRhk.length} RHK di OSDM · ${ringkas.sesuai} sesuai · ${ringkas.beda} beda · ${ringkas.hanyaPortal} hanya di OSDM · ${ringkas.hanyaDb} hanya di DB</p>
      <div class="baris">
        ${bisaImporRealisasi ? `<button type="button" class="kecil" data-aksi="impor-realisasi-tabel">Impor Realisasi ${esc(d.tw)} dari OSDM</button>` : ""}
        <button type="button" class="kecil kedua" data-aksi="impor-rhk">Impor RHK dari tabel OSDM</button>
      </div>
    </div>`;
  }

  function gambarRealisasi() {
    const d = keadaan.data;
    const statusKartu = kartuStatusSinkronRealisasi(d);
    const modal = modalTerbuka("#modalRealisasi");
    let deteksi = `<p class="redup">Buka formulir realisasi sebuah RHK di portal; ekstensi akan mengenali RHK-nya.</p>`;
    if (modal) {
      const judul = modal.querySelector("#isi_realisasi_hasil_kerja")?.value ?? "";
      const isiPortal = (modal.querySelector("#isi_realisasi_realisasi")?.value ?? "").trim();
      const rhk = L.cocokkanRhkRealisasi(judul, d.rhk);
      const item = rhk ? d.realisasi.find((x) => x.rhkId === rhk.id) : null;
      if (!rhk) {
        deteksi = `<p class="galat">RHK pada formulir ini tidak dikenali dari Rencana SKP Anda.</p>`;
      } else if (!item) {
        deteksi = `<div class="kartu tanya">
          <p>Formulir realisasi: <strong>${esc(rhk.code)}</strong>. Realisasi ${esc(d.tw)} untuk RHK ini belum disimpan di Jejak Kinerja.</p>
          ${isiPortal ? `<button type="button" class="kecil" data-aksi="impor-realisasi-modal" data-rhk="${esc(rhk.id)}">Impor realisasi ini ke DB</button>` : ""}
        </div>`;
      } else {
        const sama = isiPortal && L.normal(isiPortal) === L.normal(item.teks);
        const beda = isiPortal && !sama;
        deteksi = `<div class="kartu">
          <div class="baris antara"><strong>Formulir realisasi: ${esc(rhk.code)}</strong>
            ${sama ? `<span class="lencana hijau">✓ Sesuai DB</span>` : beda ? `<span class="lencana">Berbeda dg DB</span>` : ""}
          </div>
          <p class="redup potong">${esc(item.teks)}</p>
          <div class="baris">
            <button type="button" data-aksi="isi-realisasi" data-rhk="${esc(rhk.id)}">Isi realisasi</button>
            ${beda ? `<button type="button" class="kecil kedua" data-aksi="impor-realisasi-modal" data-rhk="${esc(rhk.id)}">Perbarui DB dari portal</button>` : ""}
          </div>
        </div>`;
      }
    }
    const daftar = d.realisasi.length
      ? `<ul class="daftar">${d.realisasi
          .map((x) => `<li><strong>${esc(x.rhkCode)}</strong> <button type="button" class="kecil kedua" data-aksi="salin" data-rhk="${esc(x.rhkId)}">Salin teks</button></li>`)
          .join("")}</ul>`
      : `<p class="redup">Belum ada realisasi ${esc(d.tw)} yang disimpan di Jejak Kinerja.</p>`;
    return statusKartu + deteksi + `<p class="redup kecil">Realisasi tersimpan ${esc(d.tw)}:</p>` + daftar;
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
    const linkRaw = !isHoliday && form.linkBukti ? form.linkBukti.trim() : "";
    const linkBukti = /^https:\/\//i.test(linkRaw) ? linkRaw.slice(0, 500) : null;
    return {
      baris: {
        tanggal,
        rhkId,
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
      judul: perbaruiId ? "Perbarui Log di DB" : "Impor Log dari Formulir",
      pesan: perbaruiId
        ? "Catatan log di database Jejak Kinerja akan ditimpa sesuai isi formulir portal OSDM."
        : "Catatan log dari formulir portal OSDM akan disimpan ke database Jejak Kinerja dan ditandai sudah di portal.",
      detail: [
        `Tanggal: ${baris.tanggal}`,
        `Aktivitas: ${baris.namaAktivitas}`,
        baris.isHoliday ? "Jenis: Hari Libur / Cuti" : baris.rhkId ? `RHK: ${rhkDari(baris.rhkId)?.code || "Terpilih"}` : "Status RHK: Menunggu RHK",
      ],
      labelYa: perbaruiId ? "Ya, Perbarui DB" : "Ya, Impor Log",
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
      entri: disaring.map((e) => ({ ...e, terpilih: !e.sudahAda })),
    };
  }

  function mintaImporKalender() {
    if (keadaan.sedangImpor || !keadaan.imporKalender) return;
    const { defaultRhkId, entri } = keadaan.imporKalender;
    const dipilih = entri.filter((e) => e.terpilih);
    if (!dipilih.length) return info("Pilih minimal satu log untuk diimpor.");

    const kerjaTanpaRhk = !defaultRhkId ? dipilih.filter((e) => !e.isHoliday).length : 0;
    const detail = [
      `Jumlah log terpilih: ${dipilih.length} entri`,
      "Log duplikat di database dilewati otomatis.",
    ];
    if (kerjaTanpaRhk > 0) detail.push(`${kerjaTanpaRhk} log kerja akan berstatus Menunggu RHK (petakan di /log/petakan).`);
    if (dipilih.some((e) => /\.\.\.$|…$/.test(e.namaAktivitas) || /\.\.\.$|…$/.test(e.deskripsi))) {
      detail.push("Sebagian teks kalender OSDM berakhiran elipsis; periksa kelengkapannya setelah diimpor.");
    }

    mintaKonfirmasiImpor({
      judul: "Impor Massal Log Kalender",
      pesan: "Data log terpilih dari kalender OSDM akan disimpan ke database Jejak Kinerja dan ditandai sudah di portal.",
      detail,
      labelYa: `Ya, Impor ${dipilih.length} Log`,
      jalankan: async () => {
        const baris = dipilih.map((e) => ({
          tanggal: e.tanggal,
          rhkId: e.isHoliday ? null : defaultRhkId || null,
          isHoliday: e.isHoliday,
          namaAktivitas: e.namaAktivitas,
          deskripsi: e.deskripsi,
          kuantitas: e.isHoliday ? null : 1,
          satuan: e.isHoliday ? null : "Kegiatan",
          linkBukti: null,
        }));
        const r = await kirim({ aksi: "imporLog", sumber: "kalender", baris });
        if (!r.ok) return info(r.data?.galat || "Gagal mengimpor log kalender.");
        keadaan.imporKalender = null;
        await muat(true);
        const d = r.data || {};
        const bagian = [`${d.tersimpan ?? 0} log diimpor`];
        if (d.dilewatiDuplikat) bagian.push(`${d.dilewatiDuplikat} duplikat dilewati`);
        if (d.menungguRhk) bagian.push(`${d.menungguRhk} Menunggu RHK (/log/petakan)`);
        info(bagian.join(" · ") + ".");
      },
    });
  }

  async function mintaImporRhk() {
    if (keadaan.sedangImpor) return;
    await segarkanDeteksiPortal();
    const { tabelRhk, pegawai, tahunPortal } = keadaan.portal;
    if (!tabelRhk.length) return info("Tabel RHK OSDM tidak ditemukan di halaman ini.");
    const tahun = keadaan.data?.tahun || tahunPortal || new Date().getFullYear();
    const detail = [
      `Tahun Rencana SKP: ${tahun}`,
      `Total RHK terbaca: ${tabelRhk.length} (${tabelRhk.filter((r) => r.jenis === "Utama").length} Utama, ${tabelRhk.filter((r) => r.jenis === "Tambahan").length} Tambahan)`,
      "Jika Rencana SKP aktif tahun ini sudah ada, versi lama akan diarsipkan dan log/realisasi berkode sama dipindahkan otomatis.",
    ];
    mintaKonfirmasiImpor({
      judul: "Impor RHK dari Tabel OSDM",
      pesan: "Daftar RHK dan indikator dari halaman OSDM akan disimpan sebagai Rencana SKP aktif di Jejak Kinerja.",
      detail,
      labelYa: `Ya, Impor ${tabelRhk.length} RHK`,
      jalankan: async () => {
        const r = await kirim({
          aksi: "imporRhk",
          tahun,
          pegawai,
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
    const modal = modalTerbuka("#modalRealisasi");
    const teks = (modal?.querySelector("#isi_realisasi_realisasi")?.value || "").trim();
    const rhk = rhkDari(rhkId);
    if (!modal || !rhk || !teks) return info("Isian realisasi di modal OSDM masih kosong.");

    const d = keadaan.data;
    mintaKonfirmasiImpor({
      judul: `Impor Realisasi ${rhk.code} (${d.tw})`,
      pesan: `Narasi realisasi ${d.tw} tahun ${d.tahun} untuk ${rhk.code} di database Jejak Kinerja akan disimpan/ditimpa dengan teks dari modal OSDM.`,
      detail: [`RHK: ${rhk.code} · ${rhk.shortTitle || rhk.title}`, `Panjang teks: ${teks.length} karakter`],
      labelYa: "Ya, Simpan Realisasi",
      jalankan: async () => {
        const r = await kirim({ aksi: "imporRealisasi", tahun: d.tahun, periode: d.tw, items: [{ rhkId: rhk.id, teks }] });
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
    const kandidat = items.filter((x) => x.rhkId && x.teksPortal && (x.status === "hanyaPortal" || x.status === "beda"));
    if (!kandidat.length) return info(`Semua realisasi ${d.tw} yang terbaca di tabel OSDM sudah sesuai dengan DB.`);

    const adaTimpa = kandidat.filter((x) => x.status === "beda").length;
    const detail = [
      `Periode: ${d.tw} ${d.tahun}`,
      `Total diimpor: ${kandidat.length} RHK (${kandidat.length - adaTimpa} baru${adaTimpa ? `, ${adaTimpa} menimpa isi DB yang berbeda` : ""})`,
    ];
    mintaKonfirmasiImpor({
      judul: `Impor Realisasi ${d.tw} dari OSDM`,
      pesan: `Narasi realisasi pada tabel OSDM akan disimpan ke database Jejak Kinerja.`,
      detail,
      labelYa: `Ya, Impor ${kandidat.length} Realisasi`,
      jalankan: async () => {
        const r = await kirim({
          aksi: "imporRealisasi",
          tahun: d.tahun,
          periode: d.tw,
          items: kandidat.map((k) => ({ rhkId: k.rhkId, teks: k.teksPortal })),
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
    const el = e.target.closest("[data-aksi]");
    if (!el) return;
    const a = el.dataset.aksi;
    if (a === "tutup") setPanel(false);
    else if (a === "buka-log") kirim({ aksi: "bukaApp", jalur: "/log" });
    else if (a === "muat-ulang") muat(true);
    else if (a === "tab") {
      keadaan.tabManual = true;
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
    else if (a === "impor-modal") mintaImporModal(null);
    else if (a === "perbarui-modal") mintaImporModal(el.dataset.id || null);
    else if (a === "pindai-kalender") bukaPindaiKalender();
    else if (a === "tutup-impor-kalender") {
      keadaan.imporKalender = null;
      gambar();
    } else if (a === "simpan-impor-kalender") mintaImporKalender();
    else if (a === "impor-rhk") mintaImporRhk();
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
      const targetIdx = keadaan.targetTanggal ? L.indeksUntukTanggal(r.data.logs, keadaan.targetTanggal) : -1;
      keadaan.targetTanggal = null;
      keadaan.idx = targetIdx !== -1 ? targetIdx : L.indeksAwal(r.data.logs);
      keadaan.status = "siap";
      await segarkanDeteksiPortal();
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
    await segarkanDeteksiPortal();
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
    if (t.closest?.("#modalUbah, #modalTambah, #modalRealisasi, #ajax_modal_update, .calendar-events, #evoCalendar")) return true;
    for (const n of m.addedNodes || []) {
      if (n.nodeType === 1 && (n.matches?.(".modal, #modalUbah, #modalTambah, #modalRealisasi") || n.querySelector?.("#modalUbah, #modalTambah, #modalRealisasi"))) {
        return true;
      }
    }
    return false;
  }

  new MutationObserver((mutasi) => {
    if (!mutasi.some(relevanMutasi)) return;
    jadwalkanSegarkan();
  }).observe(document.body, { attributes: true, attributeFilter: ["class", "style"], childList: true, subtree: true });

  document.addEventListener("JK_PORTAL_BERUBAH", () => jadwalkanSegarkan());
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
      if (el.closest?.("#modalUbah, #modalTambah, #modalRealisasi")) {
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
    .panel { position: fixed; right: 16px; bottom: 60px; z-index: 2147483647; width: 356px; max-width: calc(100vw - 32px); max-height: calc(100vh - 90px); overflow: auto; background: #fff; color: #1f2937; border: 1px solid #e5e7eb; border-radius: 10px; box-shadow: 0 8px 24px rgba(0,0,0,.18); padding: 12px; font-size: 13px; line-height: 1.45; }
    header { display: flex; align-items: center; gap: 8px; margin-bottom: 8px; }
    .tutup { margin-left: auto; background: none; border: 0; font-size: 18px; cursor: pointer; color: #4b5563; }
    .lencana { font-size: 11px; padding: 1px 6px; border-radius: 4px; background: #fef3c7; color: #78350f; }
    .lencana.hijau { background: #dcfce7; color: #14532d; }
    .lencana.biru { background: #dbeafe; color: #1e40af; }
    button { height: 30px; padding: 0 10px; border: 0; border-radius: 6px; background: #1d4ed8; color: #fff; font-size: 13px; font-weight: 600; cursor: pointer; }
    button:disabled { opacity: .55; cursor: not-allowed; }
    button.kedua { background: #fff; color: #1f2937; border: 1px solid #cbd5e1; }
    button.kecil { height: 26px; font-size: 12px; }
    .baris { display: flex; gap: 6px; align-items: center; flex-wrap: wrap; margin: 6px 0; }
    .antara { justify-content: space-between; }
    .tabs { display: flex; gap: 4px; border-bottom: 1px solid #e5e7eb; margin: 8px 0; }
    .tabs button { background: none; color: #4b5563; border-radius: 0; font-weight: 500; }
    .tabs button[aria-selected="true"] { color: #1f2937; box-shadow: inset 0 -2px 0 #1f2937; }
    .kartu { border: 1px solid #e5e7eb; border-radius: 8px; padding: 8px 10px; margin: 6px 0; background: #f8fafc; }
    .tanya { background: #eff6ff; border-color: #bfdbfe; }
    .peringatan { background: #fffbeb; border-color: #f59e0b; }
    .daftar-peringatan { margin: 6px 0 8px 16px; padding: 0; font-size: 11.5px; color: #78350f; }
    .daftar-peringatan li { margin: 2px 0; }
    .judul { font-weight: 600; margin: 4px 0 2px; }
    .judul-kecil { font-weight: 600; font-size: 12px; }
    .redup { color: #4b5563; margin: 4px 0; }
    .kecil { font-size: 11.5px; }
    .potong { display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
    .galat { color: #b91c1c; }
    .info { min-height: 1em; color: #1e3a8a; margin: 6px 0; }
    .centang { display: flex; gap: 6px; align-items: center; font-size: 12px; color: #374151; }
    select { height: 28px; max-width: 100%; border: 1px solid #cbd5e1; border-radius: 6px; margin-left: 4px; }
    .daftar { list-style: none; padding: 0; margin: 4px 0; }
    .daftar li { display: flex; justify-content: space-between; align-items: center; padding: 3px 0; }
    .daftar-impor { max-height: 210px; overflow: auto; border: 1px solid #dbeafe; border-radius: 6px; background: #fff; padding: 4px; margin: 6px 0; }
    .item-impor { display: flex; gap: 8px; align-items: flex-start; padding: 6px; border-bottom: 1px solid #f1f5f9; cursor: pointer; }
    .item-impor:last-child { border-bottom: 0; }
    .item-impor.duplikat { opacity: .72; }
    footer { margin-top: 8px; padding-top: 8px; border-top: 1px solid #e5e7eb; font-size: 11px; color: #4b5563; }
    p { margin: 4px 0; }`;
  }
})();
