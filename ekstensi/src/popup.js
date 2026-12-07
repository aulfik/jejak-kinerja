// Popup ekstensi: login Google/OTP, pilihan tema, ringkasan saldo dan sinkronisasi, Catat cepat, dan keluar.
const $ = (id) => document.getElementById(id);
const kirim = (pesan) => chrome.runtime.sendMessage(pesan);

const PILIHAN_TEMA = ["sistem", "terang", "gelap"];
const LABEL_TEMA = {
  sistem: "Ikuti sistem",
  terang: "Terang",
  gelap: "Gelap",
};
let temaAktif = "sistem";

function rapikanTema(nilai) {
  return PILIHAN_TEMA.includes(nilai) ? nilai : "sistem";
}

function temaBerikutnya(tema) {
  const idx = PILIHAN_TEMA.indexOf(rapikanTema(tema));
  return PILIHAN_TEMA[(idx + 1) % PILIHAN_TEMA.length];
}

function terapkanTema(tema) {
  temaAktif = rapikanTema(tema);
  document.documentElement.dataset.tema = temaAktif;
  const berikut = temaBerikutnya(temaAktif);
  const tombol = $("tombol-tema");
  if (tombol) {
    tombol.setAttribute("aria-label", `Tema: ${LABEL_TEMA[temaAktif]}. Klik untuk ganti ke ${LABEL_TEMA[berikut]}`);
    tombol.title = `Tema ${LABEL_TEMA[temaAktif]} — ganti ke ${LABEL_TEMA[berikut]}`;
  }
  const ikonTerang = $("ikon-tema-terang");
  const ikonGelap = $("ikon-tema-gelap");
  const ikonSistem = $("ikon-tema-sistem");
  if (ikonTerang) ikonTerang.hidden = temaAktif !== "terang";
  if (ikonGelap) ikonGelap.hidden = temaAktif !== "gelap";
  if (ikonSistem) ikonSistem.hidden = temaAktif !== "sistem";
}

async function muatTema() {
  try {
    const tersimpan = await chrome.storage.local.get("tema");
    terapkanTema(tersimpan?.tema);
  } catch {
    terapkanTema("sistem");
  }
}

function pesan(teks) {
  $("pesan").textContent = teks || "";
}

function tampil(layar) {
  $("layar-masuk").hidden = layar !== "masuk";
  $("layar-utama").hidden = layar !== "utama";
}

function buatEl(tag, kelas, teks) {
  const el = document.createElement(tag);
  if (kelas) el.className = kelas;
  if (teks !== undefined) el.textContent = teks;
  return el;
}

function inisialDariEmail(email) {
  const nama = String(email || "").split("@")[0].replace(/[^a-zA-Z0-9]+/g, " ").trim();
  if (!nama) return "JK";
  const bagian = nama.split(/\s+/);
  if (bagian.length === 1) return bagian[0].slice(0, 2).toUpperCase();
  return (bagian[0][0] + bagian[bagian.length - 1][0]).toUpperCase();
}

function aturMuatTombolSinkron(sedang) {
  const tombol = $("tombol-sinkron");
  const label = $("label-tombol-sinkron");
  if (!tombol || !label) return;
  tombol.disabled = sedang;
  label.textContent = sedang ? "Memuat…" : "Sinkronkan";
}

function renderSkeletonRingkasan(kotak) {
  kotak.textContent = "";
  kotak.setAttribute("aria-busy", "true");
  const skel = buatEl("div", "ringkasan-skeleton");
  const b1 = buatEl("div", "jk-shimmer");
  b1.style.height = "34px";
  const b2 = buatEl("div", "jk-shimmer");
  b2.style.height = "12px";
  b2.style.width = "70%";
  skel.appendChild(b1);
  skel.appendChild(b2);
  kotak.appendChild(skel);
}

