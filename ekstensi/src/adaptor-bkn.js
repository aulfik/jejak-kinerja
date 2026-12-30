// Adaptor Jejak Kinerja untuk e-Kinerja BKN (https://kinerja.bkn.go.id).
// Dunia terisolasi saja (tanpa page-bridge MAIN world).
// Hanya membaca DOM portal dan mengisi formulir yang dibuka lewat klik pengguna (e.isTrusted);
// tidak pernah menekan OK/Simpan/Submit/Hapus/Ajukan/Kirim/Setuju, tidak pernah memanggil form.submit(),
// tidak pernah mengirim HTTP mutasi ke kinerja.bkn.go.id, dan tidak pernah membaca cookie/storage/token portal.
(function () {
  "use strict";
  if (window.__JK_BKN__) return;
  window.__JK_BKN__ = true;

  const L = globalThis.JKLib;
  const Dom = globalThis.JKDom;
  const Inti = globalThis.JKInti;
  const { kirim, esc } = Inti;

  const BATAS_REALISASI = 45;
  const BATAS_SUMBER_DATA = 255;

  const LABEL_BULAN = [
    ["B01", "Januari (B01)"],
    ["B02", "Februari (B02)"],
    ["B03", "Maret (B03)"],
    ["B04", "April (B04)"],
    ["B05", "Mei (B05)"],
    ["B06", "Juni (B06)"],
    ["B07", "Juli (B07)"],
    ["B08", "Agustus (B08)"],
    ["B09", "September (B09)"],
    ["B10", "Oktober (B10)"],
    ["B11", "November (B11)"],
    ["B12", "Desember (B12)"],
    ["Tahunan", "Tahunan"],
  ];

  const BULAN_INDO = {
    januari: "01",
    februari: "02",
    maret: "03",
    april: "04",
    mei: "05",
    juni: "06",
    juli: "07",
    agustus: "08",
    september: "09",
    oktober: "10",
    november: "11",
    desember: "12",
  };

  const POLA_TOMBOL_TERLARANG =
    /(^|\b)(ok|simpan|save|submit|hapus|delete|ajukan|kirim(\s+ke\s+siasn)?|setuju|approve|tolak|reject)(\b|$)/i;

  const ASPEK_SAH = new Set(["kuantitas", "kualitas", "waktu", "biaya"]);

  const keadaan = {
    status: "memuat", // memuat | masuk | langganan | galat | siap
    galat: "",
    info: "",
    infoJenis: "info", // info | peringatan | galat | sukses
    appUrl: "",
    userId: null,
    panelBuka: false,
    rute: deteksiRuteBkn(location.pathname),
    periode: null,
    periodeManual: false,
    tahun: new Date().getFullYear(),
    data: null,
    sedangProses: false,
    barisEviden: [],
    tenggat: null,
    isKinerjaHarian: false,
    jamMulai: "08:00",
    jamSelesai: "16:00",
    isSelesai: false,
    logBaruDiisiId: null,
  };

  let timerInfo = null;
  let pengamatModalAktif = null;

  const uiPanel = Inti.buatPanel({
    onTogglePemicu: () => setPanel(!keadaan.panelBuka),
    onKlikLatar: () => {},
  });
  const { host, panel, pemicu, sembunyikanTooltip } = uiPanel;
  uiPanel.pasangTooltipPanel();

  function deteksiRuteBkn(pathname) {
    const bersih = String(pathname || "/").split("?")[0].split("#")[0];
    let m = /^\/kinerja_harian\/([^/]+)\/([^/]+)(?:\/[^/]*)?\/?$/i.exec(bersih);
    if (m) return { halaman: "kinerja_harian", skpId: m[1], periodeId: m[2] };
    m = /^\/skp\/([^/]+)\/penilaian\/([^/]+)\/rencana_aksi\/?$/i.exec(bersih);
    if (m) return { halaman: "rencana_aksi", skpId: m[1], periodeId: m[2] };
    m = /^\/skp\/([^/]+)\/penilaian\/([^/]+)\/eviden\/?$/i.exec(bersih);
    if (m) return { halaman: "eviden", skpId: m[1], periodeId: m[2] };
    m = /^\/skp(?:\/([^/]+))?\/?$/i.exec(bersih);
    if (m) return { halaman: "skp", skpId: m[1] || null, periodeId: null };
    return { halaman: "lain", skpId: null, periodeId: null };
  }

  function deteksiKinerjaHarianPortal() {
    const kandidat = Array.from(document.querySelectorAll('a[href*="/kinerja_harian"], a, button, li, span')).filter(
      (el) => !host.contains(el),
    );
    return kandidat.some(
      (el) =>
        /\/kinerja_harian\b/i.test(el.getAttribute?.("href") || "") ||
        /progress\s+harian/i.test(teksBersih(el)),
    );
  }

  function hariIniJakarta() {
    try {
      return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
    } catch {
      return new Date().toISOString().slice(0, 10);
    }
  }

  function periodeSekarangBawaan() {
    const bln = hariIniJakarta().slice(5, 7);
    return `B${bln}`;
  }

  function teksUntukDeteksiPeriode() {
    const kandidat = document.querySelectorAll("h1, h2, h3, h4, .card-header, .page-heading, .page-title, .breadcrumb");
    const bagian = [];
    for (const el of kandidat) {
      if (host.contains(el)) continue;
      const t = (el.textContent || "").replace(/\s+/g, " ").trim();
      if (t) bagian.push(t);
    }
    return bagian.join(" | ");
  }

  function info(teks, jenis = "info") {
    if (timerInfo) {
      clearTimeout(timerInfo);
      timerInfo = null;
    }
    keadaan.info = teks || "";
    keadaan.infoJenis = jenis;
    gambar();
    if (teks && jenis !== "peringatan" && jenis !== "galat") {
      timerInfo = setTimeout(() => {
        timerInfo = null;
        if (keadaan.info === teks) {
          keadaan.info = "";
          gambar();
        }
      }, 9000);
    }
  }

  function setPanel(buka) {
    if (!buka) sembunyikanTooltip();
    keadaan.panelBuka = Boolean(buka);
    panel.hidden = !keadaan.panelBuka;
    pemicu.setAttribute("aria-expanded", String(keadaan.panelBuka));
    chrome.storage.local.set({ panelBukaBkn: keadaan.panelBuka });
    if (keadaan.panelBuka) {
      segarkanKonteksHalaman();
      gambar();
    }
  }

  // ---------- Keamanan tombol pemicu ----------
  function labelTombol(el) {
    return [el.getAttribute("aria-label"), el.getAttribute("title"), el.textContent]
      .filter(Boolean)
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function klikAmanPemicu(el) {
    if (!el || typeof el.click !== "function" || el.disabled) return false;
    if (el.getAttribute("type") === "submit" && el.closest("form")) return false;
    const label = labelTombol(el);
    if (label && POLA_TOMBOL_TERLARANG.test(label)) return false;
    el.click();
    return true;
  }

  function terlihat(el) {
    if (!el || !el.isConnected) return false;
    if (el.hasAttribute("hidden")) return false;
    const gaya = window.getComputedStyle(el);
    if (gaya.display === "none" || gaya.visibility === "hidden") return false;
    if (el.classList.contains("modal") && !el.classList.contains("show") && gaya.display === "none") return false;
    return true;
  }

  function cariModalDengan(selektorList) {
    const kandidat = document.querySelectorAll('.modal, [role="dialog"]');
    for (const m of kandidat) {
      if (host.contains(m)) continue;
      if (!terlihat(m)) continue;
      const lengkap = selektorList.every((sel) => Boolean(m.querySelector(sel)));
      if (lengkap) return m;
    }
    return null;
  }

  function awasiTutupModal(modal, onTutup) {
    if (pengamatModalAktif) {
      pengamatModalAktif.disconnect();
      pengamatModalAktif = null;
    }
    let selesai = false;
    const cek = () => {
      if (selesai) return;
      if (!modal.isConnected || !terlihat(modal)) {
        selesai = true;
        if (pengamatModalAktif) {
          pengamatModalAktif.disconnect();
          pengamatModalAktif = null;
        }
        onTutup();
      }
    };
    const pengamat = new MutationObserver(cek);
    pengamat.observe(modal, { attributes: true, attributeFilter: ["class", "style", "hidden", "aria-hidden"] });
    pengamat.observe(document.body, { childList: true, subtree: true });
    pengamatModalAktif = pengamat;
  }

  // ---------- Deteksi konteks & parser DOM BKN ----------
  function segarkanKonteksHalaman() {
    keadaan.rute = deteksiRuteBkn(location.pathname);
    keadaan.isKinerjaHarian =
      keadaan.rute.halaman === "kinerja_harian" || deteksiKinerjaHarianPortal();
    if (keadaan.rute.halaman === "kinerja_harian") {
      if (!keadaan.periodeManual) {
        const deteksi = L.periodeDariSegmenKinerjaHarian(
          keadaan.rute.periodeId,
          teksUntukDeteksiPeriode(),
        );
        keadaan.periode = deteksi || keadaan.periode || periodeSekarangBawaan();
      }
    } else if (keadaan.rute.halaman === "rencana_aksi" || keadaan.rute.halaman === "eviden") {
      if (!keadaan.periodeManual) {
        const deteksi = L.periodeDariTeksBkn(teksUntukDeteksiPeriode());
        keadaan.periode = deteksi || keadaan.periode || periodeSekarangBawaan();
      }
    }
    if (keadaan.rute.halaman === "eviden") {
      keadaan.tenggat = L.parseBannerTenggat(document.body?.innerText || document.body?.textContent || "");
      keadaan.barisEviden = L.parseTabelEviden(document.body?.innerHTML || "");
    } else {
      keadaan.tenggat = null;
      keadaan.barisEviden = [];
    }
  }

  function teksBersih(el) {
    return String(el?.textContent || "").replace(/\s+/g, " ").trim();
  }

  function parseTanggalIndo(tgl, blnNama, thn) {
    const b = BULAN_INDO[String(blnNama || "").toLowerCase()];
    if (!b) return null;
    const h = String(tgl).padStart(2, "0");
    return `${thn}-${b}-${h}`;
  }

  function parsePeriodeSkpBkn(teks) {
    const raw = String(teks || "").replace(/\s+/g, " ");
    const pola =
      /(\d{1,2})\s+(januari|februari|maret|april|mei|juni|juli|agustus|september|oktober|november|desember)\s+(20\d{2})\s*(?:s\/d|s\.d\.?|sd|–|—|-|hingga|sampai)\s*(\d{1,2})\s+(januari|februari|maret|april|mei|juni|juli|agustus|september|oktober|november|desember)\s+(20\d{2})/i;
    const m = pola.exec(raw);
    if (m) {
      const periodeMulai = parseTanggalIndo(m[1], m[2], m[3]);
      const periodeAkhir = parseTanggalIndo(m[4], m[5], m[6]);
      return {
        tahun: Number(m[3]),
        periode: m[0].trim(),
        periodeMulai,
        periodeAkhir,
      };
    }
    const mThn = /\b(20\d{2})\b/.exec(raw);
    const tahun = mThn ? Number(mThn[1]) : new Date().getFullYear();
    return {
      tahun,
      periode: `01 Januari ${tahun} s/d 31 Desember ${tahun}`,
      periodeMulai: `${tahun}-01-01`,
      periodeAkhir: `${tahun}-12-31`,
    };
  }

  function ekstrakKartuOrangBkn(polaJudul) {
    const tabelList = Array.from(document.querySelectorAll("table")).filter((t) => !host.contains(t));
    for (const tabel of tabelList) {
      const teksAtas = [
        tabel.querySelector("thead")?.textContent,
        tabel.closest(".card, section, div")?.querySelector("h1,h2,h3,h4,h5,.card-header,caption")?.textContent,
      ]
        .filter(Boolean)
        .join(" ");
      if (!polaJudul.test(teksAtas)) continue;
      const orang = { nama: null, nip: null, pangkatGol: null, jabatan: null, unitKerja: null };
      for (const tr of tabel.querySelectorAll("tbody tr, tr")) {
        const sel = Array.from(tr.querySelectorAll("th, td"));
        if (sel.length < 2) continue;
        const kunci = teksBersih(sel[0]).toLowerCase();
        const nilai = teksBersih(sel[sel.length - 1]).replace(/^:\s*/, "");
        if (!nilai || nilai === "-") continue;
        if (/\bnama\b/.test(kunci)) orang.nama = nilai.slice(0, 150);
        else if (/pangkat|golongan|\bgol\b/.test(kunci)) orang.pangkatGol = nilai.slice(0, 100);
        else if (/jabatan/.test(kunci)) orang.jabatan = nilai.slice(0, 150);
        else if (/unit\s*kerja|instansi/.test(kunci)) orang.unitKerja = nilai.slice(0, 200);
        // NIP sengaja dibiarkan null untuk menjaga privasi pegawai.
      }
      if (orang.nama || orang.jabatan || orang.unitKerja) return orang;
    }
    return null;
  }

  function petaAspekBkn(rawAspek, peringatanAspek) {
    const teks = String(rawAspek || "").toLowerCase();
    const ditemukan = [];
    for (const k of ASPEK_SAH) {
      if (teks.includes(k)) ditemukan.push(k);
    }
    if (ditemukan.length) return ditemukan;
    if (teks.trim()) peringatanAspek.add(rawAspek.trim());
    return ["kuantitas"];
  }

  function ambilEksternalIdDariBaris(tr) {
    const kandidatAttr = ["data-rhk-id", "data-id", "id"];
    for (const attr of kandidatAttr) {
      const val = tr.getAttribute(attr);
      if (val && /^[a-zA-Z0-9_-]{1,64}$/.test(val.trim())) return val.trim();
    }
    const tautan = tr.querySelector("a[href*='rhk'], a[data-rhk-id]");
    if (tautan) {
      const attrVal = tautan.getAttribute("data-rhk-id");
      if (attrVal) return attrVal.trim().slice(0, 64);
      const href = tautan.getAttribute("href") || "";
      const m = /rhk[_-]?id=([^&]+)/i.exec(href) || /\/rhk\/([^/?#]+)/i.exec(href);
      if (m) return m[1].slice(0, 64);
    }
    return null;
  }

  function kembangkanBarisTabel(tabel) {
    const bodyRows = tabel.tBodies?.length
      ? Array.from(tabel.tBodies).flatMap((tb) => Array.from(tb.rows))
      : Array.from(tabel.querySelectorAll("tr")).filter((tr) => !tr.closest("thead") && tr.querySelector("td"));
    const grid = [];
    for (let r = 0; r < bodyRows.length; r++) {
      if (!grid[r]) grid[r] = [];
      let c = 0;
      const cells = Array.from(bodyRows[r].querySelectorAll("th, td"));
      for (const cell of cells) {
        while (grid[r][c]) c++;
        const rs = Math.max(1, parseInt(cell.getAttribute("rowspan") || "1", 10) || 1);
        const cs = Math.max(1, parseInt(cell.getAttribute("colspan") || "1", 10) || 1);
        for (let dr = 0; dr < rs; dr++) {
          if (!grid[r + dr]) grid[r + dr] = [];
          for (let dc = 0; dc < cs; dc++) {
            grid[r + dr][c + dc] = { cell, tr: bodyRows[r], isOrigin: dr === 0 && dc === 0 };
          }
        }
        c += cs;
      }
    }
    return { bodyRows, grid };
  }

  function ekstrakSkpBknDariDom() {
    const peringatanAspek = new Set();
    const teksHalaman = document.body?.innerText || document.body?.textContent || "";
    const infoPeriode = parsePeriodeSkpBkn(teksHalaman);
    const pegawai = ekstrakKartuOrangBkn(/pegawai\s+yang\s+dinilai/i);
    const pejabatPenilai = ekstrakKartuOrangBkn(/pejabat\s+penilai/i);

    // Cari tabel RHK berdasarkan header
    const tabelList = Array.from(document.querySelectorAll("table")).filter((t) => !host.contains(t));
    let tabelRhk = null;
    let kol = null;

    for (const tabel of tabelList) {
      const headRow = tabel.querySelector("thead tr") || tabel.querySelector("tr");
      if (!headRow) continue;
      const headers = Array.from(headRow.querySelectorAll("th, td")).map((th) => teksBersih(th).toLowerCase());
      const cari = (pola, kecuali) => {
        for (let i = 0; i < headers.length; i++) {
          if (kecuali && kecuali.test(headers[i])) continue;
          if (pola.test(headers[i])) return i;
        }
        return -1;
      };
      const kRhk = cari(/\brhk\b|rencana\s+hasil\s+kerja/, /pimpinan|atasan/);
      const kIki = cari(/\biki\b|indikator/);
      const kTarget = cari(/target/);
      if (kRhk !== -1 && (kIki !== -1 || kTarget !== -1)) {
        tabelRhk = tabel;
        kol = {
          no: cari(/^(no|nomor)\b/),
          rhkPimpinan: cari(/pimpinan|atasan|diintervensi/),
          rhk: kRhk,
          aspek: cari(/aspek/),
          iki: kIki,
          target: kTarget,
          perspektif: cari(/perspektif/),
        };
        break;
      }
    }

    const rhk = [];
    if (tabelRhk && kol) {
      const { bodyRows, grid } = kembangkanBarisTabel(tabelRhk);
      let jenisAktif = "Utama";
      let noUtama = 0;
      let noTambahan = 0;
      let grupAktif = null;
      let cellRhkTerakhir = null;

      for (let r = 0; r < bodyRows.length; r++) {
        const tr = bodyRows[r];
        const baris = grid[r] || [];
        const selUnik = [...new Set(baris.filter(Boolean).map((x) => x.cell))];
        if (selUnik.length === 1) {
          const t = teksBersih(selUnik[0]).toLowerCase();
          if (/tambahan/.test(t)) {
            jenisAktif = "Tambahan";
            cellRhkTerakhir = null;
            continue;
          }
          if (/utama/.test(t)) {
            jenisAktif = "Utama";
            cellRhkTerakhir = null;
            continue;
          }
        }

        const selRhk = baris[kol.rhk]?.cell;
        const judul = teksBersih(selRhk);
        if (!judul || judul.length < 3) continue;

        if (!grupAktif || selRhk !== cellRhkTerakhir) {
          cellRhkTerakhir = selRhk;
          if (jenisAktif === "Utama") noUtama += 1;
          else noTambahan += 1;
          const code = `${jenisAktif === "Utama" ? "U" : "T"}-${jenisAktif === "Utama" ? noUtama : noTambahan}`;
          const rhkPimpinan = kol.rhkPimpinan !== -1 ? teksBersih(baris[kol.rhkPimpinan]?.cell) || null : null;
          grupAktif = {
            code,
            jenis: jenisAktif,
            title: judul.slice(0, 1000),
            rhkPimpinan: rhkPimpinan ? rhkPimpinan.slice(0, 1000) : null,
            eksternalRhkId: ambilEksternalIdDariBaris(tr),
            indikator: [],
            indikatorTerstruktur: [],
            targetBagian: [],
          };
          rhk.push(grupAktif);
        }

        const ikiTeks = kol.iki !== -1 ? teksBersih(baris[kol.iki]?.cell) : "";
        const targetTeks = kol.target !== -1 ? teksBersih(baris[kol.target]?.cell) : "";
        const aspekRaw = kol.aspek !== -1 ? teksBersih(baris[kol.aspek]?.cell) : "";
        const perspektifRaw = kol.perspektif !== -1 ? teksBersih(baris[kol.perspektif]?.cell) : "";
        if (ikiTeks && ikiTeks !== "-") {
          grupAktif.indikator.push(ikiTeks.slice(0, 1000));
          grupAktif.indikatorTerstruktur.push({
            teks: ikiTeks.slice(0, 1000),
            aspek: petaAspekBkn(aspekRaw, peringatanAspek),
            targetTeks: targetTeks && targetTeks !== "-" ? targetTeks.slice(0, 300) : null,
            perspektif: perspektifRaw && perspektifRaw !== "-" ? perspektifRaw.slice(0, 100) : null,
            eksternalIndikatorId: null,
          });
        }
        if (targetTeks && targetTeks !== "-") grupAktif.targetBagian.push(targetTeks);
      }
    }

    // Perilaku kerja
    const perilaku = [];
    for (const tabel of tabelList) {
      const headText = teksBersih(tabel.querySelector("thead"));
      if (!/perilaku\s+kerja/i.test(headText) && !/berakhlak/i.test(tabel.closest(".card,section")?.textContent || "")) continue;
      for (const tr of tabel.querySelectorAll("tbody tr")) {
        const sel = Array.from(tr.querySelectorAll("td"));
        if (sel.length < 2) continue;
        const aspek = teksBersih(sel[1]?.querySelector("strong, b") || sel[sel.length >= 3 ? 1 : 0]);
        if (!aspek || aspek.length < 3 || /^\d+\.?$/.test(aspek)) continue;
        const butir = Array.from(sel[sel.length >= 3 ? 1 : 0].querySelectorAll("li")).map(teksBersih).filter(Boolean);
        const ekspektasi = sel.length >= 3 ? teksBersih(sel[2]) : "";
        perilaku.push({ aspek: aspek.slice(0, 120), butir: butir.slice(0, 15), ekspektasiKhusus: ekspektasi.slice(0, 1000) });
      }
      if (perilaku.length) break;
    }

    // Lampiran
    const lampiran = { dukunganSumberDaya: [], skemaPertanggungjawaban: [], konsekuensi: [] };
    for (const tabel of tabelList) {
      if (!/lampiran/i.test(tabel.closest(".card,section")?.querySelector("h1,h2,h3,h4,h5,.card-header")?.textContent || "") &&
          !/dukungan\s+sumber\s+daya/i.test(tabel.textContent || "")) continue;
      let bagianAktif = null;
      for (const tr of tabel.querySelectorAll("tr")) {
        const t = teksBersih(tr);
        if (!t) continue;
        if (/dukungan\s+sumber\s+daya/i.test(t) && tr.querySelectorAll("td,th").length <= 2) { bagianAktif = "dukunganSumberDaya"; continue; }
        if (/skema\s+pertanggungjawaban/i.test(t) && tr.querySelectorAll("td,th").length <= 2) { bagianAktif = "skemaPertanggungjawaban"; continue; }
        if (/konsekuensi/i.test(t) && tr.querySelectorAll("td,th").length <= 2) { bagianAktif = "konsekuensi"; continue; }
        if (bagianAktif) {
          const item = t.replace(/^\d+[.)]\s*/, "").trim();
          if (item && item.length >= 3) lampiran[bagianAktif].push(item.slice(0, 1000));
        }
      }
    }

    return {
      ...infoPeriode,
      pegawai,
      pejabatPenilai,
      perilaku,
      lampiran,
      peringatanAspek: [...peringatanAspek],
      rhk: rhk.map((r) => ({
        code: r.code,
        jenis: r.jenis,
        title: r.title,
        rhkPimpinan: r.rhkPimpinan,
        eksternalRhkId: r.eksternalRhkId,
        indikator: [...new Set(r.indikator)].slice(0, 30),
        indikatorTerstruktur: r.indikatorTerstruktur.slice(0, 30),
        targetDeskripsi: [...new Set(r.targetBagian)].join("; ").slice(0, 1000),
      })),
    };
  }

  // ---------- Pencocokan data JK ↔ baris tabel BKN ----------
  function cariRencanaBkn() {
    const daftar = keadaan.data?.daftarRencana || [];
    return (
      daftar.find((r) => r.portal === "bkn" && r.eksternalId && keadaan.rute.skpId && r.eksternalId === keadaan.rute.skpId) ||
      daftar.find((r) => r.portal === "bkn" && r.tahun === keadaan.tahun) ||
      daftar.find((r) => r.portal === "bkn") ||
      null
    );
  }

  function cariRhkJkDariJudul(judulPortal) {
    const daftar = keadaan.data?.rhk || [];
    if (!daftar.length || !judulPortal) return null;
    const cocok = L.cocokkanBarisBkn(
      daftar.map((r) => r.title),
      judulPortal,
      0,
    );
    return cocok ? daftar[cocok.indeks] : null;
  }

  function ambilBarisTabelRencanaAksi() {
    const tabelList = Array.from(document.querySelectorAll("table")).filter((t) => !host.contains(t));
    for (const tabel of tabelList) {
      const thead = teksBersih(tabel.querySelector("thead")).toLowerCase();
      if (!/rhk|rencana\s+hasil\s+kerja/.test(thead) && !/rencana\s+aksi/.test(thead)) continue;
      const headCells = Array.from((tabel.querySelector("thead tr") || tabel.querySelector("tr")).querySelectorAll("th, td"));
      let kolRhk = headCells.findIndex((th) => /\brhk\b|rencana\s+hasil\s+kerja/i.test(teksBersih(th)) && !/pimpinan|atasan/i.test(teksBersih(th)));
      if (kolRhk === -1) kolRhk = headCells.length >= 2 ? 1 : 0;

      const { bodyRows, grid } = kembangkanBarisTabel(tabel);
      const barisHasil = [];
      for (let r = 0; r < bodyRows.length; r++) {
        const cellRhk = grid[r]?.[kolRhk]?.cell;
        const judul = teksBersih(cellRhk);
        if (!judul) continue;
        barisHasil.push({ tr: bodyRows[r], judul });
      }
      if (barisHasil.length) return barisHasil;
    }
    return [];
  }

  function cariTombolEditRencanaAksi(tr) {
    const kandidat = Array.from(tr.querySelectorAll("button, a.btn, [role='button']")).filter((el) => !host.contains(el));
    for (const el of kandidat) {
      const label = labelTombol(el);
      if (POLA_TOMBOL_TERLARANG.test(label)) continue;
      if (/\b(edit|ubah|tambah\s+rencana|aksi)\b/i.test(label) || el.classList.contains("btn-warning")) {
        return el;
      }
    }
    return kandidat.find((el) => !POLA_TOMBOL_TERLARANG.test(labelTombol(el))) || null;
  }

  function ambilBarisTabelEvidenDom() {
    const tabelList = Array.from(document.querySelectorAll("table")).filter((t) => !host.contains(t));
    for (const tabel of tabelList) {
      const theadCells = Array.from((tabel.querySelector("thead tr") || tabel.querySelector("tr")).querySelectorAll("th, td"));
      const headers = theadCells.map((th) => teksBersih(th).toLowerCase());
      const kRhk = headers.findIndex((h) => (/\brhk\b|rencana\s+hasil\s+kerja/.test(h)) && !/pimpinan|atasan/.test(h));
      const kReal = headers.findIndex((h) => /realisasi/.test(h));
      const kBukti = headers.findIndex((h) => /bukti\s*dukung|eviden/.test(h));
      if (kRhk === -1 || (kReal === -1 && kBukti === -1)) continue;

      const { bodyRows, grid } = kembangkanBarisTabel(tabel);
      const grup = [];
      let aktif = null;
      let cellTerakhir = null;
      for (let r = 0; r < bodyRows.length; r++) {
        const cellRhk = grid[r]?.[kRhk]?.cell;
        const judul = teksBersih(cellRhk);
        if (!judul) continue;
        if (!aktif || cellRhk !== cellTerakhir) {
          cellTerakhir = cellRhk;
          aktif = { judul, trs: [], cellRealisasi: kReal !== -1 ? grid[r]?.[kReal]?.cell : null, cellBukti: kBukti !== -1 ? grid[r]?.[kBukti]?.cell : null };
          grup.push(aktif);
        }
        aktif.trs.push(bodyRows[r]);
      }
      if (grup.length) return grup;
    }
    return [];
  }

  function cariTombolEditRealisasi(grupDom) {
    const ruang = [];
    if (grupDom.cellRealisasi) ruang.push(grupDom.cellRealisasi);
    ruang.push(...grupDom.trs);
    for (const root of ruang) {
      const tombolList = Array.from(root.querySelectorAll("button, a.btn")).filter((el) => !host.contains(el));
      const prioritas = tombolList.find((el) => {
        if (POLA_TOMBOL_TERLARANG.test(labelTombol(el))) return false;
        const kls = el.className || "";
        return (
          /edit\s+realisasi|ubah\s+realisasi/i.test(labelTombol(el)) ||
          (/\bicon\b/.test(kls) && /\bbtn-warning\b/.test(kls)) ||
          (/\bpy-1\b/.test(kls) && /\bpx-1\b/.test(kls) && /\bbtn-warning\b/.test(kls))
        );
      });
      if (prioritas) return prioritas;
    }
    if (grupDom.cellRealisasi) {
      return Array.from(grupDom.cellRealisasi.querySelectorAll("button, a.btn")).find(
        (el) => !POLA_TOMBOL_TERLARANG.test(labelTombol(el)),
      ) || null;
    }
    return null;
  }

  function cariTombolEditBuktiDukung(grupDom) {
    const ruang = [];
    if (grupDom.cellBukti) ruang.push(grupDom.cellBukti);
    ruang.push(...grupDom.trs);
    for (const root of ruang) {
      const tombolList = Array.from(root.querySelectorAll("button, a.btn")).filter((el) => !host.contains(el));
      const prioritas = tombolList.find((el) => {
        if (POLA_TOMBOL_TERLARANG.test(labelTombol(el))) return false;
        const kls = el.className || "";
        return (
          /edit\s+bukti|ubah\s+bukti|tambah\s+bukti/i.test(labelTombol(el)) ||
          (/\bbtn-warning\b/.test(kls) && !/\bicon\b/.test(kls) && !/\bpy-1\b/.test(kls))
        );
      });
      if (prioritas) return prioritas;
    }
    if (grupDom.cellBukti) {
      return Array.from(grupDom.cellBukti.querySelectorAll("button, a.btn")).find(
        (el) => !POLA_TOMBOL_TERLARANG.test(labelTombol(el)),
      ) || null;
    }
    return null;
  }

  // ---------- Komunikasi data ----------
  async function muat(paksa = false) {
    keadaan.status = "memuat";
    segarkanKonteksHalaman();
    gambar();

    const s = await kirim({ aksi: "status" });
    keadaan.appUrl = s?.appUrl || "";
    keadaan.userId = s?.userId || null;
    if (!s?.masuk) {
      keadaan.status = "masuk";
      gambar();
      return;
    }

    const periodeKirim = keadaan.periode || periodeSekarangBawaan();
    const r = await kirim({
      aksi: "data",
      portal: "bkn",
      periode: periodeKirim,
      tahun: keadaan.tahun,
      izinTanpaRencana: true,
      paksa,
    });

    if (r?.ok) {
      keadaan.data = r.data;
      if (r.data?.tahun) keadaan.tahun = r.data.tahun;
      if (keadaan.rute.halaman === "eviden" || keadaan.rute.halaman === "rencana_aksi") {
        if (!keadaan.periode) keadaan.periode = r.data?.tw || periodeKirim;
      }
      keadaan.status = "siap";
    } else if (r?.status === 401) {
      keadaan.status = "masuk";
    } else if (r?.status === 402) {
      keadaan.status = "langganan";
    } else {
      keadaan.status = "galat";
      keadaan.galat = r?.data?.galat || "Gagal memuat data dari Jejak Kinerja.";
    }
    gambar();
  }

  // ---------- Aksi BKN ----------
  async function jalankanSinkronSkp() {
    if (keadaan.sedangProses) return;
    keadaan.sedangProses = true;
    info("Membaca tabel SKP dari halaman portal...");
    try {
      const hasilDom = ekstrakSkpBknDariDom();
      if (!hasilDom.rhk.length) {
        info("Tabel RHK tidak ditemukan di halaman ini. Pastikan halaman detail SKP sudah terbuka penuh.", "galat");
        return;
      }
      const rencanaBkn = cariRencanaBkn();
      const payload = {
        aksi: "imporRhk",
        tahun: hasilDom.tahun,
        portal: "bkn",
        rencanaId: rencanaBkn?.id || null,
        eksternalSkpId: keadaan.rute.skpId || null,
        periodeMulai: hasilDom.periodeMulai,
        periodeAkhir: hasilDom.periodeAkhir,
        periodeEvaluasi: "bulanan",
        pendekatan: "Kuantitatif",
        periode: hasilDom.periode,
        ...(hasilDom.pegawai ? { pegawai: hasilDom.pegawai } : {}),
        ...(hasilDom.pejabatPenilai ? { pejabatPenilai: hasilDom.pejabatPenilai } : {}),
        perilaku: hasilDom.perilaku,
        lampiran: hasilDom.lampiran,
        isKinerjaHarian: Boolean(keadaan.isKinerjaHarian),
        mode: rencanaBkn ? "sinkron" : "gabung",
        rhk: hasilDom.rhk,
      };
      const r = await kirim(payload);
      if (!r?.ok) {
        info(r?.data?.galat || "Gagal menyinkronkan SKP e-Kinerja BKN.", "galat");
        return;
      }
      await muat(true);
      const ringkas = [];
      ringkas.push(`${hasilDom.rhk.length} RHK terbaca`);
      if (typeof r.data?.ditambahkan === "number") ringkas.push(`${r.data.ditambahkan} ditambahkan`);
      if (typeof r.data?.diperbarui === "number") ringkas.push(`${r.data.diperbarui} diperbarui`);
      if (typeof r.data?.jumlahRhk === "number" && r.data?.ditambahkan === undefined) {
        ringkas.push(`${r.data.jumlahRhk} tersimpan`);
      }
      if (hasilDom.peringatanAspek.length) {
        info(
          `Sinkron selesai (${ringkas.join(", ")}). Aspek tak dikenal dipetakan ke kuantitas: ${hasilDom.peringatanAspek.join(", ")}.`,
          "peringatan",
        );
      } else {
        info(`Sinkron SKP BKN berhasil: ${ringkas.join(", ")}.`, "sukses");
      }
    } finally {
      keadaan.sedangProses = false;
      gambar();
    }
  }

  async function jalankanIsiRencanaAksi(idItem) {
    if (keadaan.sedangProses) return;
    const item = (keadaan.data?.rencanaAksi || []).find((x) => x.id === idItem);
    if (!item) return info("Butir rencana aksi tidak ditemukan.", "galat");
    const rhk = (keadaan.data?.rhk || []).find((r) => r.id === item.rhkId);
    if (!rhk) return info("RHK terkait tidak ditemukan.", "galat");

    const barisTabel = ambilBarisTabelRencanaAksi();
    if (!barisTabel.length) {
      return info("Tabel Rencana Aksi di halaman portal tidak ditemukan.", "galat");
    }

    const daftarItemRhk = (keadaan.data?.rencanaAksi || []).filter((x) => x.rhkId === item.rhkId);
    const indeksKe = Math.max(0, daftarItemRhk.findIndex((x) => x.id === item.id));
    const cocok =
      L.cocokkanBarisBkn(
        barisTabel.map((b) => b.judul),
        rhk.title,
        indeksKe,
      ) || null;
    if (!cocok) {
      return info(`Baris RHK "${rhk.shortTitle || rhk.title}" tidak ditemukan di tabel Rencana Aksi portal.`, "galat");
    }

    const tombolEdit = cariTombolEditRencanaAksi(barisTabel[cocok.indeks].tr);
    if (!klikAmanPemicu(tombolEdit)) {
      return info("Tombol Edit pada baris RHK tersebut tidak ditemukan atau tidak aman diklik.", "galat");
    }

    const modal = await Dom.tunggu(
      () => cariModalDengan(['input[name="deskripsi"], textarea[name="deskripsi"]', 'input[name="target"], textarea[name="target"]']),
      { ms: 5000, interval: 100 },
    );
    if (!modal) {
      return info("Modal Rencana Aksi (deskripsi/target) tidak muncul dalam 5 detik. Tidak ada yang diisi.", "galat");
    }

    const elDesk = modal.querySelector('input[name="deskripsi"], textarea[name="deskripsi"]');
    const elTarget = modal.querySelector('input[name="target"], textarea[name="target"]');
    if (!elDesk || !elTarget) {
      return info("Struktur input modal Rencana Aksi tidak dikenali. Tidak ada yang diisi.", "galat");
    }

    Dom.isiInputVue(elDesk, item.deskripsi || "");
    Dom.isiInputVue(elTarget, item.target || "");
    info("Isi otomatis selesai. Periksa lalu klik OK sendiri di portal.", "peringatan");

    awasiTutupModal(modal, async () => {
      const ya = await uiPanel.konfirmasiSimpanPortal({
        judul: "Sudah tersimpan di portal?",
        pesan: "Tandai butir Rencana Aksi ini sudah masuk ke portal e-Kinerja BKN?",
        labelYa: "Ya",
        labelTidak: "Belum",
      });
      if (ya) {
        const r = await kirim({ aksi: "tandai", jenis: "rencana_aksi", id: item.id, sudah: true });
        if (!r?.ok) return info(r?.data?.galat || "Gagal menandai Rencana Aksi.", "galat");
        await muat(true);
        info("Rencana Aksi ditandai sudah tersimpan di portal.", "sukses");
      }
    });
  }

  async function jalankanAmbilDariPortalEviden() {
    if (keadaan.sedangProses) return;
    segarkanKonteksHalaman();
    if (!keadaan.barisEviden.length) {
      return info("Tabel eviden tidak terbaca di halaman ini.", "galat");
    }
    const periode = keadaan.periode || periodeSekarangBawaan();
    const tahun = keadaan.tahun;

    const itemRealisasi = [];
    const itemBukti = [];
    const dilewatiPanjang = [];

    for (const baris of keadaan.barisEviden) {
      const rhk = cariRhkJkDariJudul(baris.rhk);
      if (!rhk) continue;

      if (baris.realisasi || baris.sumberData || baris.feedback) {
        if (baris.realisasi && baris.realisasi.length > BATAS_REALISASI) {
          dilewatiPanjang.push(`${rhk.code} (${baris.realisasi.length} karakter)`);
        } else {
          const obj = { rhkId: rhk.id, indikatorKunci: "" };
          if (baris.realisasi) obj.teks = baris.realisasi;
          if (baris.sumberData) obj.sumberData = L.potongKe(baris.sumberData, BATAS_SUMBER_DATA);
          if (baris.feedback) obj.umpanBalikAtasan = baris.feedback;
          itemRealisasi.push(obj);
        }
      }

      for (const b of baris.buktiDukung || []) {
        const urlSah = Inti.tautanSah(b.url, { izinkanHttp: true, maksPanjang: 2000 });
        if (!urlSah) continue;
        itemBukti.push({
          rhkId: rhk.id,
          indikatorKunci: "",
          nama: L.potongKe(b.nama || urlSah, 255),
          url: urlSah,
        });
      }
    }

    if (!itemRealisasi.length && !itemBukti.length) {
      if (dilewatiPanjang.length) {
        return info(`Realisasi melebihi batas ${BATAS_REALISASI} karakter BKN: ${dilewatiPanjang.join(", ")}.`, "galat");
      }
      return info("Tidak ada data realisasi atau bukti dukung yang cocok dengan RHK Jejak Kinerja Anda.", "peringatan");
    }

    keadaan.sedangProses = true;
    gambar();
    const ringkas = [];
    const galatList = [];
    try {
      if (itemRealisasi.length) {
        const rReal = await kirim({ aksi: "imporRealisasi", tahun, periode, items: itemRealisasi });
        if (rReal?.ok) ringkas.push(`${rReal.data?.tersimpan ?? itemRealisasi.length} realisasi`);
        else galatList.push(rReal?.data?.galat || "Gagal mengimpor realisasi.");
      }
      if (itemBukti.length) {
        const rBukti = await kirim({ aksi: "imporBuktiDukung", tahun, periode, items: itemBukti });
        if (rBukti?.ok) ringkas.push(`${rBukti.data?.tersimpan ?? itemBukti.length} bukti dukung`);
        else galatList.push(rBukti?.data?.galat || "Gagal mengimpor bukti dukung.");
      }
      await muat(true);
      if (galatList.length) {
        info(`Sebagian gagal: ${galatList.join(" | ")}${ringkas.length ? ` (tersimpan: ${ringkas.join(", ")})` : ""}`, "galat");
      } else {
        const tambahan = dilewatiPanjang.length ? ` Dilewati (>45 karakter): ${dilewatiPanjang.join(", ")}.` : "";
        info(`Berhasil mengambil dari portal: ${ringkas.join(", ")}.${tambahan}`, dilewatiPanjang.length ? "peringatan" : "sukses");
      }
    } finally {
      keadaan.sedangProses = false;
      gambar();
    }
  }

  async function jalankanIsiRealisasiEviden(rhkId) {
    if (keadaan.sedangProses) return;
    const rhk = (keadaan.data?.rhk || []).find((r) => r.id === rhkId);
    const realJk = (keadaan.data?.realisasi || []).find((x) => x.rhkId === rhkId);
    if (!rhk || !realJk) return info("Data realisasi Jejak Kinerja untuk RHK ini belum tersedia.", "galat");

    const grupList = ambilBarisTabelEvidenDom();
    const cocok = L.cocokkanBarisBkn(
      grupList.map((g) => g.judul),
      rhk.title,
      0,
    );
    if (!cocok) {
      return info(`Baris RHK "${rhk.shortTitle || rhk.title}" tidak ditemukan di tabel eviden.`, "galat");
    }

    const tombol = cariTombolEditRealisasi(grupList[cocok.indeks]);
    if (!klikAmanPemicu(tombol)) {
      return info("Tombol edit realisasi tidak ditemukan atau tidak aman diklik.", "galat");
    }

    const modal = await Dom.tunggu(
      () => cariModalDengan(['input[name="realisasi"], textarea[name="realisasi"]', 'input[name="sumber_data"], textarea[name="sumber_data"]']),
      { ms: 5000, interval: 100 },
    );
    if (!modal) {
      return info("Modal realisasi (realisasi/sumber_data) tidak muncul dalam 5 detik. Tidak ada yang diisi.", "galat");
    }

    const elReal = modal.querySelector('input[name="realisasi"], textarea[name="realisasi"]');
    const elSumber = modal.querySelector('input[name="sumber_data"], textarea[name="sumber_data"]');
    if (!elReal || !elSumber) {
      return info("Struktur input modal realisasi tidak dikenali. Tidak ada yang diisi.", "galat");
    }

    const teksAsli = String(realJk.teks || "").trim();
    const sumberAsli = String(realJk.sumberData || "").trim();
    const peringatan = [];

    let teksIsi = teksAsli;
    if (teksAsli.length > BATAS_REALISASI) {
      teksIsi = L.potongKe(teksAsli, BATAS_REALISASI);
      peringatan.push(`Realisasi dipendekkan dari ${teksAsli.length} menjadi ${teksIsi.length} karakter (batas BKN ${BATAS_REALISASI}).`);
    }
    let sumberIsi = sumberAsli;
    if (sumberAsli.length > BATAS_SUMBER_DATA) {
      sumberIsi = L.potongKe(sumberAsli, BATAS_SUMBER_DATA);
      peringatan.push(`Sumber data dipendekkan dari ${sumberAsli.length} menjadi ${sumberIsi.length} karakter (batas BKN ${BATAS_SUMBER_DATA}).`);
    }

    Dom.isiInputVue(elReal, teksIsi);
    Dom.isiInputVue(elSumber, sumberIsi);
    info(
      peringatan.length
        ? `${peringatan.join(" ")} Periksa lalu klik Simpan sendiri di portal.`
        : "Isi otomatis realisasi selesai. Periksa lalu klik Simpan sendiri di portal.",
      "peringatan",
    );

    awasiTutupModal(modal, async () => {
      if (!realJk.id) return;
      const ya = await uiPanel.konfirmasiSimpanPortal({
        judul: "Sudah tersimpan di portal?",
        pesan: "Tandai realisasi ini sudah masuk ke portal e-Kinerja BKN?",
        labelYa: "Ya",
        labelTidak: "Belum",
      });
      if (ya) {
        const r = await kirim({ aksi: "tandai", jenis: "realisasi", id: realJk.id, sudah: true });
        if (!r?.ok) return info(r?.data?.galat || "Gagal menandai realisasi.", "galat");
        await muat(true);
        info("Realisasi ditandai sudah tersimpan di portal.", "sukses");
      }
    });
  }

  async function jalankanIsiBuktiDukungEviden(rhkId) {
    if (keadaan.sedangProses) return;
    const rhk = (keadaan.data?.rhk || []).find((r) => r.id === rhkId);
    const semuaBukti = (keadaan.data?.buktiDukung || []).filter((b) => b.rhkId === rhkId);
    if (!rhk || !semuaBukti.length) {
      return info("Belum ada bukti dukung Jejak Kinerja untuk RHK ini.", "galat");
    }
    const belumDitandai = semuaBukti.filter((b) => !b.diinputPortalAt);
    const targetBukti = belumDitandai.length ? belumDitandai : semuaBukti;

    const grupList = ambilBarisTabelEvidenDom();
    const cocok = L.cocokkanBarisBkn(
      grupList.map((g) => g.judul),
      rhk.title,
      0,
    );
    if (!cocok) {
      return info(`Baris RHK "${rhk.shortTitle || rhk.title}" tidak ditemukan di tabel eviden.`, "galat");
    }

    const tombol = cariTombolEditBuktiDukung(grupList[cocok.indeks]);
    if (!klikAmanPemicu(tombol)) {
      return info("Tombol edit bukti dukung tidak ditemukan atau tidak aman diklik.", "galat");
    }

    const modal = await Dom.tunggu(
      () => cariModalDengan(['input[name="eviden"]', 'input[name="bukti_eviden"]']),
      { ms: 5000, interval: 100 },
    );
    if (!modal) {
      return info("Modal bukti dukung (eviden/bukti_eviden) tidak muncul dalam 5 detik. Tidak ada yang diisi.", "galat");
    }

    const inputNamaList = Array.from(modal.querySelectorAll('input[name="eviden"]'));
    const inputUrlList = Array.from(modal.querySelectorAll('input[name="bukti_eviden"]'));
    const jumlahBaris = Math.min(inputNamaList.length, inputUrlList.length);
    if (!jumlahBaris) {
      return info("Pasangan input bukti dukung tidak ditemukan di modal. Tidak ada yang diisi.", "galat");
    }

    const terisi = [];
    const batas = Math.min(jumlahBaris, targetBukti.length);
    for (let i = 0; i < batas; i++) {
      Dom.isiInputVue(inputNamaList[i], targetBukti[i].nama || "");
      Dom.isiInputVue(inputUrlList[i], targetBukti[i].url || "");
      terisi.push(targetBukti[i]);
    }
    const sisa = targetBukti.length - terisi.length;
    info(
      sisa > 0
        ? `${terisi.length} bukti dukung terisi (${sisa} butir lainnya belum ada barisnya di modal). Periksa lalu klik Simpan sendiri di portal.`
        : `${terisi.length} bukti dukung terisi. Periksa lalu klik Simpan sendiri di portal.`,
      "peringatan",
    );

    awasiTutupModal(modal, async () => {
      const ya = await uiPanel.konfirmasiSimpanPortal({
        judul: "Sudah tersimpan di portal?",
        pesan: `Tandai ${terisi.length} bukti dukung ini sudah masuk ke portal e-Kinerja BKN?`,
        labelYa: "Ya",
        labelTidak: "Belum",
      });
      if (ya) {
        let gagal = 0;
        for (const b of terisi) {
          const r = await kirim({ aksi: "tandai", jenis: "bukti_dukung", id: b.id, sudah: true });
          if (!r?.ok) gagal += 1;
        }
        await muat(true);
        if (gagal) info(`Sebagian tanda bukti dukung gagal disimpan (${gagal} gagal).`, "galat");
        else info(`${terisi.length} bukti dukung ditandai sudah tersimpan di portal.`, "sukses");
      }
    });
  }

  // ---------- Progress Harian (/kinerja_harian/{skp_id}/{periode}/0) ----------
  function cariFieldForm(root, polaLabelList, polaAttrList) {
    const kontrol = Array.from(root.querySelectorAll("input, textarea, select")).filter(
      (el) => !host.contains(el) && el.type !== "hidden",
    );
    for (const el of kontrol) {
      const id = el.getAttribute("id") || "";
      const teksLabelBagian = [];
      if (id) {
        const lblFor = root.querySelector(`label[for="${CSS.escape ? CSS.escape(id) : id}"]`);
        if (lblFor) teksLabelBagian.push(teksBersih(lblFor));
      }
      const lblWrap = el.closest("label");
      if (lblWrap) teksLabelBagian.push(teksBersih(lblWrap));
      const aria = el.getAttribute("aria-label") || "";
      const ph = el.getAttribute("placeholder") || "";
      if (aria) teksLabelBagian.push(aria);
      if (ph) teksLabelBagian.push(ph);
      const gabunganLabel = teksLabelBagian.join(" ");
      if (gabunganLabel && polaLabelList.some((p) => p.test(gabunganLabel))) {
        return el;
      }
    }
    for (const el of kontrol) {
      const meta = `${el.getAttribute("name") || ""} ${el.getAttribute("id") || ""}`;
      if (meta.trim() && polaAttrList.some((p) => p.test(meta))) {
        return el;
      }
    }
    return null;
  }

  function cariFormKinerjaHarian() {
    const forms = Array.from(document.querySelectorAll("form, .modal.show, [role='dialog']")).filter(
      (el) => !host.contains(el) && terlihat(el),
    );
    for (const f of forms) {
      if (
        f.querySelector(
          '[name*="kegiatan"], [id*="kegiatan"], [name*="realisasi"], [id*="realisasi"], [name*="tanggal"], [id*="tanggal"]',
        )
      ) {
        return f;
      }
    }
    if (
      document.querySelector(
        '[name*="kegiatan"], [id*="kegiatan"], [name*="realisasi"], [id*="realisasi"]',
      )
    ) {
      return document.body;
    }
    return null;
  }

  async function jalankanIsiKinerjaHarian(logId) {
    if (keadaan.sedangProses) return;
    const log = (keadaan.data?.logs || []).find((l) => l.id === logId);
    if (!log) return info("Catatan log tidak ditemukan.", "galat");

    const realisasiVal = L.realisasiBulatPositif(log.kuantitas);
    if (!realisasiVal) {
      return info(
        "Realisasi Progress Harian harus bilangan bulat positif (kuantitas log saat ini belum memenuhi).",
        "galat",
      );
    }

    let form = cariFormKinerjaHarian();
    if (!form) {
      const pemicuTambah = Array.from(document.querySelectorAll("button, a.btn, [role='button']"))
        .filter((el) => !host.contains(el))
        .find((el) => {
          const lbl = labelTombol(el);
          return (
            /tambah|tambah\s+kegiatan|kegiatan\s+harian|tambah\s+progress/i.test(lbl) &&
            !POLA_TOMBOL_TERLARANG.test(lbl)
          );
        });
      if (pemicuTambah) {
        klikAmanPemicu(pemicuTambah);
        form = await Dom.tunggu(() => cariFormKinerjaHarian(), { ms: 5000, interval: 100 });
      }
    }
    if (!form) {
      return info("Formulir Progress Harian tidak ditemukan di halaman portal. Buka formulir lalu coba lagi.", "galat");
    }

    const terisi = [];
    const tidakKetemu = [];
    const peringatan = [];

    const elKegiatan = cariFieldForm(form, [/kegiatan\s+harian/i], [/kegiatan/i]);
    if (elKegiatan) {
      Dom.isiInputVue(elKegiatan, L.teksKegiatanHarian(log));
      terisi.push("Kegiatan Harian");
    } else {
      tidakKetemu.push("Kegiatan Harian");
    }

    const elRencanaAksi = cariFieldForm(form, [/rencana\s+aksi/i], [/rencana_aksi|rencanaaksi/i]);
    const raCocok = L.cocokkanRencanaAksiUntukLog(
      keadaan.data?.rencanaAksi || [],
      log,
      keadaan.periode,
    );
    if (elRencanaAksi && elRencanaAksi.tagName === "SELECT") {
      if (raCocok) {
        const opsi = Array.from(elRencanaAksi.options);
        const cocokOpsi = L.cocokkanBarisBkn(
          opsi.map((o) => o.textContent || ""),
          raCocok.deskripsi,
          0,
        );
        if (cocokOpsi) {
          Dom.isiInputVue(elRencanaAksi, opsi[cocokOpsi.indeks].value);
          terisi.push("Rencana Aksi");
        } else {
          peringatan.push("Opsi Rencana Aksi yang cocok tidak ditemukan di dropdown.");
        }
      } else {
        peringatan.push("Belum ada butir Rencana Aksi JK untuk RHK ini pada periode ini.");
      }
    } else {
      tidakKetemu.push("Rencana Aksi");
    }

    const elTanggal = cariFieldForm(form, [/tanggal\s+kegiatan|tanggal/i], [/tanggal|tgl/i]);
    if (elTanggal) {
      Dom.isiInputVue(elTanggal, log.tanggal || "");
      terisi.push("Tanggal Kegiatan");
    } else {
      tidakKetemu.push("Tanggal Kegiatan");
    }

    const elJamMulai = cariFieldForm(form, [/jam\s+mulai/i], [/jam_mulai|jammulai|mulai/i]);
    if (elJamMulai) {
      Dom.isiInputVue(elJamMulai, keadaan.jamMulai || "08:00");
      terisi.push("Jam Mulai Kegiatan");
    } else {
      tidakKetemu.push("Jam Mulai Kegiatan");
    }

    const elJamSelesai = cariFieldForm(form, [/jam\s+selesai/i], [/jam_selesai|jamselesai|selesai/i]);
    if (elJamSelesai && elJamSelesai.type !== "checkbox") {
      Dom.isiInputVue(elJamSelesai, keadaan.jamSelesai || "16:00");
      terisi.push("Jam Selesai Kegiatan");
    } else {
      tidakKetemu.push("Jam Selesai Kegiatan");
    }

    const buktiRhkPertama = (keadaan.data?.buktiDukung || []).find((b) => b.rhkId === log.rhkId && b.url);
    const tautanBukti = log.tautanBukti || buktiRhkPertama?.url || "";

    const elSumber = cariFieldForm(form, [/sumber\s+data/i], [/sumber_data|sumberdata/i]);
    if (elSumber) {
      if (tautanBukti) {
        Dom.isiInputVue(elSumber, L.potongKe(tautanBukti, BATAS_SUMBER_DATA));
        terisi.push("Sumber Data");
      } else {
        Dom.isiInputVue(elSumber, "");
        peringatan.push("Sumber Data kosong karena belum ada tautan bukti pada log/RHK.");
      }
    } else {
      tidakKetemu.push("Sumber Data");
    }

    const elRealisasi = cariFieldForm(form, [/\brealisasi\b/i], [/realisasi/i]);
    if (elRealisasi) {
      Dom.isiInputVue(elRealisasi, realisasiVal);
      terisi.push("Realisasi");
    } else {
      tidakKetemu.push("Realisasi");
    }

    const elBukti = cariFieldForm(form, [/bukti\s+dukung/i], [/bukti_dukung|buktidukung|eviden/i]);
    if (elBukti) {
      if (elBukti.type === "file") {
        peringatan.push("Unggah berkas bukti dukung secara manual.");
      } else if (tautanBukti) {
        Dom.isiInputVue(elBukti, tautanBukti);
        terisi.push("Bukti Dukung");
      }
    } else {
      tidakKetemu.push("Bukti Dukung");
    }

    const elSelesai =
      form.querySelector("#is_selesai") ||
      document.querySelector("#is_selesai") ||
      cariFieldForm(form, [/selesai\s+rencana\s+aksi/i], [/is_selesai/i]);
    if (elSelesai && elSelesai.type === "checkbox") {
      if (keadaan.isSelesai === true) {
        Dom.isiCheckbox(elSelesai, true);
        terisi.push("#is_selesai");
      } else {
        Dom.isiCheckbox(elSelesai, false);
      }
    }

    keadaan.logBaruDiisiId = log.id;
    const bagian = [];
    if (terisi.length) bagian.push(`Terisi: ${terisi.join(", ")}.`);
    if (tidakKetemu.length) bagian.push(`Tidak ditemukan: ${tidakKetemu.join(", ")}.`);
    if (peringatan.length) bagian.push(peringatan.join(" "));
    bagian.push("Periksa lalu tekan Simpan sendiri di portal.");
    info(bagian.join(" "), peringatan.length || tidakKetemu.length ? "peringatan" : "sukses");
  }

  async function jalankanTandaiLogHarian(logId) {
    if (!logId || keadaan.sedangProses) return;
    keadaan.sedangProses = true;
    gambar();
    try {
      const r = await kirim({ aksi: "tandai", jenis: "log", id: logId, sudah: true });
      if (!r?.ok) return info(r?.data?.galat || "Gagal menandai log.", "galat");
      if (keadaan.logBaruDiisiId === logId) keadaan.logBaruDiisiId = null;
      await muat(true);
      info("Log ditandai sudah tersimpan di portal.", "sukses");
    } finally {
      keadaan.sedangProses = false;
      gambar();
    }
  }

  // ---------- Render Panel ----------
  function htmlPilihPeriode() {
    const opsi = LABEL_BULAN.map(
      ([val, label]) =>
        `<option value="${esc(val)}"${keadaan.periode === val ? " selected" : ""}>${esc(label)}</option>`,
    ).join("");
    return `<label style="display:flex;align-items:center;gap:8px;font-size:12px;margin-bottom:10px;">
      <span style="color:var(--jk-text-muted);flex-shrink:0;">Periode:</span>
      <select data-aksi="pilih-periode" style="flex:1;padding:5px 8px;border:1px solid var(--jk-border-strong);border-radius:6px;background:var(--jk-bg);color:var(--jk-text);font-size:12px;">${opsi}</select>
    </label>`;
  }

  function htmlBannerInfo() {
    if (!keadaan.info) return "";
    const warnaLatar =
      keadaan.infoJenis === "galat"
        ? "rgba(220,38,38,.12)"
        : keadaan.infoJenis === "peringatan"
          ? "rgba(217,119,6,.14)"
          : keadaan.infoJenis === "sukses"
            ? "rgba(22,163,74,.12)"
            : "rgba(37,99,235,.10)";
    const warnaBatas =
      keadaan.infoJenis === "galat"
        ? "rgba(220,38,38,.45)"
        : keadaan.infoJenis === "peringatan"
          ? "rgba(217,119,6,.45)"
          : keadaan.infoJenis === "sukses"
            ? "rgba(22,163,74,.45)"
            : "rgba(37,99,235,.35)";
    return `<div role="status" style="margin:0 0 10px;padding:8px 10px;border-radius:8px;background:${warnaLatar};border:1px solid ${warnaBatas};font-size:12px;line-height:1.4;">${esc(keadaan.info)}</div>`;
  }

  function htmlBadanSkp() {
    const rencanaBkn = cariRencanaBkn();
    const jumlahRhkDb = keadaan.data?.rhk?.length || 0;
    const statusRencana = rencanaBkn
      ? `Rencana e-Kinerja BKN aktif ditemukan (${jumlahRhkDb} RHK, tahun ${rencanaBkn.tahun}).`
      : "Belum ada Rencana SKP e-Kinerja BKN aktif di Jejak Kinerja. Sinkron akan membuatnya otomatis.";
    return `
      <div style="font-size:12px;color:var(--jk-text-muted);margin-bottom:10px;">
        Halaman SKP ${keadaan.rute.skpId ? `<strong>#${esc(keadaan.rute.skpId)}</strong>` : "BKN"}.<br/>
        ${esc(statusRencana)}
      </div>
      <button type="button" data-aksi="sinkron-skp" ${keadaan.sedangProses ? "disabled" : ""}
        style="width:100%;padding:8px 12px;border-radius:8px;border:1px solid var(--jk-blue-solid,#2563eb);background:var(--jk-blue-solid,#2563eb);color:#fff;font-weight:600;font-size:12.5px;cursor:pointer;">
        ${keadaan.sedangProses ? "Memproses..." : "Sinkronkan SKP BKN"}
      </button>
      <p style="font-size:11.5px;color:var(--jk-text-muted);margin:10px 0 0;">
        Membaca data SKP dari tampilan halaman (baca-saja) lalu menyimpannya ke akun Jejak Kinerja Anda. Tidak ada data yang diubah di portal.
      </p>`;
  }

  function htmlBadanRencanaAksi() {
    const daftarRhk = keadaan.data?.rhk || [];
    const semuaAksi = keadaan.data?.rencanaAksi || [];
    if (!daftarRhk.length) {
      return `${htmlPilihPeriode()}
        <p style="font-size:12px;color:var(--jk-text-muted);margin:0;">
          Belum ada RHK e-Kinerja BKN di Jejak Kinerja. Buka halaman <code>/skp/{id}</code> lalu klik <strong>Sinkronkan SKP BKN</strong> terlebih dahulu.
        </p>`;
    }

    const blok = daftarRhk
      .map((rhk) => {
        const items = semuaAksi.filter((a) => a.rhkId === rhk.id);
        const isiItem = items.length
          ? items
              .map(
                (a) => `<div style="padding:7px 8px;margin-top:6px;border-radius:6px;border:1px solid var(--jk-border-cell,#e2e8f0);background:var(--jk-bg-subtle,rgba(148,163,184,.08));">
                  <div style="font-size:12px;font-weight:500;">${esc(a.deskripsi)}</div>
                  ${a.target ? `<div style="font-size:11px;color:var(--jk-text-muted);margin-top:2px;">Target: ${esc(a.target)}</div>` : ""}
                  <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:6px;">
                    <span style="font-size:11px;color:${a.diinputPortalAt ? "#16a34a" : "var(--jk-text-muted)"};">${a.diinputPortalAt ? "Sudah di portal" : "Belum di portal"}</span>
                    <button type="button" data-aksi="isi-rencana-aksi" data-id="${esc(a.id)}"
                      style="padding:4px 8px;border-radius:6px;border:1px solid var(--jk-border-strong,#cbd5e1);background:var(--jk-bg,#fff);color:var(--jk-text,#0f172a);font-size:11.5px;font-weight:600;cursor:pointer;">
                      Isi ke portal
                    </button>
                  </div>
                </div>`,
              )
              .join("")
          : `<div style="font-size:11.5px;color:var(--jk-text-muted);margin-top:4px;">Belum ada butir rencana aksi untuk periode ${esc(keadaan.periode)}.</div>`;
        return `<div style="padding:8px;border:1px solid var(--jk-border-cell,#e2e8f0);border-radius:8px;margin-bottom:8px;">
          <div style="font-size:12px;font-weight:700;">${esc(rhk.code)} · ${esc(rhk.shortTitle || rhk.title)}</div>
          ${isiItem}
        </div>`;
      })
      .join("");

    return `${htmlPilihPeriode()}
      <p style="font-size:11.5px;color:var(--jk-text-muted);margin:0 0 8px;">
        Isi ke portal hanya membuka modal Edit dan mengisi kolom. Anda sendiri yang menekan <strong>OK</strong> di e-Kinerja BKN.
      </p>
      ${blok}`;
  }

  function htmlBadanEviden() {
    const hariIni = hariIniJakarta();
    const tenggatHtml = keadaan.tenggat
      ? (() => {
          const lewat = keadaan.tenggat.tanggal < hariIni;
          return `<div style="margin:0 0 10px;padding:7px 9px;border-radius:8px;font-size:12px;border:1px solid ${lewat ? "rgba(220,38,38,.45)" : "rgba(217,119,6,.4)"};background:${lewat ? "rgba(220,38,38,.1)" : "rgba(217,119,6,.1)"};">
            <strong>Tenggat pengisian: ${esc(keadaan.tenggat.tanggal)}</strong>${lewat ? " (sudah lewat)" : ""}
          </div>`;
        })()
      : "";

    const daftarRhk = keadaan.data?.rhk || [];
    const realisasiJk = keadaan.data?.realisasi || [];
    const buktiJk = keadaan.data?.buktiDukung || [];

    const blokBaris = keadaan.barisEviden.length
      ? keadaan.barisEviden
          .map((b) => {
            const rhk = cariRhkJkDariJudul(b.rhk);
            const rJk = rhk ? realisasiJk.find((x) => x.rhkId === rhk.id) : null;
            const bJk = rhk ? buktiJk.filter((x) => x.rhkId === rhk.id) : [];
            const buktiPortalHtml = b.buktiDukung?.length
              ? b.buktiDukung.map((x) => `<div style="font-size:11px;word-break:break-all;">• ${esc(x.nama)}</div>`).join("")
              : `<div style="font-size:11px;color:var(--jk-text-muted);">Kosong</div>`;
            return `<div style="padding:8px;border:1px solid var(--jk-border-cell,#e2e8f0);border-radius:8px;margin-bottom:8px;font-size:12px;">
              <div style="font-weight:700;margin-bottom:4px;">${rhk ? `${esc(rhk.code)} · ` : ""}${esc(b.rhk)}</div>
              <div style="font-size:11px;margin-bottom:3px;"><strong>REALISASI portal:</strong> ${esc(b.realisasi || "-")}${b.sumberData ? ` (${esc(b.sumberData)})` : ""}</div>
              <div style="font-size:11px;margin-bottom:3px;"><strong>BUKTI DUKUNG portal:</strong>${buktiPortalHtml}</div>
              <div style="font-size:11px;margin-bottom:6px;"><strong>FEEDBACK portal:</strong> ${esc(b.feedback || "-")}</div>
              ${
                rhk
                  ? `<div style="padding:6px 8px;border-radius:6px;background:var(--jk-bg-subtle,rgba(148,163,184,.08));font-size:11px;">
                      <div><strong>Jejak Kinerja Realisasi:</strong> ${esc(rJk?.teks || "-")}${rJk?.diinputPortalAt ? ' <span style="color:#16a34a;">(sudah di portal)</span>' : ""}</div>
                      ${rJk?.sumberData ? `<div><strong>Sumber data:</strong> ${esc(rJk.sumberData)}</div>` : ""}
                      <div><strong>Jejak Kinerja Bukti:</strong> ${bJk.length} tautan (${bJk.filter((x) => x.diinputPortalAt).length} sudah di portal)</div>
                      <div style="display:flex;gap:6px;margin-top:6px;">
                        <button type="button" data-aksi="isi-realisasi-bkn" data-rhk-id="${esc(rhk.id)}" ${!rJk ? "disabled" : ""}
                          style="flex:1;padding:4px 6px;border-radius:6px;border:1px solid var(--jk-border-strong,#cbd5e1);background:var(--jk-bg,#fff);color:var(--jk-text,#0f172a);font-size:11px;font-weight:600;cursor:pointer;">
                          Isi realisasi
                        </button>
                        <button type="button" data-aksi="isi-bukti-bkn" data-rhk-id="${esc(rhk.id)}" ${!bJk.length ? "disabled" : ""}
                          style="flex:1;padding:4px 6px;border-radius:6px;border:1px solid var(--jk-border-strong,#cbd5e1);background:var(--jk-bg,#fff);color:var(--jk-text,#0f172a);font-size:11px;font-weight:600;cursor:pointer;">
                          Isi bukti dukung
                        </button>
                      </div>
                    </div>`
                  : `<div style="font-size:11px;color:#b45309;">Belum cocok dengan RHK Jejak Kinerja.</div>`
              }
            </div>`;
          })
          .join("")
      : `<p style="font-size:12px;color:var(--jk-text-muted);margin:0;">Tabel eviden belum terbaca di halaman ini.</p>`;

    return `${tenggatHtml}${htmlPilihPeriode()}
      <button type="button" data-aksi="ambil-eviden-portal" ${keadaan.sedangProses || !keadaan.barisEviden.length ? "disabled" : ""}
        style="width:100%;margin-bottom:10px;padding:7px 10px;border-radius:8px;border:1px solid var(--jk-blue-solid,#2563eb);background:var(--jk-blue-solid,#2563eb);color:#fff;font-weight:600;font-size:12px;cursor:pointer;">
        Ambil dari portal
      </button>
      <p style="font-size:11.5px;color:var(--jk-text-muted);margin:0 0 8px;">
        Ekstensi tidak pernah menekan <strong>Simpan</strong> di e-Kinerja BKN. Realisasi dibatasi 45 karakter dan sumber data 255 karakter.
      </p>
      ${blokBaris}
      ${!daftarRhk.length ? `<p style="font-size:11.5px;color:#b45309;margin:6px 0 0;">Sinkronkan SKP BKN dulu di halaman <code>/skp/{id}</code> agar pencocokan berjalan.</p>` : ""}`;
  }

  function htmlBadanKinerjaHarian() {
    const daftarRhk = keadaan.data?.rhk || [];
    const logs = (keadaan.data?.logs || []).filter((l) => !l.isHoliday);
    if (!daftarRhk.length) {
      return `${htmlPilihPeriode()}
        <p style="font-size:12px;color:var(--jk-text-muted);margin:0;">
          Belum ada RHK e-Kinerja BKN di Jejak Kinerja. Buka halaman <code>/skp/{id}</code> lalu klik <strong>Sinkronkan SKP BKN</strong> terlebih dahulu.
        </p>`;
    }

    const pengaturanHtml = `<div style="padding:8px;border:1px solid var(--jk-border-cell,#e2e8f0);border-radius:8px;margin-bottom:10px;background:var(--jk-bg-subtle,rgba(148,163,184,.06));font-size:11.5px;">
      <div style="display:flex;gap:8px;margin-bottom:8px;">
        <label style="flex:1;display:flex;flex-direction:column;gap:3px;">
          <span>Jam Mulai Kegiatan</span>
          <input type="time" data-aksi="jam-mulai" value="${esc(keadaan.jamMulai || "08:00")}" style="padding:4px 6px;border:1px solid var(--jk-border-strong,#cbd5e1);border-radius:6px;background:var(--jk-bg,#fff);color:var(--jk-text,#0f172a);font-size:12px;" />
        </label>
        <label style="flex:1;display:flex;flex-direction:column;gap:3px;">
          <span>Jam Selesai Kegiatan</span>
          <input type="time" data-aksi="jam-selesai" value="${esc(keadaan.jamSelesai || "16:00")}" style="padding:4px 6px;border:1px solid var(--jk-border-strong,#cbd5e1);border-radius:6px;background:var(--jk-bg,#fff);color:var(--jk-text,#0f172a);font-size:12px;" />
        </label>
      </div>
      <label style="display:flex;align-items:center;gap:6px;cursor:pointer;">
        <input type="checkbox" data-aksi="is-selesai" ${keadaan.isSelesai ? "checked" : ""} />
        <span>SELESAI RENCANA AKSI PERIODE INI (#is_selesai)</span>
      </label>
    </div>`;

    let daftarHtml = "";
    if (!logs.length) {
      daftarHtml = `<p style="font-size:12px;color:var(--jk-text-muted);margin:0;">Belum ada log Jejak Kinerja untuk periode ini.</p>`;
    } else {
      daftarHtml = daftarRhk
        .map((rhk) => {
          const logRhk = logs.filter((l) => l.rhkId === rhk.id);
          if (!logRhk.length) return "";
          const baris = logRhk
            .map((l) => {
              const sudah = Boolean(l.diinputPortalAt);
              const baruDiisi = keadaan.logBaruDiisiId === l.id && !sudah;
              return `<div style="padding:7px 8px;margin-top:6px;border-radius:6px;border:1px solid var(--jk-border-cell,#e2e8f0);background:var(--jk-bg-subtle,rgba(148,163,184,.08));">
                <div style="font-size:11px;color:var(--jk-text-muted);">${esc(l.tanggal)} · ${esc(l.kuantitas ?? "-")} ${esc(l.satuan || "")}</div>
                <div style="font-size:12px;font-weight:500;margin-top:2px;">${esc(l.namaAktivitas)}</div>
                <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:6px;margin-top:6px;">
                  <span style="font-size:11px;color:${sudah ? "#16a34a" : "var(--jk-text-muted)"};">${sudah ? "Sudah di portal" : "Belum di portal"}</span>
                  <div style="display:flex;gap:6px;">
                    ${baruDiisi ? `<button type="button" data-aksi="tandai-log-harian" data-id="${esc(l.id)}" style="padding:4px 8px;border-radius:6px;border:1px solid #16a34a;background:rgba(22,163,74,.12);color:#166534;font-size:11px;font-weight:600;cursor:pointer;">Tandai sudah di portal</button>` : ""}
                    <button type="button" data-aksi="isi-kinerja-harian" data-id="${esc(l.id)}" style="padding:4px 8px;border-radius:6px;border:1px solid var(--jk-border-strong,#cbd5e1);background:var(--jk-bg,#fff);color:var(--jk-text,#0f172a);font-size:11.5px;font-weight:600;cursor:pointer;">Isi ke portal</button>
                  </div>
                </div>
              </div>`;
            })
            .join("");
          return `<div style="padding:8px;border:1px solid var(--jk-border-cell,#e2e8f0);border-radius:8px;margin-bottom:8px;">
            <div style="font-size:12px;font-weight:700;">${esc(rhk.code)} · ${esc(rhk.shortTitle || rhk.title)}</div>
            ${baris}
          </div>`;
        })
        .filter(Boolean)
        .join("");

      if (!daftarHtml) {
        daftarHtml = `<p style="font-size:12px;color:var(--jk-text-muted);margin:0;">Belum ada log yang terpetakan ke RHK pada periode ini.</p>`;
      }
    }

    return `${htmlPilihPeriode()}${pengaturanHtml}
      <p style="font-size:11.5px;color:var(--jk-text-muted);margin:0 0 8px;">
        Ekstensi hanya mengisi formulir Progress Harian. Anda sendiri yang menekan <strong>Simpan</strong> di e-Kinerja BKN.
      </p>
      ${daftarHtml}`;
  }

  function gambar() {
    let isi = "";
    if (keadaan.status === "memuat") {
      isi = `<p style="font-size:12.5px;color:var(--jk-text-muted);margin:8px 0;">Memuat data Jejak Kinerja...</p>`;
    } else if (keadaan.status === "masuk") {
      isi = `<p style="font-size:12.5px;margin:0 0 8px;">Silakan masuk dulu lewat ikon ekstensi Jejak Kinerja di toolbar browser.</p>`;
    } else if (keadaan.status === "langganan") {
      isi = `<p style="font-size:12.5px;margin:0 0 10px;">Ekstensi untuk akun yang sudah membeli paket kredit.</p>
        <button type="button" data-aksi="buka-langganan" style="padding:7px 12px;border-radius:8px;border:none;background:var(--jk-blue-solid,#2563eb);color:#fff;font-weight:600;font-size:12px;cursor:pointer;">Beli paket kredit</button>`;
    } else if (keadaan.status === "galat") {
      isi = `<p style="font-size:12.5px;color:#dc2626;margin:0 0 10px;">${esc(keadaan.galat)}</p>
        <button type="button" data-aksi="muat-ulang" style="padding:6px 10px;border-radius:6px;border:1px solid var(--jk-border-strong,#cbd5e1);background:var(--jk-bg,#fff);font-size:12px;cursor:pointer;">Muat ulang</button>`;
    } else if (keadaan.rute.halaman === "skp") {
      isi = htmlBadanSkp();
    } else if (keadaan.rute.halaman === "rencana_aksi") {
      isi = htmlBadanRencanaAksi();
    } else if (keadaan.rute.halaman === "eviden") {
      isi = htmlBadanEviden();
    } else if (keadaan.rute.halaman === "kinerja_harian") {
      isi = htmlBadanKinerjaHarian();
    } else {
      isi = `<p style="font-size:12.5px;color:var(--jk-text-muted);margin:0;">Buka halaman SKP, Rencana Aksi, Eviden, atau Progress Harian di e-Kinerja BKN.</p>`;
    }

    panel.innerHTML = `
      <header class="kepala-panel">
        <div class="kepala-judul">
          ${Inti.IKON.LOGO}
          <strong>Jejak Kinerja</strong>
          <span style="font-size:10px;padding:1px 6px;border-radius:999px;border:1px solid var(--jk-border-strong,#cbd5e1);color:var(--jk-text-muted);">Tidak resmi</span>
        </div>
        <div style="display:flex;align-items:center;gap:4px;">
          <button type="button" class="ikon-tombol" data-aksi="muat-ulang" aria-label="Muat ulang" ${uiPanel.tipAttr("Muat ulang data")}>${Inti.IKON.SINKRON}</button>
          <button type="button" class="ikon-tombol" data-aksi="tutup" aria-label="Tutup panel">${Inti.IKON.TUTUP}</button>
        </div>
      </header>
      <div class="badan-panel" style="padding:12px;overflow-y:auto;flex:1;">
        ${htmlBannerInfo()}
        ${isi}
      </div>`;
  }

  // ---------- Listener panel (wajib e.isTrusted) ----------
  panel.addEventListener("click", (e) => {
    if (!e.isTrusted) return;
    const el = e.target.closest("[data-aksi]");
    if (!el) return;
    const aksi = el.dataset.aksi;
    if (aksi === "tutup") setPanel(false);
    else if (aksi === "muat-ulang") muat(true);
    else if (aksi === "buka-langganan") kirim({ aksi: "bukaApp", jalur: "/langganan" });
    else if (aksi === "sinkron-skp") jalankanSinkronSkp();
    else if (aksi === "isi-rencana-aksi") jalankanIsiRencanaAksi(el.dataset.id);
    else if (aksi === "ambil-eviden-portal") jalankanAmbilDariPortalEviden();
    else if (aksi === "isi-realisasi-bkn") jalankanIsiRealisasiEviden(el.dataset.rhkId);
    else if (aksi === "isi-bukti-bkn") jalankanIsiBuktiDukungEviden(el.dataset.rhkId);
    else if (aksi === "isi-kinerja-harian") jalankanIsiKinerjaHarian(el.dataset.id);
    else if (aksi === "tandai-log-harian") jalankanTandaiLogHarian(el.dataset.id);
  });

  panel.addEventListener("change", (e) => {
    if (!e.isTrusted) return;
    const el = e.target;
    if (el.dataset.aksi === "pilih-periode") {
      keadaan.periodeManual = true;
      keadaan.periode = el.value;
      muat(false);
    } else if (el.dataset.aksi === "jam-mulai") {
      keadaan.jamMulai = el.value || "08:00";
    } else if (el.dataset.aksi === "jam-selesai") {
      keadaan.jamSelesai = el.value || "16:00";
    } else if (el.dataset.aksi === "is-selesai") {
      keadaan.isSelesai = Boolean(el.checked);
    }
  });

  // Pantau navigasi SPA (pushState/replaceState/popstate/MutationObserver)
  Inti.pantauRute(() => {
    const ruteBaru = deteksiRuteBkn(location.pathname);
    const berubah =
      ruteBaru.halaman !== keadaan.rute.halaman ||
      ruteBaru.skpId !== keadaan.rute.skpId ||
      ruteBaru.periodeId !== keadaan.rute.periodeId;
    if (!berubah) return;
    keadaan.rute = ruteBaru;
    keadaan.periodeManual = false;
    keadaan.info = "";
    // Tunggu sebentar agar SPA selesai merender DOM rute baru sebelum membaca tabel/banner.
    setTimeout(() => {
      segarkanKonteksHalaman();
      if (keadaan.status === "siap" || keadaan.status === "memuat") muat(false);
      else gambar();
    }, 150);
  });

  Inti.dengarSesiBerubah(() => muat(false));

  chrome.storage.local.get(["panelBukaBkn", "tema"]).then((s) => {
    host.dataset.tema = s.tema || "sistem";
    if (s.panelBukaBkn) setPanel(true);
    muat(false);
  });
})();
