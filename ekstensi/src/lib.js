// Logika murni ekstensi Jejak Kinerja (tanpa DOM, tanpa chrome.*). Dipakai content script dan diuji Vitest.
// Skrip klasik: mendaftarkan diri ke globalThis.JKLib.
(function () {
  "use strict";

  /** Teks dinormalkan: huruf kecil, tanpa diakritik/tanda baca, spasi tunggal. */
  function normal(s) {
    return String(s || "")
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, " ")
      .trim();
  }

  function token(s) {
    return new Set(normal(s).split(" ").filter((t) => t.length > 1));
  }

  /** Kemiripan Jaccard dua teks berdasarkan kata. */
  function mirip(a, b) {
    const A = token(a);
    const B = token(b);
    if (!A.size || !B.size) return 0;
    let sama = 0;
    A.forEach((t) => {
      if (B.has(t)) sama++;
    });
    return sama / (A.size + B.size - sama);
  }

  function cocokkanIndikatorDiOpsi(sah, rhk) {
    const acuan = [].concat(rhk.indikator || [], rhk.title ? [rhk.title] : []).filter(Boolean);
    for (const a of acuan) {
      const na = normal(a);
      const o = sah.find((x) => normal(x.text) === na);
      if (o) return { value: o.value, cara: "persis" };
    }
    for (const a of acuan) {
      const na = normal(a);
      if (na.length < 20) continue;
      const cocok = sah.filter((x) => {
        const nx = normal(x.text);
        return nx.length >= 20 && (nx.includes(na) || na.includes(nx));
      });
      if (cocok.length === 1) return { value: cocok[0].value, cara: "mirip" };
    }
    let terbaik = null;
    let skor = 0;
    let seri = false;
    for (const o of sah) {
      const s = Math.max(...acuan.map((a) => mirip(a, o.text)));
      if (s > skor + 1e-9) {
        terbaik = o;
        skor = s;
        seri = false;
      } else if (Math.abs(s - skor) < 1e-9 && s > 0) {
        seri = true;
      }
    }
    if (terbaik && skor >= 0.6 && !seri) return { value: terbaik.value, cara: "mirip" };
    return null;
  }

  function pilihOpsiSegrup(sah, rhk) {
    const adaGroup = sah.some((o) => normal(o.group));
    if (!adaGroup || !rhk?.title) return [];
    const nr = normal(rhk.title);
    const persis = sah.filter((o) => o.group && normal(o.group) === nr);
    if (persis.length) return persis;
    if (nr.length >= 20) {
      const memuat = sah.filter((o) => {
        const ng = normal(o.group);
        return ng.length >= 20 && (ng.includes(nr) || nr.includes(ng));
      });
      if (memuat.length) return memuat;
    }
    let skorTerbaik = 0;
    let grupTerbaik = "";
    for (const o of sah) {
      if (!o.group) continue;
      const s = mirip(o.group, rhk.title);
      if (s > skorTerbaik) {
        skorTerbaik = s;
        grupTerbaik = normal(o.group);
      }
    }
    if (skorTerbaik >= 0.7 && grupTerbaik) {
      return sah.filter((o) => normal(o.group) === grupTerbaik);
    }
    return [];
  }

  function cocokkanTargetDiOpsi(daftarOpsi, target) {
    const nt = normal(target);
    if (!nt) return null;
    const persis = daftarOpsi.find((o) => normal(o.text) === nt);
    if (persis) return persis;
    if (nt.length >= 10) {
      const memuat = daftarOpsi.filter((o) => {
        const no = normal(o.text);
        return no.length >= 10 && (no.includes(nt) || nt.includes(no));
      });
      if (memuat.length === 1) return memuat[0];
    }
    let terbaik = null;
    let skor = 0;
    let seri = false;
    for (const o of daftarOpsi) {
      const s = mirip(o.text, target);
      if (s > skor + 1e-9) {
        terbaik = o;
        skor = s;
        seri = false;
      } else if (Math.abs(s - skor) < 1e-9 && s > 0) {
        seri = true;
      }
    }
    return terbaik && skor >= 0.6 && !seri ? terbaik : null;
  }

  /**
   * Pilih opsi dropdown RHK portal untuk satu RHK. Opsi portal berisi teks indikator RHK
   * dan dapat memiliki properti group (<optgroup label>).
   * Urutan: output spesifik pada log → pilihan yang diingat → indikator persis/mirip di grup RHK → semua opsi.
   */
  function cocokkanOpsiRhk(opsi, rhk, ingatan, targetIndikator) {
    const sah = (opsi || []).filter((o) => o && o.value);
    if (!sah.length || !rhk) return null;
    const opsiGrup = pilihOpsiSegrup(sah, rhk);
    const ruangTarget = opsiGrup.length ? opsiGrup : sah;
    if (targetIndikator) {
      const tepat = cocokkanTargetDiOpsi(ruangTarget, targetIndikator);
      if (tepat) return { value: tepat.value, cara: "output" };
    }
    if (ingatan && ruangTarget.some((o) => o.value === ingatan)) return { value: ingatan, cara: "ingatan" };

    if (opsiGrup.length) {
      const diGrup = cocokkanIndikatorDiOpsi(opsiGrup, rhk);
      if (diGrup) return diGrup;
      if (opsiGrup.length === 1) return { value: opsiGrup[0].value, cara: "mirip" };
    }
    return cocokkanIndikatorDiOpsi(sah, rhk);
  }

  /** RHK yang dimaksud modal realisasi portal (dari judul "Hasil Kerja"). */
  function cocokkanRhkRealisasi(judul, daftarRhk) {
    const nj = normal(judul);
    if (!nj || !daftarRhk || !daftarRhk.length) return null;
    const persis = daftarRhk.find((r) => normal(r.title) === nj);
    if (persis) return persis;
    const memuat = daftarRhk.filter((r) => {
      const nr = normal(r.title);
      return nr.length >= 20 && (nr.includes(nj) || nj.includes(nr));
    });
    if (memuat.length === 1) return memuat[0];
    let terbaik = null;
    let skor = 0;
    for (const r of daftarRhk) {
      const s = mirip(r.title, judul);
      if (s > skor) {
        skor = s;
        terbaik = r;
      }
    }
    return skor >= 0.7 ? terbaik : null;
  }

  /** Indeks log berikutnya/sebelumnya; bila lewatiSudah, log yang sudah masuk portal dilewati. -1 bila habis. */
  function indeksBerikutnya(logs, dari, arah, lewatiSudah) {
    for (let i = dari + arah; i >= 0 && i < logs.length; i += arah) {
      if (!lewatiSudah || !logs[i].diinputPortalAt) return i;
    }
    return -1;
  }

  /** Indeks awal: log pertama yang belum masuk portal (atau 0). */
  function indeksAwal(logs) {
    const i = logs.findIndex((l) => !l.diinputPortalAt);
    return i === -1 ? 0 : i;
  }

  /** Indeks log pada tanggal tertentu (utamakan yang belum masuk portal), atau -1 bila tidak ada. */
  function indeksUntukTanggal(logs, tanggal) {
    const tgl = normalisasiTanggal(tanggal);
    if (!tgl || !Array.isArray(logs)) return -1;
    const belum = logs.findIndex((l) => l.tanggal === tgl && !l.diinputPortalAt);
    if (belum !== -1) return belum;
    return logs.findIndex((l) => l.tanggal === tgl);
  }

  /** Teks biasa → HTML aman untuk editor Summernote di portal. */
  function teksKeHtml(s) {
    return String(s || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/\n/g, "<br>");
  }

  /** HTML Summernote/portal → teks polos aman untuk pratinjau & penyimpanan. */
  function htmlKeTeks(html) {
    return String(html || "")
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/(p|div|li|tr|h[1-6])>/gi, "\n")
      .replace(/<[^>]*>/g, "")
      .replace(/&nbsp;/gi, " ")
      .replace(/&amp;/gi, "&")
      .replace(/&lt;/gi, "<")
      .replace(/&gt;/gi, ">")
      .replace(/&quot;/gi, '"')
      .replace(/&#39;/gi, "'")
      .replace(/[ \t]+\n/g, "\n")
      .replace(/\n[ \t]+/g, "\n")
      .replace(/[ \t]{2,}/g, " ")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
  }

  function isoSah(y, m, d) {
    if (!Number.isInteger(y) || !Number.isInteger(m) || !Number.isInteger(d)) return null;
    if (y < 2000 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return null;
    const dt = new Date(Date.UTC(y, m - 1, d));
    if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
    return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  }

  /** Normalisasi YYYY-MM-DD, YYYY/M/D, atau DD/MM/YYYY → YYYY-MM-DD (atau null). */
  function normalisasiTanggal(str) {
    const s = String(str || "").trim();
    if (!s) return null;
    let m = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/.exec(s);
    if (m) return isoSah(Number(m[1]), Number(m[2]), Number(m[3]));
    m = /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/.exec(s);
    if (m) return isoSah(Number(m[3]), Number(m[2]), Number(m[1]));
    return null;
  }

  function twDari(tanggal) {
    const b = Number(String(tanggal).slice(5, 7));
    return "TW" + Math.ceil(b / 3);
  }

  function tabDariHalaman(pathname) {
    const p = String(pathname || "");
    if (/evalperiodik/i.test(p)) return "realisasi";
    if (/logharian/i.test(p)) return "log";
    return null;
  }

  function twDariHalaman(pathname) {
    const p = String(pathname || "").toLowerCase();
    if (p.includes("tri_satu")) return "TW1";
    if (p.includes("tri_dua")) return "TW2";
    if (p.includes("tri_tiga")) return "TW3";
    if (p.includes("tri_empat")) return "TW4";
    return null;
  }

  /** Cocokkan teks opsi dropdown portal kembali ke objek RHK Jejak Kinerja (prioritaskan label optgroup bila ada). */
  function cocokkanRhkDariTeks(teksOpsi, daftarRhk, teksGroup) {
    if (!Array.isArray(daftarRhk) || !daftarRhk.length) return null;
    if (normal(teksGroup)) {
      return cocokkanRhkRealisasi(teksGroup, daftarRhk);
    }
    const nt = normal(teksOpsi);
    if (!nt || nt === "silakan pilih") return null;
    for (const r of daftarRhk) {
      const acuan = [].concat(r.indikator || [], r.title ? [r.title] : []).filter(Boolean);
      if (acuan.some((a) => normal(a) === nt)) return r;
    }
    if (nt.length >= 20) {
      const memuat = daftarRhk.filter((r) => {
        const acuan = [].concat(r.indikator || [], r.title ? [r.title] : []).filter(Boolean);
        return acuan.some((a) => {
          const na = normal(a);
          return na.length >= 20 && (na.includes(nt) || nt.includes(na));
        });
      });
      if (memuat.length === 1) return memuat[0];
    }
    let terbaik = null;
    let skor = 0;
    let seri = false;
    for (const r of daftarRhk) {
      const acuan = [].concat(r.indikator || [], r.title ? [r.title] : []).filter(Boolean);
      const s = Math.max(0, ...acuan.map((a) => mirip(a, teksOpsi)));
      if (s > skor + 1e-9) {
        terbaik = r;
        skor = s;
        seri = false;
      } else if (Math.abs(s - skor) < 1e-9 && s > 0) {
        seri = true;
      }
    }
    return terbaik && skor >= 0.6 && !seri ? terbaik : null;
  }

  const STOPWORDS_AKTIVITAS = new Set([
    "dan", "yang", "untuk", "pada", "dengan", "atau", "serta", "dalam", "dari",
    "oleh", "bagi", "atas", "tentang", "melalui", "secara", "para", "ini", "itu",
  ]);

  function kataPanjang(s) {
    return new Set(normal(s).split(" ").filter((k) => k.length >= 3));
  }

  function kataBermakna(setKata) {
    const saring = new Set();
    setKata.forEach((k) => {
      if (!STOPWORDS_AKTIVITAS.has(k)) saring.add(k);
    });
    return saring.size ? saring : setKata;
  }

  /** Selaras dengan adaDuplikat di backend: sama persis atau ≥ 70% kata sama tanpa kata pembeda unik di kedua pihak. */
  function samaAktivitas(a, b) {
    const na = normal(a);
    const nb = normal(b);
    if (!na || !nb) return false;
    if (na === nb) return true;
    const ka = kataPanjang(a);
    const kb = kataPanjang(b);
    if (!ka.size || !kb.size) return false;
    let sama = 0;
    ka.forEach((k) => {
      if (kb.has(k)) sama++;
    });
    if (sama / Math.max(ka.size, kb.size) < 0.7) return false;
    const kab = kataBermakna(ka);
    const kbb = kataBermakna(kb);
    let hanyaA = 0;
    let hanyaB = 0;
    kab.forEach((k) => {
      if (!kbb.has(k)) hanyaA++;
    });
    kbb.forEach((k) => {
      if (!kab.has(k)) hanyaB++;
    });
    return !(hanyaA > 0 && hanyaB > 0);
  }

  function cariDuplikatLog(tanggal, namaAktivitas, logsJk) {
    const tgl = normalisasiTanggal(tanggal);
    if (!tgl || !Array.isArray(logsJk)) return null;
    return logsJk.find((l) => l && l.tanggal === tgl && samaAktivitas(l.namaAktivitas, namaAktivitas)) || null;
  }

  /** Bandingkan satu log Jejak Kinerja dengan isian formulir #modalTambah / #modalUbah portal. */
  function bandingkanLog(logJk, formPortal, daftarRhk) {
    if (!logJk || !formPortal) return [];
    const diffs = [];
    const tglPortal = normalisasiTanggal(formPortal.tanggal) || "";
    if (tglPortal && tglPortal !== logJk.tanggal) {
      diffs.push({ field: "tanggal", label: "Tanggal", portal: tglPortal, jk: logJk.tanggal });
    }
    const aktPortal = String(formPortal.namaAktivitas || "").trim();
    if (normal(aktPortal) !== normal(logJk.namaAktivitas)) {
      diffs.push({ field: "namaAktivitas", label: "Nama Aktivitas", portal: aktPortal || "(kosong)", jk: logJk.namaAktivitas });
    }
    const deskPortal = htmlKeTeks(formPortal.deskripsiHtml || formPortal.deskripsiTeks || "");
    if (normal(deskPortal) !== normal(logJk.deskripsi)) {
      diffs.push({ field: "deskripsi", label: "Deskripsi", portal: deskPortal || "(kosong)", jk: logJk.deskripsi });
    }
    const libur = Boolean(logJk.isHoliday);
    const rhkPortal = formPortal.indikatorValue
      ? cocokkanRhkDariTeks(formPortal.indikatorText, daftarRhk, formPortal.indikatorGroup)
      : null;
    const labelPortalRhk = formPortal.indikatorGroup
      ? `${formPortal.indikatorGroup}${formPortal.indikatorText ? ` · ${formPortal.indikatorText}` : ""}`
      : formPortal.indikatorText || formPortal.indikatorValue;
    if (libur) {
      if (formPortal.indikatorValue) {
        diffs.push({ field: "rhkId", label: "SKP/RHK", portal: labelPortalRhk, jk: "Non-SKP / Libur" });
      }
    } else if (!rhkPortal || rhkPortal.id !== logJk.rhkId) {
      const rhkJk = (daftarRhk || []).find((r) => r.id === logJk.rhkId);
      diffs.push({
        field: "rhkId",
        label: "SKP/RHK",
        portal: labelPortalRhk || "(belum dipilih)",
        jk: !logJk.rhkId ? "Menunggu RHK" : rhkJk ? rhkJk.code : logJk.rhkCode || "(RHK)",
      });
    }
    if (!libur) {
      const indPortal = formPortal.indikatorValue ? String(formPortal.indikatorText || "").trim() : "";
      const indJk = String(logJk.indikatorTeks || "").trim();
      if (indPortal && normal(indPortal) !== normal(indJk)) {
        diffs.push({
          field: "indikatorTeks",
          label: "Output / Indikator SKP",
          portal: indPortal,
          jk: indJk || "(kosong)",
        });
      }
    }
    const qPortal = formPortal.kuantitas !== undefined && formPortal.kuantitas !== null && String(formPortal.kuantitas).trim() !== ""
      ? Number(formPortal.kuantitas)
      : null;
    const qJk = libur || logJk.kuantitas == null ? null : Number(logJk.kuantitas);
    if (qPortal !== qJk && !(Number.isNaN(qPortal) && qJk === null)) {
      diffs.push({ field: "kuantitas", label: "Kuantitas", portal: qPortal == null ? "(kosong)" : String(qPortal), jk: qJk == null ? "(kosong)" : String(qJk) });
    }
    const satPortal = String(formPortal.satuan || "").trim();
    const satJk = libur ? "" : String(logJk.satuan || "").trim();
    if (normal(satPortal) !== normal(satJk)) {
      diffs.push({ field: "satuan", label: "Satuan", portal: satPortal || "(kosong)", jk: satJk || "(kosong)" });
    }
    const linkPortal = String(formPortal.linkBukti || "").trim();
    const linkJk = libur ? "" : String(logJk.tautanBukti || "").trim();
    if (linkPortal !== linkJk) {
      diffs.push({ field: "linkBukti", label: "Link Bukti", portal: linkPortal || "(kosong)", jk: linkJk || "(kosong)" });
    }
    return diffs;
  }

  /** Saring event EvoCalendar portal menjadi calon log siap pratinjau impor (pencocokan 1-to-1 per tanggal). */
  function saringEventKalender(events, logsJk, opsi) {
    const bulanFilter = opsi && opsi.bulan ? String(opsi.bulan).padStart(2, "0") : null;
    const hasil = [];
    const unik = new Set();
    for (const ev of events || []) {
      if (!ev) continue;
      const id = String(ev.id || "");
      const tipe = String(ev.type || "").toLowerCase();
      if (id.startsWith("kosong_") || tipe === "warning") continue;
      const tanggal = normalisasiTanggal(ev.date);
      if (!tanggal) continue;
      if (bulanFilter && tanggal.slice(5, 7) !== bulanFilter) continue;
      const namaAktivitas = htmlKeTeks(ev.name || "").replace(/\s+/g, " ").trim().slice(0, 300);
      if (!namaAktivitas || /^belum terisi$/i.test(namaAktivitas)) continue;
      const deskripsi = (htmlKeTeks(ev.description || "") || namaAktivitas).slice(0, 2000);
      const isHoliday = tipe === "holiday" || id.startsWith("weekend_") || /^(libur|cuti)\b/i.test(namaAktivitas);
      const kunci = `${tanggal}::${normal(namaAktivitas)}`;
      if (unik.has(kunci)) continue;
      unik.add(kunci);
      hasil.push({
        portalId: id || null,
        tanggal,
        namaAktivitas,
        deskripsi,
        isHoliday,
        sudahAda: false,
        duplikatId: null,
      });
    }

    const logsPerTanggal = new Map();
    (logsJk || []).forEach((l, idx) => {
      if (!l || !l.tanggal) return;
      const tgl = normalisasiTanggal(l.tanggal) || String(l.tanggal);
      if (!logsPerTanggal.has(tgl)) logsPerTanggal.set(tgl, []);
      logsPerTanggal.get(tgl).push({ log: l, idx });
    });
    const terpakai = new Set();

    // Tahap 1: pasangkan yang judulnya persis sama (setelah normalisasi)
    for (const ev of hasil) {
      const kandidat = logsPerTanggal.get(ev.tanggal) || [];
      const ne = normal(ev.namaAktivitas);
      const cocok = kandidat.find((k) => !terpakai.has(k.idx) && normal(k.log.namaAktivitas) === ne);
      if (cocok) {
        terpakai.add(cocok.idx);
        ev.sudahAda = true;
        ev.duplikatId = cocok.log.id ?? null;
      }
    }

    // Tahap 2: untuk sisa event, cari log tersisa terbaik yang lolos samaAktivitas
    for (const ev of hasil) {
      if (ev.sudahAda) continue;
      const kandidat = logsPerTanggal.get(ev.tanggal) || [];
      let terbaik = null;
      let skorTerbaik = -1;
      for (const k of kandidat) {
        if (terpakai.has(k.idx)) continue;
        if (!samaAktivitas(ev.namaAktivitas, k.log.namaAktivitas)) continue;
        const skor = mirip(ev.namaAktivitas, k.log.namaAktivitas);
        if (skor > skorTerbaik) {
          skorTerbaik = skor;
          terbaik = k;
        }
      }
      if (terbaik) {
        terpakai.add(terbaik.idx);
        ev.sudahAda = true;
        ev.duplikatId = terbaik.log.id ?? null;
      }
    }

    hasil.sort((a, b) => a.tanggal.localeCompare(b.tanggal) || a.namaAktivitas.localeCompare(b.namaAktivitas));
    return hasil;
  }

  /** Bersihkan teks RHK/indikator dari tombol portal seperti "[Hapus]" dan ekstrak "(Penugasan dari ...)". */
  function bersihkanTeksRhkPortal(teks) {
    const bersih = String(teks || "")
      .replace(/\[hapus\]/gi, " ")
      .replace(/\s+/g, " ")
      .trim();
    const penugasanDari = [];
    const re = /\(Penugasan\s+dari\s+([^)]+)\)/gi;
    let m;
    while ((m = re.exec(bersih)) !== null) {
      const p = m[1].trim();
      if (p) penugasanDari.push(p);
    }
    return { title: bersih, penugasanDari };
  }

  /** Ekstrak daftar RHK & realisasi TW dari baris-baris terstruktur tabel "HASIL KERJA" portal OSDM. */
  function ekstrakRhkDanRealisasiDariBaris(rows) {
    const hasil = [];
    let jenis = "Utama";
    let noUtama = 0;
    let noTambahan = 0;
    let kini = null;

    for (const row of rows || []) {
      const cells = row?.cells || [];
      if (!cells.length) continue;
      const gabungan = cells.map((c) => String(c.text || "").trim()).join(" ");
      if (/^A\.\s*Utama\b/i.test(gabungan)) {
        jenis = "Utama";
        kini = null;
        continue;
      }
      if (/^B\.\s*Tambahan\b/i.test(gabungan)) {
        jenis = "Tambahan";
        kini = null;
        continue;
      }

      const sel0 = String(cells[0]?.text || "").trim();
      if (/^\d+\.?$/.test(sel0) && cells[1]) {
        const { title, penugasanDari } = bersihkanTeksRhkPortal(cells[1].text);
        if (!title) continue;
        if (jenis === "Utama") noUtama++;
        else noTambahan++;
        const code = (jenis === "Utama" ? "U-" : "T-") + (jenis === "Utama" ? noUtama : noTambahan);

        let realisasiText = "";
        let linkBukti = null;
        const selReal = cells.slice(2).find((c) => /^Realisasi\s*:/i.test(String(c.text || "").trim()));
        if (selReal) {
          const butir = (selReal.liTexts || [])
            .map((t) => String(t || "").replace(/\s+/g, " ").trim())
            .filter(Boolean);
          if (butir.length) {
            realisasiText = butir.join("; ");
          } else {
            realisasiText = String(selReal.text || "")
              .replace(/^Realisasi\s*:\s*/i, "")
              .replace(/Bukti\s+Dukung.*$/i, "")
              .replace(/\s+/g, " ")
              .trim();
          }
          const tautan = (selReal.links || []).find((h) => /^https:\/\//i.test(String(h || "")));
          if (tautan) linkBukti = tautan;
        }

        let hasilKerjaId = null;
        for (const c of cells) {
          const m = /form_isi_realisasi\(['"]?(\d+)['"]?\)/.exec(String(c.onclick || ""));
          if (m) {
            hasilKerjaId = m[1];
            break;
          }
        }

        kini = {
          code,
          jenis,
          title,
          shortTitle: title.replace(/\s*\(Penugasan\s+dari[^)]*\)\s*/gi, "").trim().slice(0, 60),
          penugasanDari,
          indikator: [],
          realisasiText,
          linkBukti,
          hasilKerjaId,
        };
        hasil.push(kini);
        continue;
      }

      if (kini) {
        for (const c of cells) {
          if (/^Realisasi\s*:/i.test(String(c.text || "").trim())) continue;
          for (const li of c.liTexts || []) {
            const teksInd = bersihkanTeksRhkPortal(li).title;
            if (teksInd && !/^Ukuran\s+keberhasilan/i.test(teksInd) && !kini.indikator.includes(teksInd)) {
              kini.indikator.push(teksInd);
            }
          }
        }
      }
    }
    return hasil;
  }

  /** Ringkasan sinkronisasi Database Jejak Kinerja vs Portal OSDM untuk tab Log Harian. */
  function statusSinkronLog({ logsTw, logRingkasTahun, calendarEvents, tw, tahun }) {
    const dbLogs = Array.isArray(logsTw) ? logsTw : [];
    const totalDb = dbLogs.length;
    const sudahDiPortalDb = dbLogs.filter((l) => Boolean(l.diinputPortalAt)).length;
    const belumDiPortalDb = totalDb - sudahDiPortalDb;

    const acuanLogs = Array.isArray(logRingkasTahun) && logRingkasTahun.length ? logRingkasTahun : dbLogs;
    const eventsTahunTw = (calendarEvents || []).filter((ev) => {
      const tgl = normalisasiTanggal(ev?.date);
      if (!tgl) return false;
      if (tahun && Number(tgl.slice(0, 4)) !== Number(tahun)) return false;
      if (tw && twDari(tgl) !== tw) return false;
      return true;
    });
    const portalTw = saringEventKalender(eventsTahunTw, acuanLogs);
    const adaPortal = Array.isArray(calendarEvents) && calendarEvents.length > 0;
    const totalPortalTw = portalTw.length;
    const adaDiDbPortal = portalTw.filter((e) => e.sudahAda).length;
    const belumDiDbPortal = totalPortalTw - adaDiDbPortal;
    const sinkron = adaPortal
      ? belumDiPortalDb === 0 && belumDiDbPortal === 0
      : totalDb > 0 && belumDiPortalDb === 0;

    return {
      adaPortal,
      sinkron,
      totalDb,
      sudahDiPortalDb,
      belumDiPortalDb,
      totalPortalTw,
      adaDiDbPortal,
      belumDiDbPortal,
    };
  }

  function idLogKerjaDariEvent(portalId) {
    const m = /^kerja_(\d+)$/.exec(String(portalId || "").trim());
    return m ? m[1] : null;
  }

  function indikasiTerpotongKalender(teks) {
    const t = String(teks || "").trim();
    if (!t) return false;
    return /(\.\.\.|…)$/.test(t) || t.length === 150;
  }

  /** Rincian perbandingan semua kolom (7 bidang) Log Jejak Kinerja vs Portal OSDM. */
  function rincianBandingLog(logJk, formPortal, daftarRhk) {
    const tglOsdm = formPortal ? normalisasiTanggal(formPortal.tanggal) || String(formPortal.tanggal || "").trim() : "";
    const tglJk = logJk ? String(logJk.tanggal || "").trim() : "";

    const aktOsdm = formPortal ? String(formPortal.namaAktivitas || "").trim() : "";
    const aktJk = logJk ? String(logJk.namaAktivitas || "").trim() : "";

    const deskOsdm = formPortal ? htmlKeTeks(formPortal.deskripsiHtml || formPortal.deskripsiTeks || formPortal.deskripsi || "") : "";
    const deskJk = logJk ? String(logJk.deskripsi || "").trim() : "";

    const liburJk = logJk ? Boolean(logJk.isHoliday) : false;
    const rhkJkObj = logJk && logJk.rhkId ? (daftarRhk || []).find((r) => r.id === logJk.rhkId) : null;
    const labelRhkJk = !logJk
      ? ""
      : logJk.isHoliday
        ? "Hari Libur / Cuti"
        : rhkJkObj
          ? `${rhkJkObj.code} · ${rhkJkObj.shortTitle || rhkJkObj.title}`
          : logJk.rhkCode || "Menunggu RHK";

    const rhkOsdmObj =
      formPortal && formPortal.indikatorValue
        ? cocokkanRhkDariTeks(formPortal.indikatorText, daftarRhk, formPortal.indikatorGroup)
        : formPortal && formPortal.rhkId
          ? (daftarRhk || []).find((r) => r.id === formPortal.rhkId) || null
          : null;
    const labelRhkOsdm = !formPortal
      ? ""
      : formPortal.isHoliday
        ? "Hari Libur / Cuti"
        : rhkOsdmObj
          ? `${rhkOsdmObj.code} · ${rhkOsdmObj.shortTitle || rhkOsdmObj.title}`
          : formPortal.indikatorGroup || formPortal.indikatorText || "";

    const indOsdm =
      formPortal && !formPortal.isHoliday && formPortal.indikatorValue
        ? String(formPortal.indikatorText || "").trim()
        : "";
    const indJk = !logJk || liburJk ? "" : String(logJk.indikatorTeks || "").trim();

    const qOsdmRaw =
      formPortal && formPortal.kuantitas !== undefined && formPortal.kuantitas !== null && String(formPortal.kuantitas).trim() !== ""
        ? String(formPortal.kuantitas).trim()
        : "";
    const qJkRaw = !logJk || liburJk || logJk.kuantitas == null ? "" : String(logJk.kuantitas);

    const satOsdm = formPortal ? String(formPortal.satuan || "").trim() : "";
    const satJk = !logJk || liburJk ? "" : String(logJk.satuan || "").trim();

    const linkOsdm = formPortal ? String(formPortal.linkBukti || "").trim() : "";
    const linkJk = !logJk || liburJk ? "" : String(logJk.tautanBukti || "").trim();

    const rhkSama =
      !logJk || !formPortal
        ? false
        : liburJk
          ? !formPortal.indikatorValue && !formPortal.rhkId
          : Boolean(logJk.rhkId && rhkOsdmObj && rhkOsdmObj.id === logJk.rhkId);

    const qOsdmNum = qOsdmRaw !== "" && !Number.isNaN(Number(qOsdmRaw)) ? Number(qOsdmRaw) : null;
    const qJkNum = qJkRaw !== "" && !Number.isNaN(Number(qJkRaw)) ? Number(qJkRaw) : null;

    const buat = (field, label, osdm, jk, samaNilai) => ({
      field,
      label,
      osdm,
      jk,
      osdmKosong: osdm === "",
      jkKosong: jk === "",
      berbeda: Boolean(logJk && formPortal ? !samaNilai : osdm !== jk),
    });

    return [
      buat("tanggal", "Tanggal", tglOsdm, tglJk, Boolean(tglOsdm && tglJk && tglOsdm === tglJk)),
      buat("namaAktivitas", "Nama Aktivitas", aktOsdm, aktJk, normal(aktOsdm) === normal(aktJk)),
      buat("deskripsi", "Deskripsi", deskOsdm, deskJk, normal(deskOsdm) === normal(deskJk)),
      buat("rhkId", "SKP / RHK", labelRhkOsdm, labelRhkJk, rhkSama),
      buat("indikatorTeks", "Output / Indikator SKP", indOsdm, indJk, normal(indOsdm) === normal(indJk)),
      buat("kuantitas", "Kuantitas Output", qOsdmRaw, qJkRaw, qOsdmNum === qJkNum),
      buat("satuan", "Satuan", satOsdm, satJk, normal(satOsdm) === normal(satJk)),
      buat("linkBukti", "Link / Tautan", linkOsdm, linkJk, linkOsdm === linkJk),
    ];
  }

  /** Ringkasan sinkronisasi Database Jejak Kinerja vs Tabel Portal OSDM untuk tab Realisasi TW. */
  function statusSinkronRealisasi({ portalItems, daftarRhk, realisasiDb }) {
    const petaDb = new Map((realisasiDb || []).map((r) => [r.rhkId, { teks: String(r.teks || "").trim(), tautanBukti: String(r.tautanBukti || "").trim() }]));
    const cocokDbTerpakai = new Set();
    const items = [];
    let sesuai = 0;
    let beda = 0;
    let hanyaPortal = 0;
    let hanyaDb = 0;

    for (const p of portalItems || []) {
      const rhk = cocokkanRhkRealisasi(p.title, daftarRhk || []);
      const teksPortal = String(p.realisasiText || "").trim();
      const dbEntri = rhk ? petaDb.get(rhk.id) : null;
      const teksDb = dbEntri ? dbEntri.teks : "";
      const linkPortal = String(p.linkBukti || "").trim();
      const linkDb = dbEntri ? dbEntri.tautanBukti : "";
      if (rhk) cocokDbTerpakai.add(rhk.id);

      let status = "kosong";
      if (teksPortal && teksDb) {
        status = normal(teksPortal) === normal(teksDb) ? "sesuai" : "beda";
      } else if (teksPortal && !teksDb) {
        status = "hanyaPortal";
      } else if (!teksPortal && teksDb) {
        status = "hanyaDb";
      }

      if (status === "sesuai") sesuai++;
      else if (status === "beda") beda++;
      else if (status === "hanyaPortal") hanyaPortal++;
      else if (status === "hanyaDb") hanyaDb++;

      items.push({
        portalCode: p.code,
        portalTitle: p.title,
        hasilKerjaId: p.hasilKerjaId || null,
        rhkId: rhk ? rhk.id : null,
        rhkCode: rhk ? rhk.code : null,
        teksPortal,
        teksDb,
        linkPortal,
        linkDb,
        bedaLink: Boolean(linkPortal && linkDb ? linkPortal !== linkDb : linkPortal || linkDb),
        status,
      });
    }

    for (const r of daftarRhk || []) {
      if (cocokDbTerpakai.has(r.id)) continue;
      const dbEntri = petaDb.get(r.id);
      const teksDb = dbEntri ? dbEntri.teks : "";
      const linkDb = dbEntri ? dbEntri.tautanBukti : "";
      if (!teksDb) continue;
      hanyaDb++;
      items.push({
        portalCode: null,
        portalTitle: r.title,
        hasilKerjaId: null,
        rhkId: r.id,
        rhkCode: r.code,
        teksPortal: "",
        teksDb,
        linkPortal: "",
        linkDb,
        bedaLink: Boolean(linkDb),
        status: "hanyaDb",
      });
    }

    const sinkron = Boolean((portalItems || []).length) && beda === 0 && hanyaPortal === 0 && hanyaDb === 0;
    return {
      items,
      ringkas: { sesuai, beda, hanyaPortal, hanyaDb, sinkron },
    };
  }

  /** Ringkas RHK & Output dari dropdown portal OSDM yang belum ada di DB Jejak Kinerja. */
  function ringkasSinkronDropdownRhk(dropdownRhk, daftarRhk) {
    const sumber = Array.isArray(dropdownRhk) ? dropdownRhk : [];
    const daftar = Array.isArray(daftarRhk) ? daftarRhk : [];
    const kandidatGabung = [];
    let rhkBaru = 0;
    let rhkKurangOutput = 0;
    let totalOutputBaru = 0;

    for (const p of sumber) {
      if (!p || !p.title) continue;
      const indPortal = Array.isArray(p.indikator) ? p.indikator.map((x) => String(x || "").trim()).filter(Boolean) : [];
      const cocok = cocokkanRhkRealisasi(p.title, daftar);
      if (!cocok) {
        rhkBaru++;
        totalOutputBaru += indPortal.length;
        kandidatGabung.push({ ...p, indikator: indPortal, alasan: "baru" });
        continue;
      }
      const setAda = new Set((cocok.indikator || []).map((x) => normal(x)).filter(Boolean));
      const hilang = indPortal.filter((x) => !setAda.has(normal(x)));
      if (hilang.length) {
        rhkKurangOutput++;
        totalOutputBaru += hilang.length;
        kandidatGabung.push({ ...p, indikator: hilang, alasan: "output" });
      }
    }

    return {
      totalDropdown: sumber.length,
      rhkBaru,
      rhkKurangOutput,
      totalOutputBaru,
      kandidatGabung,
    };
  }

  globalThis.JKLib = {
    normal,
    mirip,
    cocokkanOpsiRhk,
    cocokkanRhkRealisasi,
    cocokkanRhkDariTeks,
    indeksBerikutnya,
    indeksAwal,
    indeksUntukTanggal,
    teksKeHtml,
    htmlKeTeks,
    normalisasiTanggal,
    twDari,
    tabDariHalaman,
    twDariHalaman,
    samaAktivitas,
    cariDuplikatLog,
    bandingkanLog,
    rincianBandingLog,
    idLogKerjaDariEvent,
    indikasiTerpotongKalender,
    saringEventKalender,
    bersihkanTeksRhkPortal,
    ekstrakRhkDanRealisasiDariBaris,
    statusSinkronLog,
    statusSinkronRealisasi,
    ringkasSinkronDropdownRhk,
  };
})();