function renderRingkasanSiap(kotak, d) {
  kotak.textContent = "";
  kotak.removeAttribute("aria-busy");
  const saldoAngka = Number(d.pengguna?.saldo ?? 0);
  const saldoTeks = saldoAngka.toLocaleString("id-ID");
  const totalLog = Array.isArray(d.logs) ? d.logs.length : 0;
  const sudahPortal = Array.isArray(d.logs) ? d.logs.filter((l) => l.diinputPortalAt).length : 0;
  const totalRealisasi = Array.isArray(d.realisasi) ? d.realisasi.length : 0;

  const strip = buatEl("div", "ringkasan-strip");
  const grid = buatEl("div", "strip-grid");

  const mSaldo = buatEl("div", "strip-sel");
  mSaldo.appendChild(buatEl("span", "strip-label", "Saldo "));
  mSaldo.appendChild(buatEl("span", "strip-nilai aksen", `${saldoTeks} kredit`));

  const mLog = buatEl("div", "strip-sel");
  mLog.appendChild(buatEl("span", "strip-label", `Log ${d.tw} ${d.tahun}`));
  mLog.appendChild(buatEl("span", "strip-nilai", `${sudahPortal}/${totalLog}`));

  const mReal = buatEl("div", "strip-sel");
  mReal.appendChild(buatEl("span", "strip-label", "Realisasi"));
  mReal.appendChild(buatEl("span", "strip-nilai", `${totalRealisasi} RHK`));

  grid.appendChild(mSaldo);
  grid.appendChild(mLog);
  grid.appendChild(mReal);
  strip.appendChild(grid);

  const progresKotak = buatEl("div", "strip-progres");
  const progresBungkus = buatEl("div", "jk-progress");
  const persen = totalLog > 0 ? Math.min(100, Math.round((sudahPortal / totalLog) * 100)) : 0;
  const progresIsi = buatEl(
    "div",
    totalLog > 0 && sudahPortal >= totalLog ? "jk-progress-fill selesai" : "jk-progress-fill",
  );
  progresIsi.style.width = `${persen}%`;
  progresBungkus.appendChild(progresIsi);
  progresKotak.appendChild(progresBungkus);

  const jam = new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
  const ket = buatEl("p", "strip-keterangan");
  ket.appendChild(buatEl("span", "", `${totalLog} log (${sudahPortal} sudah di portal)`));
  ket.appendChild(buatEl("span", "strip-waktu", jam));
  progresKotak.appendChild(ket);

  strip.appendChild(progresKotak);
  kotak.appendChild(strip);
}

function aturModeTerkunci(terkunci) {
  const form = $("form-catat-cepat");
  if (form) form.hidden = terkunci;
}

async function muatRingkasan(paksa) {
  const kotak = $("ringkasan");
  renderSkeletonRingkasan(kotak);
  aturMuatTombolSinkron(true);
  try {
    const r = await kirim({ aksi: "data", paksa });
    if (r.ok) {
      aturModeTerkunci(false);
      renderRingkasanSiap(kotak, r.data);
      return;
    }
    if (r.status === 401) return mulai();
    kotak.textContent = "";
    kotak.removeAttribute("aria-busy");
    if (r.status === 402) {
      aturModeTerkunci(true);
      const kartu = buatEl("div", "jk-callout jk-callout-yellow");
      const isi = buatEl("div", "jk-callout-isi peringatan-konten");
      isi.appendChild(buatEl("p", "peringatan-judul", "Aktifkan ekstensi dengan paket kredit"));
      isi.appendChild(
        buatEl(
          "p",
          "peringatan-teks",
          "Ekstensi untuk akun yang sudah membeli paket kredit (Paket Dasar atau Paket Hemat). Anda tetap bisa memakai Salin Berurutan di halaman Log Jejak Kinerja.",
        ),
      );
      const tombolBeli = buatEl("button", "jk-btn jk-btn-blue jk-btn-sm jk-btn-full", "Beli paket kredit");
      tombolBeli.type = "button";
      tombolBeli.addEventListener("click", () => kirim({ aksi: "bukaApp", jalur: "/langganan" }));
      isi.appendChild(tombolBeli);
      kartu.appendChild(isi);
      kotak.appendChild(kartu);
      return;
    }
    aturModeTerkunci(false);
    const infoGalat = buatEl("div", "jk-callout");
    infoGalat.appendChild(
      buatEl("p", "ringkasan-galat", r.data?.galat || "Data belum bisa dimuat. Periksa koneksi lalu tekan Sinkronkan."),
    );
    kotak.appendChild(infoGalat);
  } finally {
    aturMuatTombolSinkron(false);
  }
}

async function mulai() {
  pesan("");
  const s = await kirim({ aksi: "status" });
  if (!s.masuk) {
    aturModeTerkunci(false);
    tampil("masuk");
    $("form-email").hidden = false;
    $("form-kode").hidden = true;
    return;
  }
  tampil("utama");
  $("email-aktif").textContent = s.email || "-";
  const avatar = $("avatar-inisial");
  if (avatar) avatar.textContent = inisialDariEmail(s.email);
  await muatRingkasan(false);
}

$("tombol-tema").addEventListener("click", async () => {
  const berikut = temaBerikutnya(temaAktif);
  terapkanTema(berikut);
  await chrome.storage.local.set({ tema: berikut }).catch(() => null);
});

$("form-email").addEventListener("submit", async (e) => {
  e.preventDefault();
  pesan("");
  $("tombol-kirim").disabled = true;
  $("tombol-kirim").textContent = "Mengirim…";
  const r = await kirim({ aksi: "kirimKode", email: $("email").value });
  $("tombol-kirim").disabled = false;
  $("tombol-kirim").textContent = "Kirim kode";
  if (!r.ok) return pesan(r.galat || "Kode gagal dikirim. Periksa alamat email lalu coba lagi.");
  $("form-email").hidden = true;
  $("form-kode").hidden = false;
  $("info-kode").textContent = `Kode dikirim ke ${$("email").value}. Periksa kotak masuk atau folder spam email Anda.`;
  $("kode").focus();
});

