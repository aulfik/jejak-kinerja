// Popup ekstensi: login Google/OTP, ringkasan saldo dan sinkronisasi, Catat Cepat, dan keluar.
const $ = (id) => document.getElementById(id);
const kirim = (pesan) => chrome.runtime.sendMessage(pesan);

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

function aturMuatTombolSinkron(sedang) {
  const tombol = $("tombol-sinkron");
  const label = $("label-tombol-sinkron");
  if (!tombol || !label) return;
  tombol.disabled = sedang;
  label.textContent = sedang ? "Memuat…" : "Sinkronkan";
}

function renderRingkasanSiap(kotak, d) {
  kotak.textContent = "";
  const saldoAngka = Number(d.pengguna?.saldo ?? 0);
  const saldoTeks = saldoAngka.toLocaleString("id-ID");
  const totalLog = Array.isArray(d.logs) ? d.logs.length : 0;
  const sudahPortal = Array.isArray(d.logs) ? d.logs.filter((l) => l.diinputPortalAt).length : 0;
  const totalRealisasi = Array.isArray(d.realisasi) ? d.realisasi.length : 0;

  const grid = buatEl("div", "ringkasan-grid");
  const mSaldo = buatEl("div", "metrik");
  mSaldo.appendChild(buatEl("span", "metrik-label", "Saldo"));
  mSaldo.appendChild(buatEl("span", "metrik-nilai aksen", `${saldoTeks} kredit`));

  const mLog = buatEl("div", "metrik");
  mLog.appendChild(buatEl("span", "metrik-label", `Log ${d.tw} ${d.tahun}`));
  mLog.appendChild(buatEl("span", "metrik-nilai", `${sudahPortal}/${totalLog}`));

  const mReal = buatEl("div", "metrik");
  mReal.appendChild(buatEl("span", "metrik-label", "Realisasi"));
  mReal.appendChild(buatEl("span", "metrik-nilai", `${totalRealisasi} RHK`));

  grid.appendChild(mSaldo);
  grid.appendChild(mLog);
  grid.appendChild(mReal);
  kotak.appendChild(grid);

  const ringkas = buatEl(
    "p",
    "ringkasan-teks-status",
    `Saldo ${saldoTeks} kredit. ${d.tw} ${d.tahun}: ${totalLog} log (${sudahPortal} sudah di portal), ${totalRealisasi} realisasi tersimpan.`,
  );
  kotak.appendChild(ringkas);

  const progresBungkus = buatEl("div", "progres-bungkus");
  const persen = totalLog > 0 ? Math.min(100, Math.round((sudahPortal / totalLog) * 100)) : 0;
  const progresIsi = buatEl("div", totalLog > 0 && sudahPortal >= totalLog ? "progres-isi penuh-hijau" : "progres-isi");
  progresIsi.style.width = `${persen}%`;
  progresBungkus.appendChild(progresIsi);
  kotak.appendChild(progresBungkus);

  const jam = new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
  kotak.appendChild(buatEl("p", "ringkasan-waktu", `Data Jejak Kinerja terakhir dimuat pukul ${jam}`));
}

function aturModeTerkunci(terkunci) {
  const form = $("form-catat-cepat");
  const petunjuk = $("petunjuk-sinkron");
  if (form) form.hidden = terkunci;
  if (petunjuk) petunjuk.hidden = terkunci;
}

async function muatRingkasan(paksa) {
  const kotak = $("ringkasan");
  kotak.textContent = "";
  kotak.appendChild(buatEl("p", "ringkasan-muat", "Memuat data terbaru dari Jejak Kinerja…"));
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
    if (r.status === 402) {
      aturModeTerkunci(true);
      const kartu = buatEl("div", "ringkasan-peringatan");
      kartu.appendChild(buatEl("p", "peringatan-judul", "Aktifkan ekstensi dengan paket kredit"));
      kartu.appendChild(
        buatEl(
          "p",
          "",
          "Ekstensi untuk akun yang sudah membeli paket kredit (Paket Dasar atau Paket Hemat). Anda tetap bisa memakai Salin Berurutan di halaman Log Jejak Kinerja.",
        ),
      );
      const tombolBeli = buatEl("button", "primer penuh peringatan-aksi", "Beli paket kredit");
      tombolBeli.type = "button";
      tombolBeli.addEventListener("click", () => kirim({ aksi: "bukaApp", jalur: "/langganan" }));
      kartu.appendChild(tombolBeli);
      kotak.appendChild(kartu);
      return;
    }
    aturModeTerkunci(false);
    kotak.appendChild(buatEl("p", "ringkasan-muat", r.data?.galat || "Gagal memuat data. Coba tekan Sinkronkan lagi."));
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
  await muatRingkasan(false);
}

