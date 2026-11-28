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

  /**
   * Pilih opsi dropdown RHK portal untuk satu RHK. Opsi portal berisi teks indikator RHK,
   * sama dengan teks dokumen Rencana SKP yang disimpan Jejak Kinerja.
   * Urutan: pilihan yang diingat → teks indikator persis → memuat/termuat → paling mirip (unik, ≥ 0,6).
   */
  function cocokkanOpsiRhk(opsi, rhk, ingatan) {
    const sah = (opsi || []).filter((o) => o && o.value);
    if (!sah.length || !rhk) return null;
    if (ingatan && sah.some((o) => o.value === ingatan)) return { value: ingatan, cara: "ingatan" };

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
      } else if (Math.abs(s - skor) < 1e-9) {
        seri = true;
      }
    }
    if (terbaik && skor >= 0.6 && !seri) return { value: terbaik.value, cara: "mirip" };
    return null;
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

  /** Teks biasa → HTML aman untuk editor Summernote di portal. */
  function teksKeHtml(s) {
    return String(s || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/\n/g, "<br>");
  }

  function twDari(tanggal) {
    const b = Number(String(tanggal).slice(5, 7));
    return "TW" + Math.ceil(b / 3);
  }

  globalThis.JKLib = { normal, mirip, cocokkanOpsiRhk, cocokkanRhkRealisasi, indeksBerikutnya, indeksAwal, teksKeHtml, twDari };
})();