$("form-kode").addEventListener("submit", async (e) => {
  e.preventDefault();
  pesan("");
  $("tombol-masuk").disabled = true;
  $("tombol-masuk").textContent = "Memeriksa…";
  const r = await kirim({ aksi: "verifikasi", email: $("email").value, kode: $("kode").value });
  $("tombol-masuk").disabled = false;
  $("tombol-masuk").textContent = "Masuk";
  if (!r.ok) return pesan(r.galat || "Kode tidak cocok atau sudah kedaluwarsa. Minta kode baru jika perlu.");
  $("kode").value = "";
  await mulai();
});

$("tombol-ganti-email").addEventListener("click", () => {
  pesan("");
  $("form-email").hidden = false;
  $("form-kode").hidden = true;
});

$("tombol-google").addEventListener("click", async () => {
  pesan("");
  $("tombol-google").disabled = true;
  const r = await kirim({ aksi: "masukGoogle" });
  $("tombol-google").disabled = false;
  if (!r.ok) return pesan(r.galat || "Masuk dengan Google dibatalkan. Coba lagi atau pakai kode email.");
  await mulai();
});

$("tombol-sinkron").addEventListener("click", () => muatRingkasan(true));
$("tombol-app").addEventListener("click", () => kirim({ aksi: "bukaApp", jalur: "/log" }));
$("tombol-keluar").addEventListener("click", async () => {
  await kirim({ aksi: "keluar" });
  await muatTema();
  await mulai();
});

function tampilHasilCatat(pesanId, draf) {
  const wadah = $("hasil-catat-cepat");
  wadah.textContent = "";
  wadah.hidden = false;

  const balasan = buatEl("p", "teks-balasan", draf?.balasan || "Draf siap diperiksa.");
  wadah.appendChild(balasan);

  const entri = Array.isArray(draf?.entri) ? draf.entri : [];
  entri.forEach((e, indeks) => {
    const kartu = buatEl("div", "draf-kartu");

    const atas = buatEl("div", "draf-atas");
    const tgl = buatEl(
      "span",
      "draf-tanggal",
      `${e.tanggal || "-"}${!e.isHoliday && e.kuantitas ? ` · ${e.kuantitas} ${e.satuan || "Kegiatan"}` : ""}`,
    );
    const kode = e.isHoliday ? "Libur/Cuti" : e.rhkCode || "Menunggu RHK";
    const tag = buatEl("span", e.isHoliday ? "jk-tag jk-tag-gray" : "jk-tag jk-tag-blue", kode);
    atas.appendChild(tgl);
    atas.appendChild(tag);

    const judul = buatEl("p", "draf-judul", e.namaAktivitas || "Kegiatan");
    const desk = buatEl("p", "draf-desk", e.deskripsi || "");

    kartu.appendChild(atas);
    kartu.appendChild(judul);
    kartu.appendChild(desk);

    if (pesanId) {
      const tombol = buatEl("button", "jk-btn jk-btn-blue jk-btn-sm", "Setujui & Simpan");
      tombol.type = "button";
      tombol.addEventListener("click", async () => {
        tombol.disabled = true;
        tombol.textContent = "Menyimpan…";
        const res = await kirim({ aksi: "setujuiDraf", pesanId, indeks });
        if (!res.ok) {
          tombol.disabled = false;
          tombol.textContent = "Setujui & Simpan";
          pesan(res.data?.galat || "Draf belum tersimpan. Periksa koneksi lalu coba lagi.");
          return;
        }
        tombol.remove();
        kartu.appendChild(
          buatEl("p", "draf-status", res.data?.duplikat ? "Sudah tersimpan sebelumnya." : "Tersimpan ke Log SKP."),
        );
        await muatRingkasan(true);
      });
      kartu.appendChild(tombol);
    }

    wadah.appendChild(kartu);
  });
}

$("form-catat-cepat").addEventListener("submit", async (e) => {
  e.preventDefault();
  const teks = $("input-catat-cepat").value.trim();
  if (teks.length < 2) {
    return pesan("Tulis ringkasan kegiatan minimal 2 karakter sebelum menyusun draf.");
  }

  pesan("");
  const tombol = $("tombol-catat-cepat");
  tombol.disabled = true;
  tombol.textContent = "Menyusun draf…";
  const r = await kirim({ aksi: "catatCepat", pesan: teks });
  tombol.disabled = false;
  tombol.textContent = "Susun draf";

  if (!r.ok) {
    pesan(r.data?.galat || "Draf gagal disusun. Periksa koneksi lalu kirim ulang.");
    return;
  }
  $("input-catat-cepat").value = "";
  tampilHasilCatat(r.data?.pesanId, r.data?.draf);
});

muatTema().then(() => mulai());
