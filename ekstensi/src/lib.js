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

  /** Seluruh log pada tanggal tertentu beserta indeks globalnya di `logs`, mempertahankan urutan asli. */
  function logPadaTanggal(logs, tanggal) {
    const tgl = normalisasiTanggal(tanggal);
    if (!tgl || !Array.isArray(logs)) return [];
    const hasil = [];
    for (let i = 0; i < logs.length; i++) {
      if (logs[i]?.tanggal === tgl) hasil.push({ log: logs[i], idx: i });
    }
    return hasil;
  }

  /** Indeks berikutnya setelah satu log ditandai: utamakan sisa log di tanggal sama yang belum di portal. */
  function indeksBerikutnyaSetelahTandai(logs, dari) {
    if (!Array.isArray(logs) || !logs.length) return -1;
    const tgl = logs[dari]?.tanggal;
    if (tgl) {
      for (let i = dari + 1; i < logs.length; i++) {
        if (logs[i]?.tanggal === tgl && !logs[i].diinputPortalAt) return i;
      }
      for (let i = 0; i < dari; i++) {
        if (logs[i]?.tanggal === tgl && !logs[i].diinputPortalAt) return i;
      }
    }
    return indeksBerikutnya(logs, dari, 1, true);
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

  function adalahHalamanEvaluasi(pathname, teksHalaman) {
    const p = String(pathname || "");
    const t = String(teksHalaman || "");
    if (/eval(periodik|akhir|tahunan|final)|evaluasi[-_ ]?(periodik|akhir|tahunan|final)/i.test(p)) return true;
    if (/\/realisasi[a-z0-9_-]*\/(tahunan|akhir|final)/i.test(p)) return true;
    return /\b(?:evaluasi\s+(?:kinerja\s+)?(?:periodik|akhir|tahunan|final)|triwulan\s*(?:iv|4)\s*[-–—]?\s*akhir)\b/i.test(t);
  }

  function tabDariHalaman(pathname, teksHalaman) {
    const p = String(pathname || "");
    if (adalahHalamanEvaluasi(p, teksHalaman)) return "realisasi";
    if (/logharian/i.test(p)) return "log";
    if (/\/skp\/pegawai\/skp/i.test(p)) return "rencana";
    return null;
  }

  function twDariHalaman(pathname, teksHalaman) {
    const p = String(pathname || "").toLowerCase();
    // Cek penanda Tahunan/Akhir sebelum tri_empat agar slug seperti tri_empat_akhir tidak terbaca TW4.
    if (
      /eval(akhir|tahunan|final)/.test(p) ||
      /evaluasi[-_]?(akhir|tahunan|final)/.test(p) ||
      /(?:^|[/_\-?&=.])(akhir|tahunan|final)(?:$|[/_\-?&=.])/.test(p) ||
      p.includes("tri_empat_akhir") ||
      p.includes("tri_akhir")
    ) {
      return "Tahunan";
    }
    if (p.includes("tri_satu")) return "TW1";
    if (p.includes("tri_dua")) return "TW2";
    if (p.includes("tri_tiga")) return "TW3";
    if (p.includes("tri_empat")) return "TW4";
    const t = String(teksHalaman || "");
    if (/\b(?:evaluasi\s+(?:kinerja\s+)?(?:akhir|tahunan|final)|triwulan\s*(?:iv|4)\s*[-–—]?\s*akhir|periode\s*(?:akhir|tahunan|final))\b/i.test(t)) {
      return "Tahunan";
    }
    return null;
  }

  /** Susun daftar kandidat URL AJAX detail realisasi OSDM (hanya same-origin di bawah /skp/). */
  function kandidatUrlDetailRealisasi({ origin, pathname, hasilKerjaId, sumberFn }) {
    const id = String(hasilKerjaId || "").trim();
    const orig = String(origin || "").trim().replace(/\/+$/, "");
    if (!/^https?:\/\//i.test(orig) || !/^\d+$/.test(id)) return [];
    const pathStr = String(pathname || "");
    const mCtrl = /\/skp\/pegawai\/([a-z0-9_-]+)/i.exec(pathStr);
    const controller = mCtrl ? mCtrl[1] : null;
    const prefixAman = `${orig}/skp/`;
    const hasil = [];
    const tambah = (urlRaw) => {
      if (!urlRaw) return;
      let u;
      try {
        u = new URL(urlRaw, orig);
      } catch {
        return;
      }
      if (!u.href.startsWith(prefixAman)) return;
      if (!u.searchParams.has("hasil_kerja_id")) u.searchParams.set("hasil_kerja_id", id);
      if (!hasil.includes(u.href)) hasil.push(u.href);
    };

    const fnStr = String(sumberFn || "");
    if (fnStr) {
      const mUrl = /(['"`])((?:https?:\/\/[^'"`\s]+)?(?:\/skp\/pegawai\/)?[a-z0-9_/-]*get_realisasi[a-z0-9_/-]*(?:\?[^'"`\s]*)?)\1/i.exec(fnStr);
      if (mUrl && mUrl[2]) {
        const raw = mUrl[2];
        if (/^https?:\/\//i.test(raw) || raw.startsWith("/")) {
          tambah(raw);
        } else if (controller) {
          tambah(`${orig}/skp/pegawai/${controller}/${raw}`);
        }
      }
    }

    if (controller && controller.toLowerCase() !== "evalperiodik") {
      if (controller.toLowerCase() === "realisasikualitatif") {
        tambah(`${orig}/skp/pegawai/realisasiKualitatif/get_realisasi_tahunan_ajax?hasil_kerja_id=${encodeURIComponent(id)}`);
      }
      tambah(`${orig}/skp/pegawai/${controller}/get_realisasi_akhir_ajax?hasil_kerja_id=${encodeURIComponent(id)}`);
      tambah(`${orig}/skp/pegawai/${controller}/get_realisasi_tahunan_ajax?hasil_kerja_id=${encodeURIComponent(id)}`);
      tambah(`${orig}/skp/pegawai/${controller}/get_realisasi_periodik_ajax?hasil_kerja_id=${encodeURIComponent(id)}`);
      tambah(`${orig}/skp/pegawai/${controller}/get_realisasi_ajax?hasil_kerja_id=${encodeURIComponent(id)}`);
    } else if (twDariHalaman(pathStr) === "Tahunan") {
      tambah(`${orig}/skp/pegawai/evalperiodik/get_realisasi_akhir_ajax?hasil_kerja_id=${encodeURIComponent(id)}`);
      tambah(`${orig}/skp/pegawai/evalperiodik/get_realisasi_tahunan_ajax?hasil_kerja_id=${encodeURIComponent(id)}`);
    }

    tambah(`${orig}/skp/pegawai/evalperiodik/get_realisasi_periodik_ajax?hasil_kerja_id=${encodeURIComponent(id)}`);
    return hasil;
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

  const STOPWORDS_PEMBEDA = new Set([
    ...STOPWORDS_AKTIVITAS,
    "di", "ke", "se", "nya",
  ]);

  function kataPanjang(s) {
    return new Set(normal(s).split(" ").filter((k) => k.length >= 3));
  }

  function tokenPembeda(s) {
    const semua = String(s || "").toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
    const saring = new Set();
    semua.forEach((k) => {
      if (!STOPWORDS_PEMBEDA.has(k)) saring.add(k);
    });
    return saring.size ? saring : new Set(semua);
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
    const kab = tokenPembeda(a);
    const kbb = tokenPembeda(b);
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

  function bersihkanTeksPortal(teks) {
    return String(teks || "")
      .replace(/\u00a0/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  /** Bersihkan teks RHK/indikator dari tombol portal seperti "[Hapus]" dan ekstrak "(Penugasan dari ...)". */
  function bersihkanTeksRhkPortal(teks) {
    const bersih = bersihkanTeksPortal(String(teks || "").replace(/\[hapus\]/gi, " "));
    const penugasanDari = [];
    const re = /\(Penugasan\s+dari\s+([^)]+)\)/gi;
    let m;
    while ((m = re.exec(bersih)) !== null) {
      const p = m[1].trim();
      if (p) penugasanDari.push(p);
    }
    return { title: bersih, penugasanDari };
  }

  /** Deteksi pendekatan SKP ("Kualitatif" / "Kuantitatif") dari path URL atau isi tabel HASIL KERJA. */
  function pendekatanDariHalaman(pathname, teksTabel) {
    const p = String(pathname || "");
    const t = bersihkanTeksPortal(teksTabel);
    if (/kualitatif/i.test(p)) return "Kualitatif";
    if (/kuantitatif/i.test(p)) return "Kuantitatif";
    if (/Ukuran\s+keberhasilan/i.test(t)) return "Kualitatif";
    if (/\bAspek\b/i.test(t) && /\bTarget\b/i.test(t)) return "Kuantitatif";
    return "Kualitatif";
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
        let aksiRealisasi = null;
        for (const c of cells) {
          const m = /(form_isi_realisasi(?:_[a-z0-9_]+)?)\(\s*['"]?(\d+)['"]?/i.exec(String(c.onclick || ""));
          if (m) {
            aksiRealisasi = m[1];
            hasilKerjaId = m[2];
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
          aksiRealisasi,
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
      if (tw && tw !== "Tahunan" && twDari(tgl) !== tw) return false;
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
        aksiRealisasi: p.aksiRealisasi || null,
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
        aksiRealisasi: null,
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

  function kunciIdentitasDariLabel(labelRaw) {
    const l = bersihkanTeksPortal(labelRaw).toLowerCase();
    if (!l) return null;
    if (l === "nama") return "nama";
    if (l === "nip") return "nip";
    if (/pangkat.*gol/.test(l)) return "pangkatGol";
    if (l === "jabatan") return "jabatan";
    if (/unit\s*kerja/.test(l)) return "unitKerja";
    return null;
  }

  function kosongIdentitas() {
    return { nama: null, nip: null, pangkatGol: null, jabatan: null, unitKerja: null };
  }

  function bersihkanIdentitas(obj) {
    const hasVal = obj.nama || obj.pangkatGol || obj.jabatan || obj.unitKerja;
    return hasVal ? { ...obj, nip: null } : null;
  }

  /**
   * Ekstrak identitas Pegawai yang Dinilai dan Pejabat Penilai Kinerja dari tabel identitas OSDM.
   * Mendukung tabel gabungan 6 kolom (`Pegawai` kiri + `Penilai` kanan) maupun tabel 3 kolom tunggal.
   * Demi privasi, NIP tidak pernah disimpan (`nip: null`).
   */
  function ekstrakIdentitasDariBaris(rows) {
    const pegawai = kosongIdentitas();
    const pejabatPenilai = kosongIdentitas();
    let targetTunggal = pegawai;

    for (const row of rows || []) {
      const cells = row?.cells || [];
      if (!cells.length) continue;
      const gabungan = bersihkanTeksPortal(cells.map((c) => c?.text || "").join(" "));
      if (/Pejabat\s+Penilai/i.test(gabungan) && !/Pegawai\s+yang\s+Dinilai/i.test(gabungan)) {
        targetTunggal = pejabatPenilai;
        continue;
      }
      if (/Pegawai\s+yang\s+Dinilai/i.test(gabungan) && cells.length <= 4 && !/Pejabat\s+Penilai/i.test(gabungan)) {
        targetTunggal = pegawai;
        continue;
      }

      if (cells.length >= 6) {
        const kKiri = kunciIdentitasDariLabel(cells[1]?.text);
        const vKiri = bersihkanTeksPortal(cells[2]?.text);
        if (kKiri && kKiri !== "nip" && vKiri && vKiri !== "-") pegawai[kKiri] = vKiri;

        const kKanan = kunciIdentitasDariLabel(cells[4]?.text);
        const vKanan = bersihkanTeksPortal(cells[5]?.text);
        if (kKanan && kKanan !== "nip" && vKanan && vKanan !== "-") pejabatPenilai[kKanan] = vKanan;
      } else if (cells.length >= 2) {
        const labelIdx = cells.length >= 3 ? 1 : 0;
        const valIdx = labelIdx + 1;
        const kunci = kunciIdentitasDariLabel(cells[labelIdx]?.text);
        const nilai = bersihkanTeksPortal(cells[valIdx]?.text);
        if (kunci && kunci !== "nip" && nilai && nilai !== "-") {
          targetTunggal[kunci] = nilai;
        }
      }
    }

    return {
      pegawai: bersihkanIdentitas(pegawai),
      pejabatPenilai: bersihkanIdentitas(pejabatPenilai),
    };
  }

  function aspekDariTeks(teks) {
    const t = bersihkanTeksPortal(teks).toLowerCase();
    const hasil = [];
    if (t.includes("kuantitas")) hasil.push("kuantitas");
    if (t.includes("kualitas")) hasil.push("kualitas");
    if (t.includes("waktu")) hasil.push("waktu");
    if (t.includes("biaya")) hasil.push("biaya");
    return hasil.length ? hasil : ["kuantitas"];
  }

  function pendekJudulRhk(title) {
    return String(title || "")
      .replace(/\s*\(Penugasan\s+dari\s+[^)]*\)\s*/gi, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 60);
  }

  function deteksiHeaderKuantitatif(rows) {
    for (let i = 0; i < (rows || []).length; i++) {
      const cells = rows[i]?.cells || [];
      if (cells.length < 5) continue;
      const teks = cells.map((c) => bersihkanTeksPortal(c?.text).toLowerCase());
      const aspekIdx = teks.findIndex((t) => /\baspek\b/.test(t));
      const indikatorIdx = teks.findIndex((t) => t.includes("indikator"));
      const targetIdx = teks.findIndex((t) => /\btarget\b/.test(t));
      if (aspekIdx !== -1 && indikatorIdx !== -1 && targetIdx !== -1) {
        const pimpinanIdx = teks.findIndex((t) => /pimpinan|diintervensi/.test(t));
        const rhkIdx = teks.findIndex((t, idx) => idx !== pimpinanIdx && /(rencana\s+hasil\s+kerja|\brhk\b)/.test(t));
        return {
          rowIdx: i,
          totalCols: cells.length,
          pimpinanIdx,
          rhkIdx: rhkIdx !== -1 ? rhkIdx : pimpinanIdx !== -1 ? 2 : 1,
          aspekIdx,
          indikatorIdx,
          targetIdx,
        };
      }
    }
    return null;
  }

  function tambahIndikatorRhk(kini, indSet, teksRaw, aspek, targetTeks) {
    const teks = bersihkanTeksRhkPortal(teksRaw).title;
    if (!teks || /^Ukuran\s+keberhasilan/i.test(teks)) return;
    const norm = normal(teks);
    if (!norm || indSet.has(norm)) return;
    indSet.add(norm);
    kini.indikator.push(teks);
    const targetBersih = targetTeks ? bersihkanTeksPortal(targetTeks) : "";
    kini.indikatorTerstruktur.push({
      teks,
      aspek: aspek && aspek.length ? aspek : ["kuantitas"],
      targetTeks: targetBersih || null,
    });
    if (targetBersih) {
      kini.targetDeskripsi = kini.targetDeskripsi ? `${kini.targetDeskripsi}; ${targetBersih}` : targetBersih;
    }
  }

  /**
   * Ekstrak daftar RHK beserta indikator dan target dari tabel HASIL KERJA Rencana SKP OSDM.
   * Mendukung layout Kualitatif 3 kolom (dengan `rowspan` + `ul.mb-0 > li`) maupun Kuantitatif multi-kolom.
   */
  function ekstrakRencanaDariBaris(rows) {
    const headerKuantitatif = deteksiHeaderKuantitatif(rows);
    const pendekatan = headerKuantitatif ? "Kuantitatif" : "Kualitatif";
    const daftar = [];
    const setPerRhk = new WeakMap();
    let jenis = "Utama";
    let noUtama = 0;
    let noTambahan = 0;
    let kini = null;
    let pimpinanTerakhir = null;

    for (let i = 0; i < (rows || []).length; i++) {
      const cells = rows[i]?.cells || [];
      if (!cells.length) continue;
      if (headerKuantitatif && i <= headerKuantitatif.rowIdx) continue;

      const gabungan = bersihkanTeksPortal(cells.map((c) => c?.text || "").join(" "));
      if (!gabungan || /^HASIL\s+KERJA$/i.test(gabungan)) continue;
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

      const sel0 = bersihkanTeksPortal(cells[0]?.text);
      const barisRhkBaru = /^\d+\.?$/.test(sel0) && cells.length >= 2;

      if (headerKuantitatif) {
        if (barisRhkBaru) {
          const geser = headerKuantitatif.pimpinanIdx !== -1 && cells.length < headerKuantitatif.totalCols ? 1 : 0;
          const idxPimpinan = headerKuantitatif.pimpinanIdx;
          const idxRhk = headerKuantitatif.rhkIdx - geser;
          const idxAspek = headerKuantitatif.aspekIdx - geser;
          const idxInd = headerKuantitatif.indikatorIdx - geser;
          const idxTarget = headerKuantitatif.targetIdx - geser;

          const { title, penugasanDari } = bersihkanTeksRhkPortal(cells[idxRhk]?.text);
          if (!title) continue;

          let rhkPimpinan = null;
          if (idxPimpinan !== -1) {
            rhkPimpinan = geser ? pimpinanTerakhir : bersihkanTeksPortal(cells[idxPimpinan]?.text) || null;
            if (!geser && rhkPimpinan) pimpinanTerakhir = rhkPimpinan;
          }

          if (jenis === "Utama") noUtama++;
          else noTambahan++;
          const code = (jenis === "Utama" ? "U-" : "T-") + (jenis === "Utama" ? noUtama : noTambahan);

          kini = {
            code,
            jenis,
            title,
            shortTitle: pendekJudulRhk(title),
            penugasanDari,
            rhkPimpinan,
            indikator: [],
            indikatorTerstruktur: [],
            targetDeskripsi: "",
          };
          setPerRhk.set(kini, new Set());
          daftar.push(kini);

          const indSet = setPerRhk.get(kini);
          const indTeks = bersihkanTeksPortal(cells[idxInd]?.text);
          const targetTeks = idxTarget >= 0 ? bersihkanTeksPortal(cells[idxTarget]?.text) : "";
          const aspek = aspekDariTeks(cells[idxAspek]?.text);
          if (indTeks) tambahIndikatorRhk(kini, indSet, indTeks, aspek, targetTeks);
          for (const li of cells[idxInd]?.liTexts || []) {
            tambahIndikatorRhk(kini, indSet, li, aspek, targetTeks);
          }
        } else if (kini && cells.length >= 2) {
          const indSet = setPerRhk.get(kini);
          const targetTeks = bersihkanTeksPortal(cells[cells.length - 1]?.text);
          const indCell = cells.length >= 2 ? cells[cells.length - 2] : null;
          const aspekCell = cells.length >= 3 ? cells[cells.length - 3] : null;
          const aspek = aspekDariTeks(aspekCell?.text);
          if (indCell?.liTexts?.length) {
            for (const li of indCell.liTexts) tambahIndikatorRhk(kini, indSet, li, aspek, targetTeks);
          } else if (indCell?.text) {
            tambahIndikatorRhk(kini, indSet, indCell.text, aspek, targetTeks);
          }
        }
        continue;
      }

      if (barisRhkBaru) {
        const { title, penugasanDari } = bersihkanTeksRhkPortal(cells[1]?.text);
        if (!title) continue;
        if (jenis === "Utama") noUtama++;
        else noTambahan++;
        const code = (jenis === "Utama" ? "U-" : "T-") + (jenis === "Utama" ? noUtama : noTambahan);
        kini = {
          code,
          jenis,
          title,
          shortTitle: pendekJudulRhk(title),
          penugasanDari,
          rhkPimpinan: null,
          indikator: [],
          indikatorTerstruktur: [],
          targetDeskripsi: "",
        };
        setPerRhk.set(kini, new Set());
        daftar.push(kini);
        const indSet = setPerRhk.get(kini);
        for (const li of cells[1]?.liTexts || []) {
          tambahIndikatorRhk(kini, indSet, li, ["kuantitas"], null);
        }
      } else if (kini) {
        const indSet = setPerRhk.get(kini);
        for (const c of cells) {
          if (/^(?:Realisasi|Umpan\s+Balik)\s*:/i.test(bersihkanTeksPortal(c?.text))) continue;
          for (const li of c?.liTexts || []) {
            tambahIndikatorRhk(kini, indSet, li, ["kuantitas"], null);
          }
        }
      }
    }

    return {
      pendekatan,
      rhk: daftar,
    };
  }

  /** Ekstrak 7 butir Perilaku Kerja (BerAKHLAK) dan ekspektasi khusus pimpinan dari tabel PERILAKU KERJA OSDM. */
  function ekstrakPerilakuDariBaris(rows) {
    const hasil = [];
    for (const row of rows || []) {
      const cells = row?.cells || [];
      if (cells.length < 2) continue;
      if (!/^\d+\.?$/.test(bersihkanTeksPortal(cells[0]?.text))) continue;

      const butir = (cells[1]?.liTexts || []).map((t) => bersihkanTeksPortal(t)).filter(Boolean);
      let aspek = bersihkanTeksPortal(cells[1]?.headText);
      if (!aspek) {
        const teksSel = String(cells[1]?.text || "");
        if (butir.length) {
          const idxPertama = teksSel.indexOf(butir[0]);
          aspek = bersihkanTeksPortal(idxPertama > 0 ? teksSel.slice(0, idxPertama) : teksSel.split(/\n/)[0]);
        } else {
          aspek = bersihkanTeksPortal(teksSel.split(/\n/)[0]);
        }
      }
      if (!aspek) continue;

      const ekspRaw = bersihkanTeksPortal(cells[2]?.text);
      const ekspektasiKhusus = ekspRaw.replace(/^Ekspektasi\s+Khusus\s+Pimpinan\s*:\s*/i, "").trim();
      hasil.push({ aspek, butir, ekspektasiKhusus });
    }
    return hasil;
  }

  /** Ekstrak tiga bagian Lampiran Rencana SKP OSDM (Dukungan Sumber Daya, Skema Pertanggungjawaban, Konsekuensi). */
  function ekstrakLampiranDariBaris(rows) {
    const hasil = {
      dukunganSumberDaya: [],
      skemaPertanggungjawaban: [],
      konsekuensi: [],
    };
    let bagian = null;

    for (const row of rows || []) {
      const cells = row?.cells || [];
      if (!cells.length) continue;
      const gabungan = bersihkanTeksPortal(cells.map((c) => c?.text || "").join(" "));
      if (/Dukungan\s+Sumber\s+Daya/i.test(gabungan)) {
        bagian = "dukunganSumberDaya";
        continue;
      }
      if (/Skema\s+Pertanggungjawaban/i.test(gabungan)) {
        bagian = "skemaPertanggungjawaban";
        continue;
      }
      if (/Konsekuensi/i.test(gabungan)) {
        bagian = "konsekuensi";
        continue;
      }

      if (!bagian || cells.length < 2) continue;
      if (!/^\d+\.?$/.test(bersihkanTeksPortal(cells[0]?.text))) continue;
      const teks = bersihkanTeksPortal(cells[1]?.text);
      if (teks && teks !== "-") hasil[bagian].push(teks);
    }

    return hasil;
  }

  function ringkasIdentitasTeks(orang) {
    if (!orang || typeof orang !== "object") return "";
    return [orang.nama, orang.pangkatGol, orang.jabatan, orang.unitKerja]
      .map((x) => bersihkanTeksPortal(x))
      .filter(Boolean)
      .join(" · ");
  }

  function ringkasPerilakuTeks(daftar) {
    const items = Array.isArray(daftar) ? daftar : [];
    if (!items.length) return "";
    const jmlEksp = items.filter((p) => bersihkanTeksPortal(p?.ekspektasiKhusus)).length;
    return jmlEksp ? `${items.length} aspek (${jmlEksp} ekspektasi khusus)` : `${items.length} aspek BerAKHLAK`;
  }

  function normalisasiPerilaku(daftar) {
    return (Array.isArray(daftar) ? daftar : []).map((p) => ({
      aspek: normal(p?.aspek),
      butir: (Array.isArray(p?.butir) ? p.butir : []).map((b) => normal(b)).filter(Boolean),
      ekspektasi: normal(p?.ekspektasiKhusus),
    }));
  }

  function ringkasLampiranTeks(lamp) {
    if (!lamp || typeof lamp !== "object") return "";
    const d = Array.isArray(lamp.dukunganSumberDaya) ? lamp.dukunganSumberDaya.length : 0;
    const s = Array.isArray(lamp.skemaPertanggungjawaban) ? lamp.skemaPertanggungjawaban.length : 0;
    const k = Array.isArray(lamp.konsekuensi) ? lamp.konsekuensi.length : 0;
    if (d + s + k === 0) return "";
    return `${d} dukungan, ${s} skema, ${k} konsekuensi`;
  }

  function normalisasiLampiran(lamp) {
    const ambil = (arr) => (Array.isArray(arr) ? arr : []).map((x) => normal(x)).filter(Boolean);
    return {
      d: ambil(lamp?.dukunganSumberDaya),
      s: ambil(lamp?.skemaPertanggungjawaban),
      k: ambil(lamp?.konsekuensi),
    };
  }

  /**
   * Bandingkan hasil pembacaan Rencana SKP OSDM melawan data tersimpan di Jejak Kinerja.
   * RHK yang hanya ada di Jejak Kinerja ditandai `hanyaDb` dan tidak dihapus otomatis.
   */
  function statusSinkronRencana({ portalRencana, rencanaDb }) {
    const portalRhk = Array.isArray(portalRencana?.rhk) ? portalRencana.rhk : [];
    const dbRhk = Array.isArray(rencanaDb?.rhk) ? rencanaDb.rhk : [];
    const items = [];
    const cocokDbTerpakai = new Set();
    let sesuai = 0;
    let beda = 0;
    let hanyaPortal = 0;
    let hanyaDb = 0;

    for (const p of portalRhk) {
      if (!p || !p.title) continue;
      const indPortal = Array.isArray(p.indikator) ? p.indikator.map((x) => String(x || "").trim()).filter(Boolean) : [];
      const kandidatTersedia = dbRhk.filter((r) => !cocokDbTerpakai.has(r.id));
      const cocok = cocokkanRhkRealisasi(p.title, kandidatTersedia);
      if (cocok?.id) cocokDbTerpakai.add(cocok.id);

      if (!cocok) {
        hanyaPortal++;
        items.push({
          portalCode: p.code || null,
          portalTitle: p.title,
          portalShortTitle: p.shortTitle || pendekJudulRhk(p.title),
          jenis: p.jenis || "Utama",
          penugasanDari: Array.isArray(p.penugasanDari) ? p.penugasanDari : [],
          rhkPimpinan: p.rhkPimpinan || null,
          rhkId: null,
          rhkCode: null,
          rhkTitleDb: "",
          indikatorPortal: indPortal,
          indikatorTerstruktur: Array.isArray(p.indikatorTerstruktur) ? p.indikatorTerstruktur : [],
          indikatorDb: [],
          indikatorBaru: indPortal,
          indikatorHanyaDb: [],
          targetDeskripsi: p.targetDeskripsi || "",
          bedaJudul: false,
          bedaJenis: false,
          status: "hanyaPortal",
        });
        continue;
      }

      const indDb = Array.isArray(cocok.indikator) ? cocok.indikator.map((x) => String(x || "").trim()).filter(Boolean) : [];
      const setPortal = new Set(indPortal.map((x) => normal(x)).filter(Boolean));
      const setDb = new Set(indDb.map((x) => normal(x)).filter(Boolean));
      const indikatorBaru = indPortal.filter((x) => !setDb.has(normal(x)));
      const indikatorHanyaDb = indDb.filter((x) => !setPortal.has(normal(x)));
      const bedaJudul = normal(p.title) !== normal(cocok.title);
      const bedaJenis = Boolean(cocok.jenis && p.jenis && cocok.jenis !== p.jenis);
      const adaBeda = bedaJudul || bedaJenis || indikatorBaru.length > 0 || indikatorHanyaDb.length > 0;
      const status = adaBeda ? "beda" : "sesuai";
      if (status === "sesuai") sesuai++;
      else beda++;

      items.push({
        portalCode: p.code || null,
        portalTitle: p.title,
        portalShortTitle: p.shortTitle || pendekJudulRhk(p.title),
        jenis: p.jenis || "Utama",
        penugasanDari: Array.isArray(p.penugasanDari) ? p.penugasanDari : [],
        rhkPimpinan: p.rhkPimpinan || null,
        rhkId: cocok.id,
        rhkCode: cocok.code || null,
        rhkTitleDb: cocok.title || "",
        indikatorPortal: indPortal,
        indikatorTerstruktur: Array.isArray(p.indikatorTerstruktur) ? p.indikatorTerstruktur : [],
        indikatorDb: indDb,
        indikatorBaru,
        indikatorHanyaDb,
        targetDeskripsi: p.targetDeskripsi || "",
        bedaJudul,
        bedaJenis,
        status,
      });
    }

    for (const r of dbRhk) {
      if (cocokDbTerpakai.has(r.id)) continue;
      hanyaDb++;
      items.push({
        portalCode: null,
        portalTitle: "",
        portalShortTitle: r.shortTitle || r.title || "",
        jenis: r.jenis || "Utama",
        penugasanDari: Array.isArray(r.penugasanDari) ? r.penugasanDari : [],
        rhkPimpinan: null,
        rhkId: r.id,
        rhkCode: r.code || null,
        rhkTitleDb: r.title || "",
        indikatorPortal: [],
        indikatorTerstruktur: [],
        indikatorDb: Array.isArray(r.indikator) ? r.indikator : [],
        indikatorBaru: [],
        indikatorHanyaDb: [],
        targetDeskripsi: "",
        bedaJudul: false,
        bedaJenis: false,
        status: "hanyaDb",
      });
    }

    const dokDb = rencanaDb?.dokumen || null;
    const osdmPeg = ringkasIdentitasTeks(portalRencana?.pegawai);
    const dbPeg = ringkasIdentitasTeks(dokDb?.pegawai);
    const osdmPen = ringkasIdentitasTeks(portalRencana?.pejabatPenilai);
    const dbPen = ringkasIdentitasTeks(dokDb?.pejabatPenilai);
    const osdmPeri = ringkasPerilakuTeks(portalRencana?.perilaku);
    const dbPeri = ringkasPerilakuTeks(dokDb?.perilaku);
    const osdmLamp = ringkasLampiranTeks(portalRencana?.lampiran);
    const dbLamp = ringkasLampiranTeks(dokDb?.lampiran);

    const metadata = [
      {
        field: "pegawai",
        label: "Pegawai yang Dinilai",
        osdm: osdmPeg,
        jk: dbPeg,
        berbeda: Boolean(osdmPeg && normal(osdmPeg) !== normal(dbPeg)),
      },
      {
        field: "pejabatPenilai",
        label: "Pejabat Penilai Kinerja",
        osdm: osdmPen,
        jk: dbPen,
        berbeda: Boolean(osdmPen && normal(osdmPen) !== normal(dbPen)),
      },
      {
        field: "perilaku",
        label: "Perilaku Kerja (BerAKHLAK)",
        osdm: osdmPeri,
        jk: dbPeri,
        berbeda:
          Boolean(osdmPeri) &&
          JSON.stringify(normalisasiPerilaku(portalRencana?.perilaku)) !==
            JSON.stringify(normalisasiPerilaku(dokDb?.perilaku)),
      },
      {
        field: "lampiran",
        label: "Lampiran SKP",
        osdm: osdmLamp,
        jk: dbLamp,
        berbeda:
          Boolean(osdmLamp) &&
          JSON.stringify(normalisasiLampiran(portalRencana?.lampiran)) !==
            JSON.stringify(normalisasiLampiran(dokDb?.lampiran)),
      },
    ];

    const bedaMetadata = metadata.filter((m) => m.berbeda).length;
    const sinkron =
      Boolean(portalRhk.length) && beda === 0 && hanyaPortal === 0 && hanyaDb === 0 && bedaMetadata === 0;

    return {
      items,
      metadata,
      ringkas: {
        sesuai,
        beda,
        hanyaPortal,
        hanyaDb,
        bedaMetadata,
        sinkron,
      },
    };
  }

  const BATAS_KARAKTER_PORTAL = {
    tanggal: 20,
    aktivitas: 255,
    deskripsi: 2000,
    kuantitas: 20,
    satuan: 100,
    bukti: 500,
    realisasi: 2000,
    indikator: 500,
    umum: 2000,
  };

  const POLA_KONTROL_ZEROWIDTH = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u200B-\u200D\uFEFF]/;
  const POLA_EMOJI_PIKTOGRAF = /\p{Extended_Pictographic}/u;
  const POLA_TAG_HTML = /<\/?[a-z][^>]*>/i;

  function adalahHurufBesarSemua(teks) {
    const tanpaUrl = String(teks || "").replace(/https?:\/\/\S+/gi, "");
    const huruf = tanpaUrl.match(/\p{L}/gu);
    if (!huruf || huruf.length < 6) return false;
    const kata = tanpaUrl.match(/\p{L}+/gu) || [];
    const adaKataPanjang = kata.some((k) => k.length >= 5);
    if (huruf.length < 10 && !adaKataPanjang) return false;
    let besar = 0;
    let kecil = 0;
    for (const ch of huruf) {
      if (/\p{Lu}/u.test(ch)) besar += 1;
      else if (/\p{Ll}/u.test(ch)) kecil += 1;
    }
    return kecil === 0 || (huruf.length >= 10 && besar / huruf.length >= 0.9);
  }

  function periksaFormatTeksPortal(nilai, opsi) {
    const o = opsi || {};
    const jenis = o.jenis || "umum";
    const label = o.labelBidang || "";
    const trim = String(nilai == null ? "" : nilai).trim();
    const batasMaks = typeof o.batasMaks === "number" ? o.batasMaks : BATAS_KARAKTER_PORTAL[jenis] || 2000;
    const peringatan = [];

    if (o.wajib && (!trim || trim === "-")) {
      peringatan.push({
        kode: "wajib_kosong",
        tingkat: "kritis",
        ...(label ? { bidang: label } : {}),
        pesan: label ? `${label} wajib diisi di formulir portal.` : "Bidang ini wajib diisi di formulir portal.",
      });
    }

    if (trim.length > batasMaks) {
      peringatan.push({
        kode: "melebihi_panjang",
        tingkat: "kritis",
        ...(label ? { bidang: label } : {}),
        pesan: `Panjang teks (${trim.length} karakter) melebihi batas portal (${batasMaks} karakter).`,
      });
    }

    if (trim && jenis !== "tanggal" && jenis !== "kuantitas" && adalahHurufBesarSemua(trim)) {
      peringatan.push({
        kode: "huruf_besar_semua",
        tingkat: "peringatan",
        ...(label ? { bidang: label } : {}),
        pesan: "Teks memakai huruf kapital semua; sebagian form portal dapat menolak atau gagal menyalin format ini.",
      });
    }

    if (trim) {
      const teksUjiKhusus = jenis === "bukti" ? trim.replace(/https?:\/\/\S+/gi, "") : trim;
      const masalahKhusus = [];
      if (POLA_KONTROL_ZEROWIDTH.test(trim)) masalahKhusus.push("karakter tersembunyi/kontrol");
      if (POLA_EMOJI_PIKTOGRAF.test(teksUjiKhusus)) masalahKhusus.push("emoji/simbol gambar");
      if (trim.includes("⚠")) masalahKhusus.push("tanda ⚠");
      if (POLA_TAG_HTML.test(teksUjiKhusus)) masalahKhusus.push("tag HTML mentah");
      if (masalahKhusus.length > 0) {
        peringatan.push({
          kode: "karakter_khusus",
          tingkat: "peringatan",
          ...(label ? { bidang: label } : {}),
          pesan: `Memuat karakter khusus (${masalahKhusus.join(", ")}) yang berisiko terpotong atau ditolak form portal.`,
        });
      }
    }

    if (trim && jenis === "tanggal" && !/^\d{4}-\d{2}-\d{2}$/.test(trim)) {
      peringatan.push({
        kode: "format_tidak_sesuai",
        tingkat: "peringatan",
        ...(label ? { bidang: label } : {}),
        pesan: "Format tanggal sebaiknya YYYY-MM-DD agar cocok dengan input tanggal portal.",
      });
    }

    if (trim && jenis === "kuantitas") {
      const angka = Number(trim.replace(",", "."));
      if (!Number.isFinite(angka) || angka <= 0) {
        peringatan.push({
          kode: "format_tidak_sesuai",
          tingkat: "peringatan",
          ...(label ? { bidang: label } : {}),
          pesan: "Kuantitas di formulir portal harus berupa angka lebih dari 0.",
        });
      }
    }

    const jumlahKritis = peringatan.filter((p) => p.tingkat === "kritis").length;
    const jumlahPeringatan = peringatan.filter((p) => p.tingkat === "peringatan").length;
    return { sesuai: peringatan.length === 0, peringatan, jumlahKritis, jumlahPeringatan };
  }

  function periksaFormatLogPortal(log) {
    const l = log || {};
    const gabungan = [];
    const tambah = (hasil) => {
      for (const p of hasil.peringatan) gabungan.push(p);
    };

    tambah(periksaFormatTeksPortal(l.tanggal, { jenis: "tanggal", wajib: true, labelBidang: "Tanggal" }));

    if (l.isHoliday) {
      tambah(periksaFormatTeksPortal(l.namaAktivitas, { jenis: "aktivitas", wajib: true, labelBidang: "Keterangan" }));
    } else {
      tambah(periksaFormatTeksPortal(l.namaAktivitas, { jenis: "aktivitas", wajib: true, labelBidang: "Aktivitas" }));
      tambah(periksaFormatTeksPortal(l.deskripsi, { jenis: "deskripsi", wajib: true, labelBidang: "Deskripsi" }));
      tambah(
        periksaFormatTeksPortal(l.kuantitas == null ? "" : String(l.kuantitas), {
          jenis: "kuantitas",
          wajib: true,
          labelBidang: "Kuantitas",
        }),
      );
      tambah(periksaFormatTeksPortal(l.satuan, { jenis: "satuan", wajib: true, labelBidang: "Satuan" }));

      if (!l.rhkId || l.menungguRhk) {
        gabungan.push({
          kode: "wajib_kosong",
          tingkat: "kritis",
          bidang: "RHK",
          pesan: "RHK wajib dipilih di formulir portal; log ini masih menunggu pemetaan RHK.",
        });
      }

      if (String(l.indikatorTeks || "").trim()) {
        tambah(periksaFormatTeksPortal(l.indikatorTeks, { jenis: "indikator", labelBidang: "Output SKP" }));
      }
      if (String(l.tautanBukti || "").trim()) {
        tambah(periksaFormatTeksPortal(l.tautanBukti, { jenis: "bukti", labelBidang: "Bukti Dukung" }));
      }
    }

    const jumlahKritis = gabungan.filter((p) => p.tingkat === "kritis").length;
    const jumlahPeringatan = gabungan.filter((p) => p.tingkat === "peringatan").length;
    return { sesuai: gabungan.length === 0, peringatan: gabungan, jumlahKritis, jumlahPeringatan };
  }

  // ---------- Helper murni e-Kinerja BKN ----------
  const BULAN_BKN = {
    januari: "01",
    jan: "01",
    februari: "02",
    feb: "02",
    maret: "03",
    mar: "03",
    april: "04",
    apr: "04",
    mei: "05",
    juni: "06",
    jun: "06",
    juli: "07",
    jul: "07",
    agustus: "08",
    agu: "08",
    agt: "08",
    september: "09",
    sep: "09",
    sept: "09",
    oktober: "10",
    okt: "10",
    november: "11",
    nov: "11",
    desember: "12",
    des: "12",
  };
  const POLA_NAMA_BULAN_BKN =
    "(januari|februari|maret|april|mei|juni|juli|agustus|september|oktober|november|desember|sept|jan|feb|mar|apr|jun|jul|agu|agt|sep|okt|nov|des)";

  function tanggalValidIso(thn, bln, hri) {
    const y = Number(thn);
    const m = Number(bln);
    const d = Number(hri);
    if (!Number.isInteger(y) || y < 2000 || y > 2100) return null;
    if (!Number.isInteger(m) || m < 1 || m > 12) return null;
    if (!Number.isInteger(d) || d < 1 || d > 31) return null;
    const uji = new Date(Date.UTC(y, m - 1, d));
    if (uji.getUTCFullYear() !== y || uji.getUTCMonth() !== m - 1 || uji.getUTCDate() !== d) return null;
    return `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  }

  /** Kenali kode periode e-Kinerja BKN ("B01".."B12" | "Tahunan" | null) dari teks halaman. */
  function periodeDariTeksBkn(teks) {
    const raw = String(teks || "").replace(/\s+/g, " ").trim();
    if (!raw) return null;
    const rendah = raw.toLowerCase();

    const kode = /\b(B(?:0[1-9]|1[0-2]))\b/i.exec(raw);
    if (kode) return kode[1].toUpperCase();

    if (/\b(tahunan|akhir\s+tahun|evaluasi\s+tahunan)\b/i.test(rendah)) return "Tahunan";

    // Rentang numerik DD-MM-YYYY s/d DD-MM-YYYY atau DD/MM/YYYY s/d DD/MM/YYYY
    const rNum = /(\d{1,2})[-/](\d{1,2})[-/](\d{4})\s*(?:s\/d|s\.d\.?|sd|–|—|-|hingga|sampai)\s*(\d{1,2})[-/](\d{1,2})[-/](\d{4})/i.exec(rendah);
    if (rNum) {
      const m1 = rNum[2].padStart(2, "0");
      const m2 = rNum[5].padStart(2, "0");
      if (m1 === "01" && m2 === "12") return "Tahunan";
      if (m1 === m2 && Number(m1) >= 1 && Number(m1) <= 12) return `B${m1}`;
      return null;
    }

    // Rentang ISO YYYY-MM-DD s/d YYYY-MM-DD
    const rIso = /(\d{4})-(\d{2})-(\d{2})\s*(?:s\/d|s\.d\.?|sd|–|—|hingga|sampai)\s*(\d{4})-(\d{2})-(\d{2})/i.exec(rendah);
    if (rIso) {
      if (rIso[2] === "01" && rIso[5] === "12") return "Tahunan";
      if (rIso[2] === rIso[5] && Number(rIso[2]) >= 1 && Number(rIso[2]) <= 12) return `B${rIso[2]}`;
      return null;
    }

    // Rentang atau penyebutan nama bulan Indonesia
    const semuaBulan = [...rendah.matchAll(new RegExp(`\\b${POLA_NAMA_BULAN_BKN}\\b`, "gi"))].map(
      (m) => BULAN_BKN[m[1].toLowerCase()],
    );
    if (semuaBulan.length) {
      const unik = [...new Set(semuaBulan)];
      if (unik.length === 1) return `B${unik[0]}`;
      if (unik[0] === "01" && unik[unik.length - 1] === "12") return "Tahunan";
      return null;
    }

    if (/\btahun\s+20\d{2}\b/i.test(rendah)) return "Tahunan";
    return null;
  }

  /** Parse tanggal tenggat pengisian dari teks banner e-Kinerja BKN. */
  function parseBannerTenggat(teks) {
    const raw = String(teks || "").replace(/\s+/g, " ").trim();
    if (!raw) return null;

    const iso = /(?:tanggal|tenggat|batas\s*waktu|sampai|hingga)[^0-9]{0,20}(\d{4})-(\d{2})-(\d{2})\b/i.exec(raw) ||
      /\b(\d{4})-(\d{2})-(\d{2})\b/.exec(raw);
    if (iso) {
      const t = tanggalValidIso(iso[1], iso[2], iso[3]);
      if (t) return { tanggal: t };
    }

    const indo = new RegExp(`\\b(\\d{1,2})\\s+${POLA_NAMA_BULAN_BKN}\\s+(20\\d{2})\\b`, "i").exec(raw);
    if (indo) {
      const bln = BULAN_BKN[indo[2].toLowerCase()];
      const t = bln ? tanggalValidIso(indo[3], bln, indo[1]) : null;
      if (t) return { tanggal: t };
    }

    const num = /(?:tanggal|tenggat|batas\s*waktu|sampai|hingga)[^0-9]{0,20}(\d{1,2})[-/](\d{1,2})[-/](20\d{2})\b/i.exec(raw);
    if (num) {
      const t = tanggalValidIso(num[3], num[2], num[1]);
      if (t) return { tanggal: t };
    }

    return null;
  }

  function teksBersihSel(sel) {
    if (!sel) return "";
    const klon = sel.cloneNode(true);
    klon.querySelectorAll("button, .btn, [role='button'], script, style, svg").forEach((el) => el.remove());
    return String(klon.textContent || "")
      .replace(/\s+/g, " ")
      .trim();
  }

  function kembangkanGridTabel(rows) {
    const grid = [];
    for (let r = 0; r < rows.length; r++) {
      if (!grid[r]) grid[r] = [];
      let c = 0;
      const cells = Array.from(rows[r].querySelectorAll("th, td"));
      for (const cell of cells) {
        while (grid[r][c]) c++;
        const rowspan = Math.max(1, parseInt(cell.getAttribute("rowspan") || "1", 10) || 1);
        const colspan = Math.max(1, parseInt(cell.getAttribute("colspan") || "1", 10) || 1);
        for (let dr = 0; dr < rowspan; dr++) {
          if (!grid[r + dr]) grid[r + dr] = [];
          for (let dc = 0; dc < colspan; dc++) {
            grid[r + dr][c + dc] = { cell, rowStart: r, colStart: c, isOrigin: dr === 0 && dc === 0 };
          }
        }
        c += colspan;
      }
    }
    return grid;
  }

  function deteksiKolomEviden(tabel) {
    const theadRows = Array.from(tabel.querySelectorAll("thead tr"));
    const headerRows = theadRows.length
      ? theadRows
      : Array.from(tabel.querySelectorAll("tr")).filter((tr) => tr.querySelector("th")).slice(0, 2);
    if (!headerRows.length) return null;

    const grid = kembangkanGridTabel(headerRows);
    const maksKol = grid.reduce((m, row) => Math.max(m, row.length), 0);
    const labelKol = [];
    for (let c = 0; c < maksKol; c++) {
      const seen = new Set();
      const bagian = [];
      for (let r = 0; r < grid.length; r++) {
        const entry = grid[r]?.[c];
        if (!entry || seen.has(entry.cell)) continue;
        seen.add(entry.cell);
        const t = teksBersihSel(entry.cell).toLowerCase();
        if (t) bagian.push(t);
      }
      labelKol.push(bagian.join(" "));
    }

    const cari = (pola, kecuali) => {
      for (let i = 0; i < labelKol.length; i++) {
        if (kecuali && kecuali.test(labelKol[i])) continue;
        if (pola.test(labelKol[i])) return i;
      }
      return -1;
    };

    const idx = {
      no: cari(/^(no|nomor)\b/),
      rhk: cari(/\brhk\b|rencana\s+hasil\s+kerja/, /pimpinan|atasan/),
      indikator: cari(/\biki\b|indikator\s*kinerja|indikator/),
      realisasi: cari(/realisasi/),
      bukti: cari(/bukti\s*dukung|eviden/),
      feedback: cari(/feedback|umpan\s*balik/),
    };

    if (idx.rhk === -1) return null;
    if (idx.realisasi === -1 && idx.bukti === -1 && idx.feedback === -1) return null;
    return idx;
  }

  function pisahRealisasiDanSumber(teks) {
    const raw = String(teks || "").replace(/\s+/g, " ").trim();
    if (!raw || raw === "-") return { realisasi: "", sumberData: "" };
    const m = /^(.*?)(?:[;\n,.\s]+)?sumber\s*data\s*:\s*(.+)$/i.exec(raw);
    if (m) {
      return {
        realisasi: m[1].replace(/[;\s]+$/, "").trim(),
        sumberData: m[2].trim(),
      };
    }
    return { realisasi: raw, sumberData: "" };
  }

  /**
   * Parse tabel eviden e-Kinerja BKN (mendukung rowspan/colspan dan urutan kolom berbeda).
   * Mengembalikan daftar baris logis per RHK beserta realisasi, bukti dukung, dan feedback.
   */
  function parseTabelEviden(html) {
    if (typeof DOMParser === "undefined") return [];
    const doc = new DOMParser().parseFromString(String(html || ""), "text/html");
    const tabelList = Array.from(doc.querySelectorAll("table"));
    let tabelTerpilih = null;
    let kol = null;

    for (const tabel of tabelList) {
      const kandidat = deteksiKolomEviden(tabel);
      if (kandidat) {
        tabelTerpilih = tabel;
        kol = kandidat;
        break;
      }
    }
    if (!tabelTerpilih || !kol) return [];

    const bodyRows = tabelTerpilih.tBodies?.length
      ? Array.from(tabelTerpilih.tBodies).flatMap((tb) => Array.from(tb.rows))
      : Array.from(tabelTerpilih.querySelectorAll("tr")).filter((tr) => !tr.closest("thead") && tr.querySelector("td"));
    if (!bodyRows.length) return [];

    const grid = kembangkanGridTabel(bodyRows);
    const kelompok = [];
    let aktif = null;
    let cellRhkTerakhir = null;

    for (let r = 0; r < bodyRows.length; r++) {
      const tr = bodyRows[r];
      const baris = grid[r] || [];
      if (!baris.length) continue;

      // Lewati baris pemisah kategori (mis. baris colspan penuh "UTAMA" / "TAMBAHAN")
      const selUnik = new Set(baris.filter(Boolean).map((x) => x.cell));
      if (selUnik.size === 1) {
        const teksTunggal = teksBersihSel([...selUnik][0]);
        if (/^(utama|tambahan|hasil\s+kerja)/i.test(teksTunggal)) continue;
      }

      const entriRhk = baris[kol.rhk];
      if (!entriRhk) continue;
      const teksRhk = teksBersihSel(entriRhk.cell);
      if (!teksRhk) continue;

      const lanjutRhk =
        aktif &&
        (entriRhk.cell === cellRhkTerakhir ||
          (!entriRhk.isOrigin && entriRhk.cell === cellRhkTerakhir));

      if (!lanjutRhk) {
        cellRhkTerakhir = entriRhk.cell;
        aktif = {
          urutan: kelompok.length + 1,
          rhk: teksRhk,
          indikatorSet: new Set(),
          realisasiSet: new Set(),
          sumberSet: new Set(),
          buktiDukung: [],
          buktiKunci: new Set(),
          feedbackSet: new Set(),
          _realisasiCellSeen: new Set(),
          _feedbackCellSeen: new Set(),
          _buktiCellSeen: new Set(),
          _indikatorCellSeen: new Set(),
          _barisIndeks: [r],
          _no: kol.no !== -1 ? teksBersihSel(baris[kol.no]?.cell) : "",
        };
        kelompok.push(aktif);
      } else {
        aktif._barisIndeks.push(r);
      }

      if (kol.indikator !== -1 && baris[kol.indikator]?.cell) {
        const cInd = baris[kol.indikator].cell;
        if (!aktif._indikatorCellSeen.has(cInd)) {
          aktif._indikatorCellSeen.add(cInd);
          const t = teksBersihSel(cInd);
          if (t && t !== "-") aktif.indikatorSet.add(t);
        }
      }

      if (kol.realisasi !== -1 && baris[kol.realisasi]?.cell) {
        const cReal = baris[kol.realisasi].cell;
        if (!aktif._realisasiCellSeen.has(cReal)) {
          aktif._realisasiCellSeen.add(cReal);
          const klon = cReal.cloneNode(true);
          klon.querySelectorAll("button, .btn, [role='button'], script, style, svg").forEach((el) => el.remove());
          const sumberEl = klon.querySelector(".sumber-data, [data-sumber-data]");
          if (sumberEl) {
            const sTeks = String(sumberEl.textContent || "").replace(/\s+/g, " ").trim().replace(/^sumber\s*data\s*:\s*/i, "").trim();
            if (sTeks) aktif.sumberSet.add(sTeks);
            sumberEl.remove();
          }
          const bersih = String(klon.textContent || "").replace(/\s+/g, " ").trim();
          const { realisasi, sumberData } = pisahRealisasiDanSumber(bersih);
          if (realisasi) aktif.realisasiSet.add(realisasi);
          if (sumberData) aktif.sumberSet.add(sumberData);
        }
      }

      if (kol.bukti !== -1 && baris[kol.bukti]?.cell) {
        const cBukti = baris[kol.bukti].cell;
        if (!aktif._buktiCellSeen.has(cBukti)) {
          aktif._buktiCellSeen.add(cBukti);
          const tautan = Array.from(cBukti.querySelectorAll("a[href]"));
          for (const a of tautan) {
            const url = String(a.getAttribute("href") || "").trim();
            if (!url || url === "#" || /^javascript:/i.test(url)) continue;
            const nama = (a.textContent || "").replace(/\s+/g, " ").trim() || url;
            const kunci = `${nama}::${url}`;
            if (!aktif.buktiKunci.has(kunci)) {
              aktif.buktiKunci.add(kunci);
              aktif.buktiDukung.push({ nama, url });
            }
          }
        }
      }

      if (kol.feedback !== -1 && baris[kol.feedback]?.cell) {
        const cFb = baris[kol.feedback].cell;
        if (!aktif._feedbackCellSeen.has(cFb)) {
          aktif._feedbackCellSeen.add(cFb);
          const t = teksBersihSel(cFb);
          if (t && t !== "-") aktif.feedbackSet.add(t);
        }
      }

      // Abaikan warning unused
      void tr;
    }

    return kelompok.map((g) => ({
      urutan: g.urutan,
      rhk: g.rhk,
      indikator: [...g.indikatorSet].join("; "),
      realisasi: [...g.realisasiSet].join("; "),
      sumberData: [...g.sumberSet].join("; "),
      buktiDukung: g.buktiDukung,
      feedback: [...g.feedbackSet].join("\n"),
    }));
  }

  /**
   * Cocokkan judul RHK Jejak Kinerja dengan daftar judul baris tabel BKN.
   * `ke` memilih kemunculan ke-n (0-based) bila ada judul kembar.
   */
  function cocokkanBarisBkn(daftarJudul, judulJk, ke = 0) {
    const daftar = Array.isArray(daftarJudul) ? daftarJudul : [];
    const target = normal(judulJk);
    if (!daftar.length || !target) return null;
    const pilih = (arr, cara) => {
      if (!arr.length) return null;
      const idx = Math.min(Math.max(0, Number(ke) || 0), arr.length - 1);
      return { indeks: arr[idx], cara };
    };

    const persis = [];
    for (let i = 0; i < daftar.length; i++) {
      if (normal(daftar[i]) === target) persis.push(i);
    }
    if (persis.length) return pilih(persis, "persis");

    if (target.length >= 12) {
      const memuat = [];
      for (let i = 0; i < daftar.length; i++) {
        const nd = normal(daftar[i]);
        if (nd.length >= 12 && (nd.includes(target) || target.includes(nd))) memuat.push(i);
      }
      if (memuat.length) return pilih(memuat, "memuat");
    }

    const kandidatMirip = [];
    for (let i = 0; i < daftar.length; i++) {
      const skor = mirip(daftar[i], judulJk);
      if (skor >= 0.55) kandidatMirip.push({ i, skor });
    }
    if (kandidatMirip.length) {
      kandidatMirip.sort((a, b) => b.skor - a.skor || a.i - b.i);
      const skorMax = kandidatMirip[0].skor;
      const terbaik = kandidatMirip.filter((k) => Math.abs(k.skor - skorMax) < 0.08).map((k) => k.i);
      return pilih(terbaik, "mirip");
    }
    return null;
  }

  /** Potong teks secara aman agar panjangnya tidak pernah melebihi `maks`. */
  function potongKe(teks, maks) {
    const batas = Math.max(0, Math.floor(Number(maks) || 0));
    const bersih = String(teks ?? "").trim();
    if (bersih.length <= batas) return bersih;
    if (batas === 0) return "";
    const potongan = bersih.slice(0, batas);
    const spasi = potongan.lastIndexOf(" ");
    if (spasi >= Math.floor(batas * 0.7)) {
      return potongan.slice(0, spasi).trim();
    }
    return potongan.trim();
  }

  /** Kenali periode dari segmen URL `/kinerja_harian/{skp_id}/{periode}/0` atau teks halaman. */
  function periodeDariSegmenKinerjaHarian(segmen, teksHalaman) {
    const s = String(segmen ?? "").trim();
    if (s) {
      let m = /^0?([1-9]|1[0-2])$/.exec(s);
      if (m) return `B${m[1].padStart(2, "0")}`;
      m = /^B(0[1-9]|1[0-2])$/i.exec(s);
      if (m) return `B${m[1]}`;
      m = /^\d{4}-(0[1-9]|1[0-2])$/.exec(s);
      if (m) return `B${m[1]}`;
      m = /^(TW[1-4])$/i.exec(s);
      if (m) return m[1].toUpperCase();
      if (/^tahunan$/i.test(s)) return "Tahunan";
      if (/^final$/i.test(s)) return "Final";
    }
    if (teksHalaman) return periodeDariTeksBkn(teksHalaman);
    return null;
  }

  /** Pilih item Rencana Aksi yang sesuai dengan RHK (dan periode bila tersedia) milik log. */
  function cocokkanRencanaAksiUntukLog(daftarRencanaAksi, log, periode) {
    const daftar = Array.isArray(daftarRencanaAksi) ? daftarRencanaAksi : [];
    if (!log || !log.rhkId) return null;
    if (periode) {
      const tepat = daftar.find((a) => a && a.rhkId === log.rhkId && a.periode === periode);
      if (tepat) return tepat;
    }
    return daftar.find((a) => a && a.rhkId === log.rhkId) || null;
  }

  /** Susun teks Kegiatan Harian dari deskripsi atau nama aktivitas log. */
  function teksKegiatanHarian(log) {
    if (!log || typeof log !== "object") return "";
    return String(log.deskripsi || log.namaAktivitas || "").trim();
  }

  /** Kembalikan string bilangan bulat positif (> 0) untuk realisasi Progress Harian, atau null. */
  function realisasiBulatPositif(kuantitas) {
    if (kuantitas === null || kuantitas === undefined || kuantitas === "" || typeof kuantitas === "boolean") {
      return null;
    }
    const teks = String(kuantitas).trim();
    if (!/^\d+$/.test(teks)) return null;
    const n = Number(teks);
    if (!Number.isInteger(n) || n <= 0) return null;
    return String(n);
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
    logPadaTanggal,
    indeksBerikutnyaSetelahTandai,
    teksKeHtml,
    htmlKeTeks,
    normalisasiTanggal,
    twDari,
    adalahHalamanEvaluasi,
    tabDariHalaman,
    twDariHalaman,
    kandidatUrlDetailRealisasi,
    samaAktivitas,
    cariDuplikatLog,
    bandingkanLog,
    rincianBandingLog,
    idLogKerjaDariEvent,
    indikasiTerpotongKalender,
    saringEventKalender,
    bersihkanTeksRhkPortal,
    pendekatanDariHalaman,
    ekstrakIdentitasDariBaris,
    ekstrakRencanaDariBaris,
    ekstrakPerilakuDariBaris,
    ekstrakLampiranDariBaris,
    ekstrakRhkDanRealisasiDariBaris,
    statusSinkronLog,
    statusSinkronRealisasi,
    statusSinkronRencana,
    ringkasSinkronDropdownRhk,
    BATAS_KARAKTER_PORTAL,
    adalahHurufBesarSemua,
    periksaFormatTeksPortal,
    periksaFormatLogPortal,
    periodeDariTeksBkn,
    parseBannerTenggat,
    parseTabelEviden,
    cocokkanBarisBkn,
    potongKe,
    periodeDariSegmenKinerjaHarian,
    cocokkanRencanaAksiUntukLog,
    teksKegiatanHarian,
    realisasiBulatPositif,
  };
})();