$("form-email").addEventListener("submit", async (e) => {
  e.preventDefault();
  pesan("");
  $("tombol-kirim").disabled = true;
  $("tombol-kirim").textContent = "Mengirim…";
  const r = await kirim({ aksi: "kirimKode", email: $("email").value });
  $("tombol-kirim").disabled = false;
  $("tombol-kirim").textContent = "Kirim kode";
  if (!r.ok) return pesan(r.galat);
  $("form-email").hidden = true;
  $("form-kode").hidden = false;
  $("info-kode").textContent = `Kode dikirim ke ${$("email").value}. Periksa kotak masuk email Anda.`;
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
  if (!r.ok) return pesan(r.galat);
  $("kode").value = "";
  await mulai();
});

$("tombol-ganti-email").addEventListener("click", () => {
  $("form-email").hidden = false;
  $("form-kode").hidden = true;
});

$("tombol-google").addEventListener("click", async () => {
  pesan("");
  $("tombol-google").disabled = true;
  const r = await kirim({ aksi: "masukGoogle" });
  $("tombol-google").disabled = false;
  if (!r.ok) return pesan(r.galat);
  await mulai();
});

$("tombol-sinkron").addEventListener("click", () => muatRingkasan(true));
$("tombol-app").addEventListener("click", () => kirim({ aksi: "bukaApp", jalur: "/log" }));
$("tombol-keluar").addEventListener("click", async () => {
  await kirim({ aksi: "keluar" });
  await mulai();
});

function tampilHasilCatat(pesanId, draf) {
  const wadah = $("hasil-catat-cepat");
  wadah.textContent = "";
  wadah.hidden = false;

  const balasan = buatEl("p", "kecil", draf?.balasan || "Draf siap diperiksa.");
  wadah.appendChild(balasan);

  const entri = Array.isArray(draf?.entri) ? draf.entri : [];
  entri.forEach((e, indeks) => {
    const kartu = buatEl("div", "draf-kartu");

    const judul = buatEl("p", "draf-judul", e.namaAktivitas || "Kegiatan");
    const kode = e.isHoliday ? "Libur/Cuti" : e.rhkCode || "Menunggu RHK";
    const metaTeks = `${e.tanggal || "-"} · ${kode}${!e.isHoliday && e.kuantitas ? ` · ${e.kuantitas} ${e.satuan || "Kegiatan"}` : ""}`;
    const meta = buatEl("p", "draf-meta", metaTeks);
    const desk = buatEl("p", "kecil", e.deskripsi || "");

    kartu.appendChild(judul);
    kartu.appendChild(meta);
    kartu.appendChild(desk);

    if (pesanId) {
      const tombol = buatEl("button", "", "Setujui & Simpan");
      tombol.type = "button";
      tombol.addEventListener("click", async () => {
        tombol.disabled = true;
        tombol.textContent = "Menyimpan…";
        const res = await kirim({ aksi: "setujuiDraf", pesanId, indeks });
        if (!res.ok) {
          tombol.disabled = false;
          tombol.textContent = "Setujui & Simpan";
          pesan(res.data?.galat || "Gagal menyimpan log.");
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
  if (teks.length < 2) return pesan("Tulis ringkasan kegiatan minimal 2 karakter sebelum menyusun draf.");

  pesan("");
  const tombol = $("tombol-catat-cepat");
  tombol.disabled = true;
  tombol.textContent = "Menyusun draf…";
  const r = await kirim({ aksi: "catatCepat", pesan: teks });
  tombol.disabled = false;
  tombol.textContent = "Susun draf";

  if (!r.ok) {
    pesan(r.data?.galat || "Gagal menyusun draf. Coba periksa koneksi lalu kirim ulang.");
    return;
  }
  $("input-catat-cepat").value = "";
  tampilHasilCatat(r.data?.pesanId, r.data?.draf);
});

mulai();
